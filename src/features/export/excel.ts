import { isNodeCountColumn, nodeCountColumnLabels, nodeCounts, nodeCountValue } from "../../domain/trees/node-count-columns";
import { temporaryLevelColumn } from "../../domain/trees/presentation-columns";
import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { download } from "../../infrastructure/browser/download";
import { iconData } from "../../infrastructure/browser/export-image";
import type { ExportSettings as Options } from "./export-data";

import { translateText } from "../../shared/i18n/i18n";
import { getLocale, isLanguage } from "../../shared/i18n/locales";
import {
  definitionColumns,
  inferDefinitions,
  propertyValue,
} from "../../domain/properties/tree-properties";
import type { Node, Property, Tree } from "../../domain/trees/model";
import { isQuizColumn, quizColumnValue, quizColumnLabels } from "../../domain/trees/quiz-columns";
import {
  allowedParentRelationsColumn,
  childRelationsColumn,
  parentRelationColumn,
  relationCellText,
  relationTypeLabel,
} from "../../domain/trees/node-relations";
import { taskLabels, taskStatus } from "../../domain/trees/tasks";
import { baseTypes } from "../../domain/trees/model";
import { exportRows } from "./export-scope";
import { imageUrl } from "./export-data";

function entries(props: Property[], prefix = ""): [string, string][] {
  return props.flatMap((p) => {
    const key = prefix ? prefix + " / " + p.name : p.name;
    return [[key, p.value] as [string, string], ...entries(p.children, key)];
  });
}
const labels: Record<string, string> = {
  name: messages.name,
  [allowedParentRelationsColumn]: messages.allowedParentRelations,
  [childRelationsColumn]: messages.allowedChildRelations,
  [temporaryLevelColumn]: messages.directEntryTemporaryColumn,
  [parentRelationColumn]: messages.relationToParent,
  kind: messages.representation,
  description: messages.description,
  color: messages.color,
  image: messages.nodeAttachment,
  status: messages.taskStatusLabel,
  metaVisibility: messages.visibility,
  metaType: messages.type,
  ...quizColumnLabels,
  ...nodeCountColumnLabels,
};
function value(n: Node, k: string, t: (key: string) => string): string {
  if (k === temporaryLevelColumn)
    return t(n.temporaryLevel ? messages.directEntryTemporaryStatus : messages.directEntryPermanentStatus);
  if (k === "kind") return t(n.kind === "category" ? messages.category : messages.item);
  if (k === "status") return t(taskLabels[taskStatus(n)]);
  if (k === "metaVisibility")
    return n.kind === "category"
      ? ""
      : t(
          n.metaVisibility === "public"
            ? messages.public
            : n.metaVisibility === "requestPublic"
              ? messages.awaitingAdministratorApproval
              : messages.private,
        );
  if (k === "metaType")
    return t(baseTypes.find((type) => type.id === n.metaType)?.name || n.metaType || "");
  if (isQuizColumn(k)) return quizColumnValue(n, k, undefined, undefined, t);
  if (k.startsWith("p:"))
    return (
      propertyValue(n.props, k.slice(2)) ||
      entries(n.props).find(([name]) => name === k.slice(2))?.[1] ||
      ""
    );
  return String((n as unknown as Record<string, unknown>)[k] ?? "");
}
export async function createExcel(
  tree: Tree,
  columns: string[],
  sum: boolean,
  language = "ar",
  options?: Options,
  source: Tree = tree,
  messageOverrides?: Readonly<Record<string, string>>,
  fullTreeNodes: readonly Node[] = source.nodes,
) {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const lang = isLanguage(language) ? language : "ar";
  const tr = (message: string) => messageOverrides?.[message] || translateText(message, lang);
  const sheet = workbook.addWorksheet(tr(messages.exportSheetName), {
    views: [
      {
        rightToLeft: options?.documentLanguage
          ? options.rtl
          : getLocale(language).direction === "rtl",
        state: "frozen",
        xSplit: 1,
        ySplit: 1,
      },
    ],
  });
  const columnLabels = Object.fromEntries(
    Object.entries(labels).map(([key, title]) => [key, tr(title)]),
  );
  const propertyColumns = definitionColumns(
    tree.propertyDefinitions || inferDefinitions(tree.nodes),
  );
  const metadata = workbook.addWorksheet("_aghsan_schema", {
    state: "veryHidden",
  });
  metadata.getCell("A1").value = "aghsan-property-schema-v1";
  const schemaJson = JSON.stringify(source.propertyDefinitions || inferDefinitions(source.nodes));
  for (let start = 0, row = 2; start < schemaJson.length; start += 30000, row++)
    metadata.getCell(row, 1).value = schemaJson.slice(start, start + 30000);
  const glossaryPrefix = "__dataTranslations";
  const glossaryChunkLength = 30000;
  const originals = new Map(source.nodes.map((n) => [n.id, n]));
  const glossaries = new Map(
    source.nodes.flatMap((node) =>
      node.dataTranslations?.length
        ? [[node.id, JSON.stringify(node.dataTranslations)] as const]
        : [],
    ),
  );
  const glossaryCount = Array.from(glossaries.values()).reduce(
    (count, value) => Math.max(count, Math.ceil(value.length / glossaryChunkLength)),
    0,
  );
  const glossaryColumns = Array.from(
    { length: glossaryCount },
    (_, index) => glossaryPrefix + index,
  );
  const internal = [
    "__id",
    "__parent",
    "__kind",
    "__name",
    "__description",
    "__color",
    "__image",
    "__props",
    "__order",
    "__done",
    "__status",
    "__temporaryLevel",
    "__preserveSiblingOrder",
    "__quiz",
    "__quizPassMinimum",
    ...glossaryColumns,
  ];
  sheet.columns = [
    ...columns.map((k) => ({
      header:
        columnLabels[k] || propertyColumns.find((c) => c.key === k)?.label || k.replace(/^p:/, ""),
      key: k,
      width: k === "description" ? 48 : 28,
    })),
    ...internal.map((k) => ({ header: k, key: k, width: 20, hidden: true })),
  ];
  const relations = new Map(
    tree.relationTypes?.map((type) => [type.id, relationTypeLabel(type, language)]),
  );
  const counts = columns.some(isNodeCountColumn) ? nodeCounts(fullTreeNodes) : null;
  const rows = exportRows(tree.nodes, options?.orderedRows);
  rows.forEach(({ node: n }) => {
    const original = originals.get(n.id) || n;
    const row: any = {
      __id: n.id,
      __parent: n.parentId || "",
      __kind: n.kind,
      __name: original.name,
      __description: original.description,
      __color: n.color,
      __image: n.image,
      __props: JSON.stringify(original.props),
      __order: n.order,
      __done: !!n.done,
      __status: n.status ?? "",
      __temporaryLevel: n.temporaryLevel ?? "",
      __preserveSiblingOrder: n.preserveSiblingOrder ? "1" : "",
      __quiz: original.quiz ? JSON.stringify(original.quiz) : "",
      __quizPassMinimum: n.quizPassMinimum ?? "",
    };
    const glossary = glossaries.get(n.id);
    // Avoid splitting UTF-16 surrogate pairs across cells in the XLSX archive.
    if (glossary) {
      let start = 0;
      glossaryColumns.forEach((key, index) => {
        let end = Math.min(glossary.length, (index + 1) * glossaryChunkLength);
        if (/^[\uDC00-\uDFFF]$/.test(glossary[end] ?? "")) end--;
        row[key] = glossary.slice(start, end);
        start = end;
      });
    }
    columns.forEach((k) => {
      const raw =
        counts && isNodeCountColumn(k)
          ? nodeCountValue(counts, n.id, k)
          : k === "image"
            ? imageUrl(n.image, window.location.origin)
            : k === parentRelationColumn ||
                k === allowedParentRelationsColumn ||
                k === childRelationsColumn
              ? relationCellText(n, k, relations, tr)
              : value(n, k, tr);
      row[k] = raw.trim() !== "" && /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw;
      if (k === "image" && raw && options?.imageMode !== "icon")
        row[k] = { text: raw, hyperlink: raw };
    });
    sheet.addRow(row);
  });
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: {
      row: Math.max(1, rows.length + 1),
      column: Math.max(1, columns.length),
    },
  };
  if (options?.excelStyled !== false) {
    sheet.getRow(1).font = {
      bold: true,
      color: { argb: dataColors.excelHeadingText },
    };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: dataColors.excelHeadingFill },
    };
    sheet.getRow(1).height = 27;
    sheet.eachRow((row, idx) => {
      if (idx > 1) {
        row.alignment = { vertical: "top", wrapText: true };
        if (idx % 2 === 0)
          row.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: dataColors.excelStripe },
          };
      }
    });
  }
  if (options?.imageMode === "icon" && columns.includes("image")) {
    const col = columns.indexOf("image");
    for (let i = 0; i < rows.length; i++) {
      const n = rows[i].node;
      if (!n.image) continue;
      const png = await iconData(n.image);
      const id = workbook.addImage({
        buffer: png.data as any,
        extension: "png",
      });
      sheet.getCell(i + 2, col + 1).value = "";
      sheet.addImage(id, {
        tl: { col, row: i + 1 },
        ext: { width: 48, height: 48 },
      });
      sheet.getRow(i + 2).height = 40;
    }
  }
  if (sum && rows.length) {
    const total = sheet.addRow({});
    columns.forEach((k, i) => {
      const vals = rows.map(({ node }) => value(node, k, tr)).filter((v) => v.trim() !== "");
      if (vals.length && vals.every((v) => /^-?\d+(\.\d+)?$/.test(v))) {
        const col = sheet.getColumn(i + 1).letter;
        total.getCell(i + 1).value = {
          formula: `SUM(${col}2:${col}${rows.length + 1})`,
          result: vals.reduce((s, v) => s + Number(v), 0),
        };
      }
    });
    total.font = { bold: true };
    if (!total.getCell(1).value) total.getCell(1).value = tr(messages.exportTotal);
  }
  const data = await workbook.xlsx.writeBuffer();
  return new Blob([data as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
export async function exportExcel(...args: Parameters<typeof createExcel>) {
  download(await createExcel(...args), args[0].name + ".xlsx");
}
