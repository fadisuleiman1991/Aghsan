"use client";
import { useEffect, useState } from "react";
import { libraryArchiveMode, selectionFromManagement } from "../library/archive-dialog-mode";
import { messages } from "../../shared/i18n/translations";
import type { Tree } from "../../domain/trees/model";
import type { Language } from "../../shared/i18n/locales";
import type { Run } from "../../workspace/contracts";

import { usePreferences } from "../preferences/preferences";
import { getLocale, isLanguage } from "../../shared/i18n/locales";
import { dataColors } from "../../shared/theme/colors";
import { openPrintWindow } from "../../infrastructure/browser/printing";
import { useSavedState, useSettings } from "../preferences/settings-store";
import { exportFields } from "./export-data";
import type { ExportSettings } from "./export-data";
import { projectExportScope, type ExportScope } from "./export-scope";
import { prepareExport } from "./prepare-export";
import type { PreparedWord } from "./word";
import type { useTreePresentation } from "../tree-editor/hooks/useTreePresentation";

type Presentation = ReturnType<typeof useTreePresentation>;

export function useExportWorkflow({
  tree,
  language,
  keys,
  matchingExportFilters,
  compareExportNodes,
  exportVisibleNodes,
  favoriteIds,
  run,
  setNotice,
  modal,
  multiIds,
  dirty,
  rootName,
}: Pick<
  Presentation,
  "keys" | "matchingExportFilters" | "compareExportNodes" | "exportVisibleNodes" | "favoriteIds"
> & {
  tree: Tree | null;
  modal: string | null;
  multiIds: ReadonlySet<string>;
  dirty: boolean;
  rootName: string;
  language: Language;
  run: Run;
  setNotice: (message: string) => void;
}) {
  const preferences = useSettings();
  const { languagePacks } = usePreferences();
  const [exportOptions, setExportOptions] = useSavedState<ExportSettings>(
      "tree:" + (tree?.id || "none") + ":export",
      preferences.values["account:export"] || {
        headingColor: "",
        pageColumns: 2,
        pageNumbers: true,
        toc: false,
        template: "{{name}}",
        imageMode: "link",
        excelStyled: true,
        fields: [...exportFields],
        compact: false,
        color: dataColors.documentText,
        font: getLocale(language).documentFont,
        size: 12,
        rtl: getLocale(language).direction === "rtl",
        sum: false,
      },
    ),
    [columns, setColumns] = useSavedState<string[]>(
      "tree:" + (tree?.id || "none") + ":exportColumns",
      keys.filter((k) => k === "name" || k.startsWith("p:")),
    );
  const [preparedWord, setPreparedWord] = useState<PreparedWord | null>(null);
  useEffect(() => {
    setPreparedWord(null);
  }, [modal, tree?.id]);
  const archive = libraryArchiveMode(modal);
  const scopeKey = archive
    ? JSON.stringify(
        archive.scope === "selected" ? selectionFromManagement(tree?.nodes || [], multiIds) : null,
      )
    : "";
  const [fields, setFields] = useState<{ key: string; labels: Record<string, string>; parents: Record<string, string | null>; categories: string[] } | null>(
    null,
  );
  useEffect(() => {
    if (!scopeKey) return;
    let active = true;
    void import("../library/library-archive-client")
      .then(({ readLibraryFields }) => readLibraryFields(JSON.parse(scopeKey)))
      .then((items) => {
        if (active)
          setFields({
            key: (tree?.id || "") + scopeKey,
            labels: Object.fromEntries(items),
            parents: Object.fromEntries(items.map(([key, , parent]) => [key, parent ?? null])),
            categories: items.filter(([, , , category])=>category).map(([key])=>key),
          });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [scopeKey, tree?.id, tree?.version]);
  const batchLabels = fields?.key === (tree?.id || "") + scopeKey ? fields?.labels : undefined;
  const batchParents = fields?.key === (tree?.id || "") + scopeKey ? fields?.parents : undefined;
  const archiveKeys = archive
    ? ["name", "kind", "description", "color", "image", "status", ...Object.keys(batchLabels || {}).filter(key => !fields?.categories.includes(key))]
    : keys;
  async function exportFile(
    format: string,
    scope: ExportScope = "all",
    sorted = false,
    includeShortcuts = true,
  ) {
    if (!tree) return;
    setPreparedWord(null);
    const code = exportOptions.dataLanguage;
    const pack = languagePacks.find((entry) => entry.code === code);
    const target = isLanguage(code)
      ? { code, direction: getLocale(code).direction, base: code }
      : pack
        ? {
            code: pack.code,
            direction: pack.direction,
            base: pack.direction === "rtl" ? ("ar" as const) : ("en" as const),
            dictionary: pack.data,
            messages: pack.messages,
          }
        : undefined;
    if (archive) {
      await run(async () => {
        if (dirty) throw Error(messages.libraryArchiveSaveFirst);
        const selection =
          archive.scope === "selected" ? selectionFromManagement(tree.nodes, multiIds) : null;
        if (selection && !selection.trees.length && !selection.folders.length)
          throw Error(messages.libraryArchiveEmptySelection);
        const { exportLibraryDocuments } = await import("./export-library");
        await exportLibraryDocuments({
          format,
          selection,
          options: { ...exportOptions, includeShortcuts },
          language,
          columns: columns.filter((k) => archiveKeys.includes(k)),
          target,
          rootName,
        });
        setNotice(messages.filePrepared);
      });
      return;
    }
    const projected = projectExportScope(tree, scope, {
      matches: matchingExportFilters,
      visible: exportVisibleNodes(),
      favorites: favoriteIds,
      selected: multiIds,
      compare: sorted ? compareExportNodes : undefined,
      includeShortcuts,
    });
    if (!projected.tree.nodes.length && scope !== "all") {
      await run(async () => {
        throw Error(messages.exportNoScopedNodes);
      });
      return;
    }
    // Open before awaiting so Android and browsers retain the click's popup permission.
    const popup = format.includes("pdf") ? openPrintWindow() : null;
    await run(async () => {
      setNotice(
        await prepareExport(
          format,
          projected.tree,
          { ...exportOptions, orderedRows: projected.ordered },
          language,
          columns,
          () => projected.tree.nodes,
          popup,
          target,
          setPreparedWord,
          tree.nodes,
        ),
      );
    });
  }

  return {
    exportOptions,
    preparedWord,
    canSortExport: !!compareExportNodes,
    archiveKeys,
    archiveLabels: batchLabels,
    archiveParentKeys: batchParents,
    setExportOptions,
    columns,
    setColumns,
    exportFile,
  };
}
