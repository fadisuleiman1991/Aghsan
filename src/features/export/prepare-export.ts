import type { ExcelPresentation } from "./excel";
import { nodeDepths } from "../../domain/trees/tree-traversal";
import type { Node, Tree } from "../../domain/trees/model";
import type { Language } from "../../shared/i18n/locales";
import { messages } from "../../shared/i18n/translations";
import { getLocale } from "../../shared/i18n/locales";
import { localizeExport, type ExportLanguage } from "./localize-export";
import type { ExportSettings } from "./export-data";
import type { PreparedWord } from "./word";

export function projectExport(
  format: string,
  tree: Tree,
  options: ExportSettings,
  language: Language,
  filteredNodes: () => Node[],
  target?: ExportLanguage,
) {
  const structured = format === "json" || format === "yaml";
  const source = format === "excel" ? { ...tree, nodes: filteredNodes() } : tree;
  const output = target ? localizeExport(source, target, structured) : source;
  const localized = {
    ...options,
    language: target?.base ?? language,
    ...(target
      ? {
          rtl: target.direction === "rtl",
          documentLanguage: target.code,
          contentsTitle:
            target.messages?.[messages.tableOfContents] || getLocale(target.base).contentsTitle,
        }
      : {}),
  };
  return { source, output, localized };
}

export async function prepareExport(
  format: string,
  tree: Tree,
  options: ExportSettings,
  language: Language,
  columns: string[],
  filteredNodes: () => Node[],
  popup: Window | null,
  target?: ExportLanguage,
  onWordReady?: (file: PreparedWord) => void,
  fullTreeNodes: readonly Node[] = tree.nodes,
  presentation?:ExcelPresentation,
) {
  try {
    const { source, output, localized } = projectExport(
      format,
      tree,
      {...options,sourceDepths:nodeDepths(fullTreeNodes)},
      language,
      filteredNodes,
      target,
    );
    if (format === "word" || format === "word-pdf") {
      const { exportWord } = await import("./word");
      await exportWord(output, localized, onWordReady);
    }
    if (format === "excel") {
      const { exportExcel } = await import("./excel");
      await exportExcel(
        output,
        columns,
        options.sum,
        localized.language,
        localized,
        source,
        target?.messages,
        fullTreeNodes,
        presentation,
      );
    }
    if (["json", "yaml", "txt"].includes(format)) {
      const { downloadStructured } = await import("./structured");
      await downloadStructured(output, format, localized,presentation?.cell);
    }
    if (format.includes("pdf")) {
      const { printTree } = await import("./pdf");
      printTree(output, localized, popup);
      return messages.chooseSaveAsPdfInThePrint;
    }
    return messages.filePrepared;
  } catch (error) {
    popup?.close?.();
    throw error;
  }
}
