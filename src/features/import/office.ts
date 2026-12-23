import { messages } from "../../shared/i18n/translations";
import { normalizeImage } from "./import-mapping";
import { dataColors } from "../../shared/theme/colors";

import { isTaskStatus } from "../../domain/trees/tasks";
import { validateDefinitions, normalizeProperties } from "../../domain/properties/tree-properties";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import type { Node, Property } from "../../domain/trees/model";
import { validateNodes, treeColor } from "../../domain/trees/model";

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
        if (typeof n.image === "string")
          n.image = normalizeImage(n.image, window.location.origin) || n.image;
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
    const index = (...names: string[]) => headers.findIndex((h) => names.includes(String(h)));
    const idCol = index("__id", "المعرف", "id"),
      parentCol = index("__parent", messages.parent, "parent"),
      nameCol = index("__name", messages.name, "name"),
      kindCol = index("__kind", messages.representation, "kind");
    if (nameCol < 0) throw Error(messages.spreadsheetNameColumnRequired);
    const glossaryColumns = headers
      .flatMap((header, column) => {
        const match = /^__dataTranslations(\d+)$/.exec(String(header));
        return match ? [{ column, part: Number(match[1]) }] : [];
      })
      .sort((a, b) => a.part - b.part);
    const text = (row: any, col: number) => (col > 0 ? row.getCell(col).text : "");
    const nodes: Node[] = [];
    sheet.eachRow((row, i) => {
      if (i === 1 || text(row, nameCol) === messages.exportTotal || !text(row, nameCol).trim())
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
      const temporaryLevel = Number(text(row, index("__temporaryLevel")));
      const quiz = text(row, index("__quiz"));
      const minimum = text(row, index("__quizPassMinimum"));
      const glossary = glossaryColumns.map(({ column }) => text(row, column)).join("");
      nodes.push({
        id: text(row, idCol) || crypto.randomUUID(),
        parentId: text(row, parentCol) || null,
        name: text(row, nameCol),
        ...(text(row, index("__preserveSiblingOrder")) === "1" ? { preserveSiblingOrder: true as const } : {}),
        ...(Number.isSafeInteger(temporaryLevel) && temporaryLevel > 0 ? { temporaryLevel } : {}),
        kind: ["category", messages.category].includes(kind) ? "category" : "item",
        description: text(row, index("__description", messages.description, "description")),
        color: text(row, index("__color", messages.color, "color")) || dataColors.node,
        image: text(row, index("__image", messages.image, "image")),
        props,
        order:
          text(row, index("__order")) !== "" && Number.isFinite(Number(text(row, index("__order"))))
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
    return schema ? normalizeProperties(validateNodes(nodes), schema) : validateNodes(nodes);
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
    if (node && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src))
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
    for (const li of Array.from(el.children).filter((x) => x.tagName === "LI")) {
      const direct = Array.from(li.childNodes)
        .filter((x) => !(x instanceof Element && ["UL", "OL"].includes(x.tagName)))
        .map((x) => x.textContent)
        .join(" ")
        .trim();
      const n = add(direct, "item", parent);
      const own = li.cloneNode(true) as Element;
      own.querySelectorAll("ul,ol").forEach((el) => el.remove());
      attachImage(n, own);
      for (const nested of Array.from(li.children).filter((x) => ["UL", "OL"].includes(x.tagName)))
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
      while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
      const n = add(el.textContent || "", "category", stack.at(-1)?.id || null);
      if (n) stack.push({ id: n.id, level });
      attachImage(n, el);
    } else if (["UL", "OL"].includes(el.tagName)) list(el, stack.at(-1)?.id || null);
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
