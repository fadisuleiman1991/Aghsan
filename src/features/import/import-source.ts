import {
  normalizeRelationTypes,
  validateNodeRelations,
  type RelationType,
} from "../../domain/trees/node-relations";
import {
  normalizeNodeLevels,
  validateRankedTree,
  type NodeLevel,
} from "../../domain/trees/node-levels";
import { messages } from "../../shared/i18n/translations";
import { validateNodes, flatten, treeColor } from "../../domain/trees/model";
import { validateTaskStages, type TaskStages } from "../../domain/trees/task-stages";
import type { Node } from "../../domain/trees/model";
import {
  inferDefinitions,
  normalizeProperties,
  propertyValue,
  validateDefinitions,
} from "../../domain/properties/tree-properties";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { detectMapping, recordsToNodes, normalizeImage } from "./import-mapping";
import type { ImportSettings } from "./import-mapping";
import { textToNodes } from "./import-text";
export type ImportSource = {
  format: string;
  columns: string[];
  records?: Record<string, unknown>[];
  nodes?: Node[];
  text?: string;
  definitions?: PropertyDefinition[];
  taskStages?: TaskStages;
  nodeLevels?: NodeLevel[];
  relationTypes?: RelationType[];
  color?: string | null;
  warnings: string[];
  images: Record<string, string>;
  metadata: boolean;
};
const columnsOf = (records: Record<string, unknown>[]) => [
  ...new Set(records.flatMap((r) => Object.keys(r))),
];
export function detectFormat(name: string, mime = "") {
  const extension = name.split(".").at(-1)?.toLowerCase() || "";
  const extensions: Record<string, string> = {
    json: "json",
    yaml: "yaml",
    yml: "yaml",
    txt: "txt",
    docx: "word",
    xlsx: "excel",
    pdf: "pdf",
    jpg: "image",
    jpeg: "image",
    png: "image",
    webp: "image",
  };
  const mimes: Record<string, string> = {
    "application/json": "json",
    "application/yaml": "yaml",
    "text/yaml": "yaml",
    "application/x-yaml": "yaml",
    "text/plain": "txt",
    "application/pdf": "pdf",
    "image/jpeg": "image",
    "image/png": "image",
    "image/webp": "image",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "word",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "excel",
  };
  return extensions[extension] || mimes[mime.split(";")[0].trim().toLowerCase()] || "";
}
export function checkDataGraph(data: unknown) {
  const seen = new WeakSet<object>(),
    stack = [data];
  while (stack.length) {
    const value = stack.pop();
    if (value && typeof value === "object") {
      if (seen.has(value)) throw Error(messages.yamlReferencesUnsupported);
      seen.add(value);
      for (const child of Object.values(value)) stack.push(child);
    }
  }
}
export async function readImportSource(
  file: File,
  format: string,
  settings: ImportSettings,
  options: {
    ocrLanguage?: string;
    forceOcr?: boolean;
    useAghsanAttachment?: boolean;
    progress?: (message: string) => void;
  } = {},
): Promise<ImportSource> {
  if (file.size > 32 * 1024 * 1024) throw Error(messages.theFileExceeds32Mb);
  format = format === "auto" ? detectFormat(file.name, file.type) : format;
  if (!format) throw Error(messages.chooseFileTypeManually);
  const source: ImportSource = {
    format,
    columns: [],
    warnings: [],
    images: {},
    metadata: false,
  };
  if (format === "json" || format === "yaml") {
    let data: any;
    if (format === "json") data = JSON.parse(await file.text());
    else {
      const yaml = await import("js-yaml");
      data = yaml.load(await file.text(), { schema: yaml.JSON_SCHEMA });
      checkDataGraph(data);
    }
    const rows = Array.isArray(data)
      ? data
      : Array.isArray(data?.nodes)
        ? data.nodes
        : Array.isArray(data?.items)
          ? data.items
          : data && typeof data === "object"
            ? [data]
            : null;
    if (
      !rows ||
      (!rows.length && data?.format !== "aghsan-v1") ||
      rows.some((r: unknown) => !r || typeof r !== "object" || Array.isArray(r))
    )
      throw Error(messages.importRecordsRequired);
    source.records = rows;
    source.columns = columnsOf(rows);
    if (data?.format === "aghsan-v1") {
      try {
        const normalized = rows.map((n: any) => {
          const copy = { ...n };
          if (
            typeof copy.image === "string" &&
            /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(copy.image)
          ) {
            source.images[String(copy.id)] = copy.image;
            copy.image = "";
          } else if (copy.image)
            copy.image = normalizeImage(copy.image, location.origin) || copy.image;
          return copy;
        });
        source.nodes = validateNodes(normalized);
        source.metadata = true;
        source.definitions =
          data.propertyDefinitions === undefined
            ? undefined
            : validateDefinitions(data.propertyDefinitions);
        source.color = treeColor(data.color);
        source.taskStages = validateTaskStages(data.taskStages);
        source.nodeLevels = normalizeNodeLevels(data.nodeLevels);
        validateRankedTree(source.nodes, source.nodeLevels);
        source.relationTypes = normalizeRelationTypes(data.relationTypes);
        validateNodeRelations(source.nodes, source.relationTypes);
      } catch {
        source.nodes = undefined;
        source.nodeLevels = undefined;
        source.relationTypes = undefined;
        source.metadata = false;
        source.images = {};
        source.warnings.push(messages.someSourceMetadataIsMissingReviewThe);
      }
    }
    return source;
  }
  if (format === "excel") {
    const ExcelJS = (await import("exceljs")).default;
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await file.arrayBuffer());
    const sheet = book.worksheets.find((s) => s.name !== "_aghsan_schema");
    if (!sheet) throw Error(messages.noTableInFile);
    const headers: string[] = [];
    sheet.getRow(settings.headerRow).eachCell({ includeEmpty: true }, (cell, col) => {
      const base = cell.text.trim() || "Column " + col;
      headers[col - 1] = headers.includes(base) ? base + " #" + col : base;
    });
    const records: Record<string, unknown>[] = [];
    sheet.eachRow((row, i) => {
      if (i <= settings.headerRow) return;
      const record: Record<string, unknown> = {};
      headers.forEach((key, col) => {
        record[key] = row.getCell(col + 1).text;
      });
      if (headers.includes("__id") && !record.__id) return;
      records.push(record);
    });
    source.records = records;
    source.columns = headers;
    if (headers.includes("__id") && headers.includes("__parent")) {
      try {
        const { importTree } = await import("./office");
        source.nodes = await importTree(file, "excel", {
          onDefinitions: (d) => (source.definitions = d),
        });
        source.metadata = true;
      } catch {
        source.warnings.push(messages.theHiddenExcelStructureCouldNotBe);
      }
    }
    return source;
  }
  if (format === "word") {
    const { importTree } = await import("./office");
    source.nodes = await importTree(file, "word", {
      onImage: (id, data) => (source.images[id] = data),
    });
    source.text = flatten(source.nodes)
      .map(
        ({ node, depth }) =>
          " ".repeat(depth * settings.indent) +
          (node.kind === "item" ? "- " : "") +
          (node.description || node.name) +
          (node.kind === "category" ? ":" : ""),
      )
      .join("\n");
    source.warnings.push(messages.structureIsInferredFromWordHeadingsAnd);
    return source;
  }
  if (format === "txt") {
    source.text = await file.text();
    return source;
  }
  const { readDocument } = await import("./import-documents");
  source.nodes = await readDocument(file, format, {
    ...options,
    columns: settings.documentColumns,
    headingSize: settings.headingSize,
    rtl: settings.rtl,
    onText: (text) => (source.text = text),
  });
  source.warnings.push(messages.pdfAndImageImportIsApproximateReview);
  return source;
}
export function previewImport(
  source: ImportSource,
  settings: ImportSettings,
  destinationDefinitions?: PropertyDefinition[],
) {
  const warnings = [...source.warnings],
    images: Record<string, string> = {};
  let nodes: Node[];
  let definitions: PropertyDefinition[] | undefined;
  let parsedTextTemplate = false;
  if (source.metadata && settings.useMetadata && source.nodes) {
    nodes = structuredClone(source.nodes);
    definitions = source.definitions;
    Object.assign(images, source.images);
  } else if (source.records) {
    nodes = recordsToNodes(
      source.records,
      settings.mapping || detectMapping(source.columns),
      location.origin,
      warnings,
      images,
    );
  } else if (source.nodes && source.format === "word" && settings.template === "{{name}}") {
    nodes = structuredClone(source.nodes);
    Object.assign(images, source.images);
  } else {
    nodes = textToNodes(source.text || "", {
      template: settings.template,
      indent: settings.indent,
      origin: location.origin,
    });
    parsedTextTemplate = true;
  }
  if (!definitions) {
    // Text templates may name an existing field or paste its export ID. Use
    // that field's real type when importing into a tree; structured input
    // still owns its schema and plain text to a new tree still infers types.
    const destination = parsedTextTemplate ? destinationDefinitions || [] : [];
    // Explicit stable IDs address fields at any depth. Name tokens retain the
    // original root-field grammar; nested names alone can be ambiguous.
    const byId = new Map<string, PropertyDefinition[]>();
    const index = (fields: PropertyDefinition[], parents: PropertyDefinition[] = []) => {
      for (const field of fields) {
        const path = [...parents, field];
        byId.set(field.id, path);
        index(field.children, path);
      }
    };
    index(destination);
    const byName = new Map(destination.map((d) => [d.name, [d]]));
    const existing = (name: string) => byId.get(name) || byName.get(name);
    const matchDestination =
      !!destination.length && nodes.some((n) => n.props.some((p) => existing(p.name)));
    const inferred = inferDefinitions(
      matchDestination
        ? nodes.map((n) => ({ ...n, props: n.props.filter((p) => !existing(p.name)) }))
        : nodes,
    );
    if (matchDestination) {
      for (const d of inferred) d.id = crypto.randomUUID();
      nodes = nodes.map((n) => {
        const props: Node["props"] = [];
        const assigned = new Set<string>();
        for (const p of n.props) {
          const path = existing(p.name);
          if (!path) { props.push(p); continue; }
          let siblings = props;
          for (const [i, d] of path.entries()) {
            let item = siblings.find((field) => field.id === d.id);
            if (!item) {
              item = { id: d.id, name: d.name, value: "", children: [] };
              siblings.push(item);
            }
            if (i === path.length - 1) {
              if (assigned.has(d.id)) throw Error(messages.propertyNamesAndIdsMustBeUnique);
              assigned.add(d.id);
              item.value = p.value;
            }
            siblings = item.children;
          }
        }
        return { ...n, props };
      });
    }
    definitions = matchDestination ? [...destination, ...inferred] : inferred;
    nodes = normalizeProperties(nodes, definitions);
    const pending = [...inferred];
    while (pending.length) {
      const d = pending.pop()!;
      pending.push(...d.children);
      if (d.type === "text") {
        const values = nodes.map((n) => propertyValue(n.props, d.id)).filter((v) => v.trim());
        if (values.length && values.every((v) => /^-?\d+(\.\d+)?$/.test(v))) d.type = "number";
      }
    }
  }
  return {
    nodes,
    definitions,
    images,
    warnings: [...new Set(warnings)],
    color: source.color,
  };
}
