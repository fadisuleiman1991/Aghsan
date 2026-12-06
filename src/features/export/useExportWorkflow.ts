"use client";
import type { Tree } from "../../domain/trees/model";
import type { Language } from "../../shared/i18n/locales";
import type { Run } from "../../workspace/contracts";

import { getLocale } from "../../shared/i18n/locales";
import { dataColors } from "../../shared/theme/colors";
import { openPrintWindow } from "../../infrastructure/browser/printing";
import { useSavedState, useSettings } from "../preferences/settings-store";
import { exportFields } from "./export-data";
import type { ExportSettings } from "./export-data";
import { prepareExport } from "./prepare-export";
import type { useTreePresentation } from "../tree-editor/hooks/useTreePresentation";

type Presentation = ReturnType<typeof useTreePresentation>;

export function useExportWorkflow({
  tree,
  language,
  keys,
  filteredTreeNodes,
  run,
  setNotice,
}: Pick<Presentation, "keys" | "filteredTreeNodes"> & {
  tree: Tree | null;
  language: Language;
  run: Run;
  setNotice: (message: string) => void;
}) {
  const preferences = useSettings();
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
  async function exportFile(format: string) {
    if (!tree) return;
    // Open before awaiting so Android and browsers retain the click's popup permission.
    const popup = format.includes("pdf") ? openPrintWindow() : null;
    await run(async () => {
      setNotice(
        await prepareExport(format, tree, exportOptions, language, columns, filteredTreeNodes, popup),
      );
    });
  }

  return {
    exportOptions,
    setExportOptions,
    columns,
    setColumns,
    exportFile,
  };
}
