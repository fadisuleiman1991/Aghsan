"use client";
import { resolveExcelColumns } from "./export-data";
import {readRichExpressions} from "../../domain/trees/rich-expressions";
import {compatibleExportRichExpressions,exportRichFieldKeys} from "./rich-expression-selection";
import type { ExcelPresentation } from "./excel";
import type { MultiOccurrenceRow } from "../tree-editor/multi-sort-occurrences";
import { useEffect, useState } from "react";
import { isMetaTree } from "../../domain/meta/meta-tree";
import { isPropertyTree } from "../../domain/properties/property-tree";
import { libraryArchiveMode, selectionFromManagement } from "../library/archive-dialog-mode";
import { savedExpressionKey } from "../../domain/filtering/saved-expressions";
import type { SavedExpression } from "../../domain/filtering/advanced-filter";
import { messages } from "../../shared/i18n/translations";
import { taskAssigneeColumn } from "../../domain/trees/tasks";
import type { Tree } from "../../domain/trees/model";
import type {PortableTreeType} from "./export-tree-zip";
import type { Language } from "../../shared/i18n/locales";
import type { Run } from "../../workspace/contracts";

import { usePreferences } from "../preferences/preferences";
import { getLocale, isLanguage } from "../../shared/i18n/locales";
import { dataColors } from "../../shared/theme/colors";
import { openPrintWindow } from "../../infrastructure/browser/printing";
import { useSavedState, useSettings } from "../preferences/settings-store";
import { extractPortableSettings, parsePortableSettings } from "../../shared/preferences/portable-settings";
import { download } from "../../infrastructure/browser/download";
import { treeWithSettingsObject } from "./tree-settings-export";
import { exportFields } from "./export-data";
import type { ExportSettings } from "./export-data";
import { projectExportScope, type ExportScope } from "./export-scope";
import { prepareExport } from "./prepare-export";
import type { PreparedWord } from "./word";
import type { useTreePresentation } from "../tree-editor/hooks/useTreePresentation";

type Presentation = ReturnType<typeof useTreePresentation>;

export function useExportWorkflow({
  tree,
  activeType,
  language,
  keys,
  tablePresentation,
  matchingExportFilters,
  compareExportNodes,
  sortWithinTree,
  exportVisibleNodes,
  favoriteIds,
  run,
  setNotice,
  modal,
  multiIds,
  dirty,
  rootName,
  filterSession,
}: Pick<
  Presentation,
  "keys" | "matchingExportFilters" | "compareExportNodes" | "exportVisibleNodes" | "favoriteIds"
> & {
  tree: Tree | null;
  sortWithinTree?: boolean;
  activeType?: PortableTreeType;
  tablePresentation?:Pick<Presentation,"view"|"tableSettingsKeys"|"tableColumns"|"label"|"cell"|"appliesTo"|"fieldInfo"|"groupedShortcutView"|"sortActive"|"searchActive"|"projectedFilteredHierarchy"> & {rows:readonly MultiOccurrenceRow[]; operations?:boolean};
  modal: string | null;
  multiIds: ReadonlySet<string>;
  dirty: boolean;
  rootName: string;
  filterSession?: import("../tree-editor/hooks/useTreeFilterSession").TreeFilterSession;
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
        balanceDocumentColumns: false,
        wordItemsBeforeCategories: false,
        allowDocumentItemMerging: true,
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
      (tablePresentation?.tableSettingsKeys??keys).filter((k) => k === "name" || k.startsWith("p:")),
    );
  const [savedExpressions]=useSavedState<SavedExpression[]|null>(savedExpressionKey(tree?.id),null);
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
    ? ["name", "kind", "depth", "nodePosition", "description", "color", "image", "status", ...Object.keys(batchLabels || {}).filter(key => !fields?.categories.includes(key))]
    : keys;
  // Assignee is intentionally absent from ordinary portable exports; the
  // direct table action can include its displayed name, only when visible.
  const exportColumnKeys=archive?archiveKeys:(tablePresentation?.tableSettingsKeys??keys).filter(k=>k!==taskAssigneeColumn);
  async function exportFile(
    format: string,
    scope: ExportScope | "with-settings" | "settings-only" = "all",
    sorted = false,
    includeShortcuts = true,
  ) {
    if (!tree) return;
    setPreparedWord(null);
    if(format==="excel-table"){
      await run(async()=>{
        if(archive||!tablePresentation||tablePresentation.view!=="table"||tablePresentation.operations)throw Error(messages.couldNotCompleteTheOperation);
        const live=tablePresentation.tableColumns;
        const rows=tablePresentation.rows.map(row=>({...row,depth:!tablePresentation.groupedShortcutView&&(tablePresentation.sortActive||tablePresentation.searchActive)&&!tablePresentation.projectedFilteredHierarchy?0:row.depth}));
        const available=new Set(tablePresentation.tableSettingsKeys);
        const visible=live.ordered.filter(k=>available.has(k)&&(!k.startsWith("p:")||rows.some(({node})=>tablePresentation.appliesTo(node,k))));
        if(!visible.length)throw Error(messages.couldNotCompleteTheOperation);
        const {exportExcel}=await import("./excel");
        await exportExcel(tree,visible,false,language,
          {...exportOptions,excelColumns:undefined,excelStyled:true,imageMode:"icon",rtl:getLocale(language).direction==="rtl",documentLanguage:language},
          tree,undefined,tree.nodes,{
            rows,layout:{ordered:visible,pinned:live.pinned.filter(k=>visible.includes(k)),widths:live.widths,formats:live.formats,fitContent:live.fitContent},
            label:tablePresentation.label,cell:tablePresentation.cell,appliesTo:tablePresentation.appliesTo,type:k=>tablePresentation.fieldInfo(k).type,
          });
        setNotice(messages.filePrepared);
      });
      return;
    }
    const excelLayout=resolveExcelColumns(exportColumnKeys,columns,exportOptions.excelColumns);
    // Columns carrying generated display values are included only if the current
    // presentation authorizes them; legacy structural fields remain available.
    const allowedFields=new Set([...exportFields,...exportColumnKeys]);
    const definitions=readRichExpressions(preferences.values,archive?undefined:tree.id,archive?undefined:tree.type);
    const richExpressionLibrary=compatibleExportRichExpressions(definitions,archive?archiveKeys:keys,savedExpressions??[],!!archive);
    // Runtime definitions only: a file uses the latest authorized rich library,
    // never snapshots private expressions into reusable account export defaults.
    const options={...exportOptions,fields:exportOptions.fields.filter(k=>allowedFields.has(k)),richExpressionLibrary};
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
        if (/\{\{\s*expr:/.test(exportOptions.template) && ["word","word-pdf","pdf","txt"].includes(format)) throw Error(messages.savedExpressionArchiveUnavailable);
        if (dirty) throw Error(messages.libraryArchiveSaveFirst);
        const selection =
          archive.scope === "selected" ? selectionFromManagement(tree.nodes, multiIds) : null;
        if (selection && !selection.trees.length && !selection.folders.length)
          throw Error(messages.libraryArchiveEmptySelection);
        if(format==="zip"){
          const {readLibraryExport}=await import("../library/library-archive-client");
          let bytes=await readLibraryExport(selection);
          if(!includeShortcuts){const {excludeLibraryZipShortcuts}=await import("./export-tree-zip");bytes=Uint8Array.from(excludeLibraryZipShortcuts(bytes));}
          download(new Blob([Uint8Array.from(bytes)],{type:"application/zip"}),"aghsan-library.zip");
        }else{
          const { exportLibraryDocuments } = await import("./export-library");
          await exportLibraryDocuments({
            format,
            selection,
            options: { ...options, levelTemplates:undefined, includeShortcuts },
            language,
            columns: excelLayout.ordered,
            target,
            rootName,
          });
        }
        setNotice(messages.filePrepared);
      });
      return;
    }
    if (scope === "with-settings" || scope === "settings-only") {
      await run(async () => {
        if (format !== "json" || !preferences.ready || isMetaTree(tree) || isPropertyTree(tree) || tree.id.startsWith("system-")) throw Error(messages.couldNotCompleteTheOperation);
        let settings = extractPortableSettings(preferences.values, tree.id,undefined,tree.type);
        const live = filterSession?.forTree(tree.id);
        if (live) {
          const {search,searchOptions,sort,filters}=live;
          settings = parsePortableSettings(JSON.parse(JSON.stringify({...settings,session:{search,searchOptions,sort,filters}})),"tree");
        }
        const exported = scope === "settings-only" ? settings : treeWithSettingsObject(tree, settings, window.location.origin);
        download(new Blob([JSON.stringify(exported, null, 2)], {type:"application/json"}),
          tree.name + (scope === "settings-only" ? "-settings.json" : ".json"));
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
      sortWithinTree,
      includeShortcuts,
    });
    if (!projected.tree.nodes.length && scope !== "all") {
      await run(async () => {
        throw Error(messages.exportNoScopedNodes);
      });
      return;
    }
    if(format==="zip"){
      await run(async()=>{
        if(isMetaTree(tree)||isPropertyTree(tree)||tree.id.startsWith("system-"))throw Error(messages.couldNotCompleteTheOperation);
        const {createTreeZip}=await import("./export-tree-zip");
        const bytes=await createTreeZip(projected.tree,activeType);
        download(new Blob([Uint8Array.from(bytes)],{type:"application/zip"}),tree.name+".zip");
        setNotice(messages.filePrepared);
      });
      return;
    }
    const available=new Set(exportColumnKeys);
    const displayValue=(node:Tree["nodes"][number],key:string)=>{
      if(!available.has(key)||!tablePresentation||!tablePresentation.appliesTo(node,key))return undefined;
      // "Original language" and explicit file translation remain data-file
      // projections, not the current screen's language. Derived columns have
      // no canonical stored value, so reuse only their authorized display text.
      if(exportFields.includes(key)||key.startsWith("p:"))return undefined;
      return tablePresentation.cell(node,key);
    };
    const exportPresentation:ExcelPresentation={
      layout:excelLayout,
      label:key=>!target&&available.has(key)&&!key.startsWith("p:")?tablePresentation?.label(key):undefined,
      cell:displayValue,
      appliesTo:(node,key)=>available.has(key)&&tablePresentation?tablePresentation.appliesTo(node,key):true,
      type:key=>available.has(key)?tablePresentation?.fieldInfo(key).type:undefined,
    };
    // Open before awaiting so Android and browsers retain the click's popup permission.
    const popup = format.includes("pdf") ? openPrintWindow() : null;
    await run(async () => {
      setNotice(
        await prepareExport(
          format,
          projected.tree,
          { ...options, orderedRows: projected.ordered, savedExpressionContext:{expressions:savedExpressions??[],keys:exportRichFieldKeys(keys)} },
          language,
          excelLayout.ordered,
          () => projected.tree.nodes,
          popup,
          target,
          setPreparedWord,
          tree.nodes,
          exportPresentation,
        ),
      );
    });
  }

  return {
    exportOptions,
    preparedWord,
    canSortExport: !!compareExportNodes,
    archiveKeys,
    exportColumnKeys,
    archiveLabels: batchLabels,
    archiveParentKeys: batchParents,
    setExportOptions,
    columns,
    setColumns,
    exportFile,
  };
}
