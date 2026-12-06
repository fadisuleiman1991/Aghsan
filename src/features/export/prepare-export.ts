import type { Node, Tree } from "../../domain/trees/model";
import type { Language } from "../../shared/i18n/locales";
import { messages } from "../../shared/i18n/translations";
import type { ExportSettings } from "./export-data";

export async function prepareExport(
  format: string,
  tree: Tree,
  options: ExportSettings,
  language: Language,
  columns: string[],
  filteredNodes: () => Node[],
  popup: Window | null,
) {
  try {
    const localized = { ...options, language };
    if (format === "word" || format === "word-pdf") {
      const { exportWord } = await import("./word");
      await exportWord(tree, localized);
    }
    if (format === "excel") {
      const { exportExcel } = await import("./excel");
      await exportExcel({ ...tree, nodes: filteredNodes() }, columns, options.sum, language, localized);
    }
    if (["json", "yaml", "txt"].includes(format)) {
      const { downloadStructured } = await import("./structured");
      await downloadStructured(tree, format, localized);
    }
    if (format.includes("pdf")) {
      const { printTree } = await import("./pdf");
      printTree(tree, localized, popup);
      return messages.chooseSaveAsPdfInThePrint;
    }
    return messages.filePrepared;
  } catch (error) {
    popup?.close?.();
    throw error;
  }
}
