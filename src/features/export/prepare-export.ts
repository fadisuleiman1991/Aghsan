import type { Node, Tree } from "../../domain/trees/model";
import type { Language } from "../../shared/i18n/locales";
import { messages } from "../../shared/i18n/translations";
import { getLocale } from "../../shared/i18n/locales";
import { localizeExport, type ExportLanguage } from "./localize-export";
import type { ExportSettings } from "./export-data";

export async function prepareExport(
  format: string,
  tree: Tree,
  options: ExportSettings,
  language: Language,
  columns: string[],
  filteredNodes: () => Node[],
  popup: Window | null,
  target?: ExportLanguage,
) {
  try {
    const structured = format === "json" || format === "yaml";
    const source = format === "excel" ? { ...tree, nodes: filteredNodes() } : tree;
    const output = target ? localizeExport(source, target, structured) : source;
    const localized = { ...options, language: target?.base ?? language,
      ...(target ? { rtl: target.direction === "rtl", documentLanguage: target.code,
        contentsTitle: target.messages?.[messages.tableOfContents] || getLocale(target.base).contentsTitle } : {}),
    };
    if (format === "word" || format === "word-pdf") {
      const { exportWord } = await import("./word");
      await exportWord(output, localized);
    }
    if (format === "excel") {
      const { exportExcel } = await import("./excel");
      await exportExcel(output, columns, options.sum, localized.language, localized, source, target?.messages);
    }
    if (["json", "yaml", "txt"].includes(format)) {
      const { downloadStructured } = await import("./structured");
      await downloadStructured(output, format, localized);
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
