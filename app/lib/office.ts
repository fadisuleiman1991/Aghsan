import { messages } from "../translations";
import { translateText } from "./i18n";
import { getLocale, isLanguage } from "./locales";
import { isTaskStatus } from "./tasks";
import type { Language } from "./locales";
import { dataColors } from "./colors";
import {
  definitionColumns,
  inferDefinitions,
  propertyValue,
  validateDefinitions,
  normalizeProperties,
} from "./tree-properties";
import type { PropertyDefinition } from "./tree-properties";

import type { Node, Property, Tree } from "./model";
import { children, flatten, validateNodes, treeColor } from "./model";
import {
  exportObject,
  toYaml,
  toTxt,
  formatNode,
  imageUrl,
} from "./export-data";
import type { ExportSettings as Options } from "./export-data";
function download(data: Blob, name: string) {
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
export function downloadJson(tree: Tree) {
  download(
    new Blob(
      [
        JSON.stringify(
          {
            format: "aghsan-v1",
            name: tree.name,
            type: tree.type,
            color: tree.color,
            propertyDefinitions:
              tree.propertyDefinitions || inferDefinitions(tree.nodes),
            nodes: tree.nodes,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
    tree.name + ".json",
  );
}
function entries(props: Property[], prefix = ""): [string, string][] {
  return props.flatMap((p) => {
    const key = prefix ? prefix + " / " + p.name : p.name;
    return [[key, p.value] as [string, string], ...entries(p.children, key)];
  });
}
const labels: Record<string, string> = {
  name: messages.name,
  kind: messages.representation,
  description: messages.description,
  color: messages.color,
  image: messages.image,
};
function value(n: Node, k: string, language: Language = "ar") {
  return k === "kind"
    ? translateText(n.kind === "category" ? messages.category : messages.item, language)
    : k.startsWith("p:")
      ? propertyValue(n.props, k.slice(2)) ||
        entries(n.props).find(([name]) => name === k.slice(2))?.[1] ||
        ""
      : String((n as any)[k] || "");
}
export async function exportExcel(
  tree: Tree,
  columns: string[],
  sum: boolean,
  language = "ar",
  options?: Options,
) {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const lang = isLanguage(language) ? language : "ar";
  const sheet = workbook.addWorksheet(translateText(messages.exportSheetName, lang), {
    views: [
      {
        rightToLeft: getLocale(language).direction === "rtl",
        state: "frozen",
        xSplit: 1,
        ySplit: 1,
      },
    ],
  });
  const columnLabels = Object.fromEntries(
    Object.entries(labels).map(([key, title]) => [
      key,
      translateText(title, lang),
    ]),
  );
  const propertyColumns = definitionColumns(
    tree.propertyDefinitions || inferDefinitions(tree.nodes),
  );
  const metadata = workbook.addWorksheet("_aghsan_schema", {
    state: "veryHidden",
  });
  metadata.getCell("A1").value = "aghsan-property-schema-v1";
  const schemaJson = JSON.stringify(
    tree.propertyDefinitions || inferDefinitions(tree.nodes),
  );
  for (let start = 0, row = 2; start < schemaJson.length; start += 30000, row++)
    metadata.getCell(row, 1).value = schemaJson.slice(start, start + 30000);
  const glossaryPrefix = "__dataTranslations";
  const glossaryChunkLength = 30000;
  const glossaries = new Map(tree.nodes.flatMap((node) =>
    node.dataTranslations?.length ? [[node.id, JSON.stringify(node.dataTranslations)] as const] : [],
  ));
  const glossaryCount = Array.from(glossaries.values()).reduce(
    (count, value) => Math.max(count, Math.ceil(value.length / glossaryChunkLength)), 0,
  );
  const glossaryColumns = Array.from({ length: glossaryCount }, (_, index) => glossaryPrefix + index);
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
    "__quiz",
    "__quizPassMinimum",
    ...glossaryColumns,
  ];
  sheet.columns = [
    ...columns.map((k) => ({
      header:
        columnLabels[k] ||
        propertyColumns.find((c) => c.key === k)?.label ||
        k.slice(2),
      key: k,
      width: k === "description" ? 48 : 28,
    })),
    ...internal.map((k) => ({ header: k, key: k, width: 20, hidden: true })),
  ];
  const rows = flatten(tree.nodes);
  rows.forEach(({ node: n }) => {
    const row: any = {
      __id: n.id,
      __parent: n.parentId || "",
      __kind: n.kind,
      __name: n.name,
      __description: n.description,
      __color: n.color,
      __image: n.image,
      __props: JSON.stringify(n.props),
      __order: n.order,
      __done: !!n.done,
      __status: n.status ?? "",
      __quiz: n.quiz ? JSON.stringify(n.quiz) : "",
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
        k === "image"
          ? imageUrl(n.image, window.location.origin)
          : value(n, k, lang);
      row[k] =
        raw.trim() !== "" && /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw;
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
      const vals = rows
        .map(({ node }) => value(node, k))
        .filter((v) => v.trim() !== "");
      if (vals.length && vals.every((v) => /^-?\d+(\.\d+)?$/.test(v))) {
        const col = sheet.getColumn(i + 1).letter;
        total.getCell(i + 1).value = {
          formula: `SUM(${col}2:${col}${rows.length + 1})`,
          result: vals.reduce((s, v) => s + Number(v), 0),
        };
      }
    });
    total.font = { bold: true };
    if (!total.getCell(1).value) total.getCell(1).value = translateText(messages.exportTotal, lang);
  }
  const data = await workbook.xlsx.writeBuffer();
  download(
    new Blob([data as BlobPart], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    tree.name + ".xlsx",
  );
}
async function iconData(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw Error(messages.exportImageLoadFailed);
  const bitmap = await createImageBitmap(await response.blob());
  const scale = Math.min(64 / bitmap.width, 64 / bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale)),
    height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw Error(messages.imagePreparationFailed);
  return {
    data: new Uint8Array(await blob.arrayBuffer()),
    url: canvas.toDataURL("image/png"),
    width,
    height,
  };
}
export async function downloadStructured(
  tree: Tree,
  format: string,
  o: Options,
) {
  if (format === "txt") {
    download(
      new Blob([toTxt(tree, o, window.location.origin)], {
        type: "text/plain;charset=utf-8",
      }),
      tree.name + ".txt",
    );
    return;
  }
  const data = exportObject(tree, o.fields, window.location.origin);
  if (o.imageMode === "icon" && o.fields.includes("image"))
    for (const node of data.nodes)
      if (node.image) node.image = (await iconData(String(node.image))).url;
  download(
    new Blob(
      [format === "yaml" ? toYaml(data) : JSON.stringify(data, null, 2)],
      { type: format === "yaml" ? "application/yaml" : "application/json" },
    ),
    tree.name + "." + format,
  );
}
export async function createWord(tree: Tree, o: Options) {
  const d = await import("docx");
  const color = o.color.replace("#", "");
  const run = (text: string, heading = false) =>
    new d.TextRun({
      children: text
        .split(/\r?\n/)
        .flatMap((line, index) =>
          index ? [new d.CarriageReturn(), line] : [line],
        ),
      ...(!heading
        ? { font: o.font, size: o.size * 2, color }
        : o.headingColor
          ? { color: o.headingColor.replace("#", "") }
          : {}),
      rightToLeft: o.rtl,
    });
  const blocks: any[] = [];
  let firstHeading = true;
  for (const { node: n, depth } of flatten(tree.nodes)) {
    const embedded =
      o.imageMode === "icon" &&
      /\{\{\s*image\s*\}\}/.test(o.template) &&
      n.image;
    const text = formatNode(
      n,
      o.template,
      depth,
      window.location.origin,
      embedded ? "" : undefined,
    );
    blocks.push(
      new d.Paragraph({
        children:
          o.imageMode === "link" && n.image
            ? text
                .split(imageUrl(n.image, window.location.origin))
                .flatMap((part, index) =>
                  index
                    ? [
                        new d.ExternalHyperlink({
                          link: imageUrl(n.image, window.location.origin),
                          children: [
                            run(
                              imageUrl(n.image, window.location.origin),
                              n.kind === "category",
                            ),
                          ],
                        }),
                        run(part, n.kind === "category"),
                      ]
                    : [run(part, n.kind === "category")],
                )
            : [run(text, n.kind === "category")],
        bidirectional: o.rtl,
        spacing: {
          before: n.kind === "category" ? (firstHeading ? 0 : 240) : 0,
          after: 100,
        },
        ...(n.kind === "category"
          ? { heading: ("Heading" + Math.min(depth + 1, 9)) as any }
          : {
              numbering: {
                reference: "tree-bullets",
                level: Math.min(depth, 8),
              },
            }),
      }),
    );
    if (n.kind === "category") firstHeading = false;
    if (embedded) {
      const png = await iconData(n.image);
      blocks.push(
        new d.Paragraph({
          children: [
            new d.ImageRun({
              type: "png",
              data: png.data,
              transformation: { width: png.width, height: png.height },
              altText: { title: n.name, name: n.name, description: n.name },
            }),
          ],
          bidirectional: o.rtl,
        }),
      );
    }
  }
  const margin = o.compact ? 720 : 1440;
  const headingFactors = [1.67, 1.5, 1.33, 1.17, 1.08, 1, 0.92, 0.83, 0.75];
  const headingStyles = headingFactors.map((factor, i) => ({
    id: "Heading" + (i + 1),
    name: "heading " + (i + 1),
    basedOn: "Normal",
    next: "Normal",
    quickFormat: true,
    run: {
      size: Math.max(16, Math.round(o.size * factor * 2)),
      color: (
        o.headingColor ||
        ([2, 5, 8].includes(i)
          ? dataColors.wordHeadingDeep
          : dataColors.wordHeading)
      ).replace("#", ""),
      bold: i < 3,
      italics: [3, 6, 8].includes(i),
    },
    paragraph: {
      outlineLevel: i,
      keepNext: true,
      spacing: { before: 240, after: 100 },
    },
  }));
  const sectionProperties = {
    type: d.SectionType.NEXT_PAGE,
    column: { count: o.pageColumns, space: 360, equalWidth: true },
    page: {
      margin: { top: margin, bottom: margin, left: margin, right: margin },
    },
  };
  const footer = () =>
    o.pageNumbers
      ? {
          footers: {
            default: new d.Footer({
              children: [
                new d.Paragraph({
                  alignment: d.AlignmentType.CENTER,
                  children: [
                    new d.TextRun({ children: [d.PageNumber.CURRENT] }),
                  ],
                }),
              ],
            }),
          },
        }
      : {};
  const tocTitle = getLocale(o.language).contentsTitle;
  const sections: any[] = [];
  if (o.toc)
    sections.push({
      properties: sectionProperties,
      ...footer(),
      children: [
        new d.Paragraph({
          style: "TOCHeading",
          children: [run(tocTitle, true)],
          bidirectional: o.rtl,
          spacing: { before: 0, after: 120 },
        }),
        new d.TableOfContents(tocTitle, {
          hyperlink: false,
          headingStyleRange: "1-9",
          tabLeader: d.LeaderType.NONE,
        }),
      ],
    });
  sections.push({
    properties: sectionProperties,
    ...footer(),
    children: blocks,
  });
  const doc = new d.Document({
    creator: messages.aghsan,
    title: tree.name,
    features: { updateFields: true },
    styles: {
      default: { document: { run: { font: o.font, size: o.size * 2, color } } },
      paragraphStyles: [
        ...headingStyles,
        {
          id: "TOCHeading",
          name: "TOC Heading",
          basedOn: "Heading1",
          next: "Normal",
          run: { underline: { type: d.UnderlineType.NONE } },
          paragraph: {
            outlineLevel: 9,
            keepNext: true,
            spacing: { before: 0, after: 120 },
          },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: "tree-bullets",
          levels: Array.from({ length: 9 }, (_, i) => ({
            level: i,
            format: d.LevelFormat.BULLET,
            text: "•",
            alignment: o.rtl ? d.AlignmentType.RIGHT : d.AlignmentType.LEFT,
            style: {
              paragraph: { indent: { start: 240 * (i + 1), hanging: 120 } },
            },
          })),
        },
      ],
    },
    sections,
  });
  return d.Packer.toBlob(doc);
}
export async function exportWord(tree: Tree, o: Options) {
  download(await createWord(tree, o), tree.name + ".docx");
}
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function printTree(
  tree: Tree,
  o: Options,
  popup = window.open("", "_blank"),
) {
  if (!popup) throw Error(messages.allowPrintWindow);
  const nodeText = (n: Node, depth: number) => {
    const link = imageUrl(n.image, window.location.origin);
    let html = esc(
      formatNode(
        n,
        o.template,
        depth,
        window.location.origin,
        o.imageMode === "icon" && n.image ? "" : undefined,
      ),
    );
    if (o.imageMode === "link" && link)
      html = html
        .split(esc(link))
        .join('<a href="' + esc(link) + '">' + esc(link) + "</a>");
    if (
      o.imageMode === "icon" &&
      link &&
      /\{\{\s*image\s*\}\}/.test(o.template)
    )
      html += '<img src="' + esc(link) + '" alt="' + esc(n.name) + '"/>';
    return html;
  };
  const toc = o.toc
    ? '<nav class="toc-section"><h1 class="toc-title">' +
      esc(getLocale(o.language).contentsTitle) +
      '</h1><div class="toc-entries">' +
      flatten(tree.nodes)
        .filter(({ node }) => node.kind === "category")
        .map(
          ({ node, depth }) =>
            '<div style="padding-inline-start:' +
            depth * 12 +
            'px"><a href="#node-' +
            esc(node.id) +
            '">' +
            esc(node.name) +
            "</a></div>",
        )
        .join("") +
      "</div></nav>"
    : "";
  let firstContentHeading = true;
  function render(parent: string | null, depth: number): string {
    const siblings = children(tree.nodes, parent);
    let html = "";
    let list = false;
    for (const n of siblings) {
      if (n.kind === "category") {
        if (list) {
          html += "</ul>";
          list = false;
        }
        const level = Math.min(depth + 1, 6);
        html +=
          "<h" +
          level +
          (firstContentHeading ? ' class="first-content-heading"' : "") +
          ' id="node-' +
          esc(n.id) +
          '">' +
          nodeText(n, depth) +
          "</h" +
          level +
          ">";
        firstContentHeading = false;
        html += render(n.id, depth + 1);
      } else {
        if (!list) {
          html += "<ul>";
          list = true;
        }
        html += "<li>" + nodeText(n, depth) + render(n.id, depth + 1) + "</li>";
      }
    }
    return html + (list ? "</ul>" : "");
  }
  popup.document.write(
    `<!doctype html><html lang="${o.language || "ar"}" dir="${o.rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(tree.name)}</title><style>@page{size:A4;margin:${o.compact ? "12.7mm" : "25.4mm"};${o.pageNumbers ? "@bottom-center{content:counter(page)}" : ""}}body{font-family:"${esc(o.font)}",sans-serif;font-size:${o.size}pt;color:${esc(o.color)};line-height:1.4}main{column-count:${o.pageColumns};column-gap:6.35mm}h1,h2,h3,h4,h5,h6{break-after:avoid;margin:12px 0 6px;font-size:${o.size + 2}pt}li{margin:0}ul{padding-inline-start:18px;margin:0}img{width:48px;height:48px;object-fit:contain;vertical-align:middle}nav{break-after:page}a{color:inherit}main{white-space:pre-wrap}.toc-entries{column-count:${o.pageColumns};column-gap:6.35mm}.toc-section a{text-decoration:none}.toc-title,.first-content-heading{margin-top:0!important}h1{font-size:${o.size * 1.67}pt}h2{font-size:${o.size * 1.5}pt}h3{font-size:${o.size * 1.33}pt}h4{font-size:${o.size * 1.17}pt}h5{font-size:${o.size * 1.08}pt}h6{font-size:${o.size}pt}h1,h2,h3,h4,h5,h6{color:${esc(o.headingColor || dataColors.wordHeading)}}h3,h6{color:${esc(o.headingColor || dataColors.wordHeadingDeep)}}</style></head><body>${toc}<main>${render(null, 0)}</main></body></html>`,
  );
  popup.document.close();
  popup.focus();
  Promise.all(
    Array.from(popup.document.images).map((image) =>
      image.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            image.onload = resolve;
            image.onerror = resolve;
          }),
    ),
  ).then(() => popup.print());
}
export async function importTree(
  file: File,
  format: string,
  options: {
    ocrLanguage?: string;
    forceOcr?: boolean;
    progress?: (message: string) => void;
    onColor?: (color: string | null) => void;
    onDefinitions?: (definitions: PropertyDefinition[]) => void;
    onImage?: (nodeId: string, data: string) => void;
  } = {},
): Promise<Node[]> {
  if (file.size > 32 * 1024 * 1024) throw Error(messages.theFileExceeds32Mb);
  if (["txt", "pdf", "image"].includes(format)) {
    const { readDocument } = await import("./import-documents");
    return readDocument(file, format, options);
  }
  if (format === "json") {
    const data = JSON.parse(await file.text());
    options.onColor?.(treeColor(data.color));
    const raw = Array.isArray(data) ? data : data.nodes;
    if (Array.isArray(raw))
      for (const n of raw) {
        if (
          typeof n.image === "string" &&
          n.image.startsWith(window.location.origin + "/api/media?")
        )
          n.image = n.image.slice(window.location.origin.length);
      }
    const nodes = validateNodes(raw);
    if (data.propertyDefinitions !== undefined) {
      const schema = validateDefinitions(data.propertyDefinitions);
      options.onDefinitions?.(schema);
      return normalizeProperties(nodes, schema);
    }
    return nodes;
  }
  if (format === "excel") {
    const ExcelJS = (await import("exceljs")).default;
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await file.arrayBuffer());
    const meta = book.getWorksheet("_aghsan_schema");
    let schema: PropertyDefinition[] | undefined;
    if (meta?.getCell("A1").text === "aghsan-property-schema-v1") {
      let json = "";
      for (let i = 2; i <= meta.rowCount; i++) json += meta.getCell(i, 1).text;
      schema = validateDefinitions(JSON.parse(json));
      options.onDefinitions?.(schema);
    }
    const sheet = book.worksheets.find((s) => s.name !== "_aghsan_schema");
    if (!sheet) throw Error(messages.spreadsheetHasNoTable);
    const headers = sheet.getRow(1).values as any[];
    const index = (...names: string[]) =>
      headers.findIndex((h) => names.includes(String(h)));
    const idCol = index("__id", "المعرف", "id"),
      parentCol = index("__parent", messages.parent, "parent"),
      nameCol = index("__name", messages.name, "name"),
      kindCol = index("__kind", messages.representation, "kind");
    if (nameCol < 0) throw Error(messages.spreadsheetNameColumnRequired);
    const glossaryColumns = headers.flatMap((header, column) => {
      const match = /^__dataTranslations(\d+)$/.exec(String(header));
      return match ? [{ column, part: Number(match[1]) }] : [];
    }).sort((a, b) => a.part - b.part);
    const text = (row: any, col: number) =>
      col > 0 ? row.getCell(col).text : "";
    const nodes: Node[] = [];
    sheet.eachRow((row, i) => {
      if (
        i === 1 ||
        text(row, nameCol) === messages.exportTotal ||
        !text(row, nameCol).trim()
      )
        return;
      const kind = text(row, kindCol);
      let props: Property[] = [];
      const propsCol = index("__props");
      if (propsCol > 0) {
        try {
          props = JSON.parse(text(row, propsCol) || "[]");
        } catch {}
      } else
        headers.forEach((h, k) => {
          if (
            k &&
            h &&
            ![
              idCol,
              parentCol,
              nameCol,
              kindCol,
              index(messages.description, "description"),
              index(messages.color, "color"),
              index(messages.image, "image"),
            ].includes(k) &&
            !String(h).startsWith("__")
          )
            props.push({
              id: crypto.randomUUID(),
              name: String(h),
              value: text(row, k),
              children: [],
            });
        });
      const status = text(row, index("__status"));
      const quiz = text(row, index("__quiz"));
      const minimum = text(row, index("__quizPassMinimum"));
      const glossary = glossaryColumns.map(({ column }) => text(row, column)).join("");
      nodes.push({
        id: text(row, idCol) || crypto.randomUUID(),
        parentId: text(row, parentCol) || null,
        name: text(row, nameCol),
        kind: ["category", messages.category].includes(kind) ? "category" : "item",
        description: text(row, index("__description", messages.description, "description")),
        color: text(row, index("__color", messages.color, "color")) || dataColors.node,
        image: text(row, index("__image", messages.image, "image")),
        props,
        order:
          text(row, index("__order")) !== "" &&
          Number.isFinite(Number(text(row, index("__order"))))
            ? Number(text(row, index("__order")))
            : i,
        done: text(row, index("__done")) === "true",
        ...(isTaskStatus(status) ? { status } : {}),
        ...(quiz ? { quiz: JSON.parse(quiz) } : {}),
        ...(minimum !== "" ? { quizPassMinimum: Number(minimum) } : {}),
        ...(glossary ? { dataTranslations: JSON.parse(glossary) } : {}),
      });
    });
    const ids = new Set(nodes.map((n) => n.id));
    for (const n of nodes) {
      if (n.parentId && !ids.has(n.parentId)) {
        const parent = nodes.find((x) => x.name === n.parentId);
        if (!parent) throw Error(messages.spreadsheetParentMissing + n.parentId);
        n.parentId = parent.id;
      }
    }
    return schema
      ? normalizeProperties(validateNodes(nodes), schema)
      : validateNodes(nodes);
  }
  const mammoth = await import("mammoth");
  const result = await mammoth.convertToHtml({
    arrayBuffer: await file.arrayBuffer(),
  });
  const doc = new DOMParser().parseFromString(result.value, "text/html");
  const nodes: Node[] = [];
  const stack: { id: string; level: number }[] = [];
  let lastNode: Node | null = null;
  const attachImage = (node: Node | null, el: Element) => {
    const image = el.querySelector("img");
    const src = image?.getAttribute("src") || "";
    if (
      node &&
      /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src)
    )
      options.onImage?.(node.id, src);
  };
  const add = (
    name: string,
    kind: "category" | "item",
    parentId: string | null,
    description = "",
  ) => {
    if (!name.trim()) return null;
    const n: Node = {
      id: crypto.randomUUID(),
      name: name.trim().slice(0, 200),
      kind,
      parentId,
      description,
      color: dataColors.node,
      image: "",
      props: [],
      order: nodes.length,
    };
    nodes.push(n);
    lastNode = n;
    return n;
  };
  function list(el: Element, parent: string | null) {
    for (const li of Array.from(el.children).filter(
      (x) => x.tagName === "LI",
    )) {
      const direct = Array.from(li.childNodes)
        .filter(
          (x) => !(x instanceof Element && ["UL", "OL"].includes(x.tagName)),
        )
        .map((x) => x.textContent)
        .join(" ")
        .trim();
      const n = add(direct, "item", parent);
      const own = li.cloneNode(true) as Element;
      own.querySelectorAll("ul,ol").forEach((el) => el.remove());
      attachImage(n, own);
      for (const nested of Array.from(li.children).filter((x) =>
        ["UL", "OL"].includes(x.tagName),
      ))
        list(nested, n?.id || parent);
    }
  }
  for (const el of Array.from(doc.body.children)) {
    if (!el.textContent?.trim() && el.querySelector("img")) {
      attachImage(lastNode, el);
      continue;
    }
    if (/^H[1-6]$/.test(el.tagName)) {
      const level = Number(el.tagName[1]);
      while (stack.length && stack[stack.length - 1].level >= level)
        stack.pop();
      const n = add(el.textContent || "", "category", stack.at(-1)?.id || null);
      if (n) stack.push({ id: n.id, level });
      attachImage(n, el);
    } else if (["UL", "OL"].includes(el.tagName))
      list(el, stack.at(-1)?.id || null);
    else if (el.textContent?.trim()) {
      const text = el.textContent.trim();
      add(
        text.length > 100 ? text.slice(0, 97) + "…" : text,
        "item",
        stack.at(-1)?.id || null,
        text.length > 100 ? text : "",
      );
    }
  }
  return validateNodes(nodes);
}
