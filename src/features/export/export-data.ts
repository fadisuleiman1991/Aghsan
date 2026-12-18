import type { Node, Tree } from "../../domain/trees/model";
import { exportRows } from "./export-scope";
import { propertyValue } from "../../domain/properties/tree-properties";
export const exportFields = [
  "id",
  "parentId",
  "name",
  "kind",
  "description",
  "color",
  "image",
  "props",
  "order",
  "done",
  "status",
  "quiz",
  "quizPassMinimum",
  "dataTranslations",
];
export type ExportSettings = {
  orderedRows?: boolean;
  includeShortcuts?: boolean;
  headingColor?: string;
  compact: boolean;
  color: string;
  font: string;
  size: number;
  rtl: boolean;
  sum: boolean;
  language?: "ar" | "en" | "de";
  dataLanguage?: string;
  documentLanguage?: string;
  contentsTitle?: string;
  pageColumns: number;
  pageNumbers: boolean;
  toc: boolean;
  template: string;
  imageMode: "link" | "icon";
  excelStyled: boolean;
  fields: string[];
};
export function imageUrl(value: string, origin: string) {
  return value ? new URL(value, origin).href : "";
}
export function formatNode(
  node: Node,
  template = "{{name}}",
  depth = 0,
  origin = "https://example.invalid",
  image?: string,
  name?: string,
): string {
  return template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, key: string) => {
    if (key === "name" && name !== undefined) return name;
    if (key === "depth") return String(depth);
    if (key.startsWith("p:")) return propertyValue(node.props, key.slice(2));
    if (key === "image") return image ?? imageUrl(node.image, origin);
    if (key === "props") {
      const values: string[] = [];
      const pending = node.props.map((p) => ({ p, path: "" })).reverse();
      while (pending.length) {
        const { p, path } = pending.pop()!;
        const name = path ? path + " / " + p.name : p.name;
        values.push(name + ": " + p.value);
        pending.push(...p.children.map((child) => ({ p: child, path: name })).reverse());
      }
      return values.join("، ");
    }
    return exportFields.includes(key)
      ? String((node as unknown as Record<string, unknown>)[key] ?? "")
      : "";
  });
}
export function exportObject(
  tree: Tree,
  fields = exportFields,
  origin = "https://example.invalid",
  orderedRows = false,
) {
  return {
    format: "aghsan-v1",
    name: tree.name,
    type: tree.type,
    color: tree.color,
    ...(tree.relationTypes && fields.includes("id") ? { relationTypes: tree.relationTypes } : {}),
    ...(tree.nodeLevels && fields.includes("kind") ? { nodeLevels: tree.nodeLevels } : {}),
    ...(tree.taskStages && fields.includes("status") ? { taskStages: tree.taskStages } : {}),
    ...(fields.includes("props") ? { propertyDefinitions: tree.propertyDefinitions } : {}),
    nodes: exportRows(tree.nodes, orderedRows).map(({ node }) =>
      Object.fromEntries(
        [
          ...new Set([
            ...fields,
            ...(fields.includes("status") && node.taskStageId ? ["taskStageId"] : []),
            ...(fields.includes("kind") && node.levelId ? ["levelId"] : []),
            ...(fields.includes("id") && node.shortcutTo ? ["shortcutTo"] : []),
            ...(fields.includes("id") && node.relationTypeId ? ["relationTypeId"] : []),
            ...(fields.includes("id") && node.allowedChildRelationTypeIds
              ? ["allowedChildRelationTypeIds"]
              : []),
            ...(fields.includes("id") && node.allowedParentRelationTypeIds
              ? ["allowedParentRelationTypeIds"]
              : []),
          ]),
        ]
          .map((key) => [
            key,
            key === "image"
              ? imageUrl(node.image, origin)
              : key.startsWith("p:")
                ? propertyValue(node.props, key.slice(2))
                : (node as unknown as Record<string, unknown>)[key],
          ])
          .filter(([, v]) => v !== undefined),
      ),
    ),
  };
}
export function toYaml(value: unknown, level = 0): string {
  const pad = "  ".repeat(level),
    scalar = (v: unknown) => JSON.stringify(v);
  if (Array.isArray(value))
    return value.length
      ? value
          .map((v) =>
            v !== null && typeof v === "object"
              ? pad + "-\n" + toYaml(v, level + 1)
              : pad + "- " + scalar(v),
          )
          .join("\n")
      : pad + "[]";
  if (value !== null && typeof value === "object")
    return (
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .map(
          ([k, v]) =>
            pad +
            scalar(k) +
            ":" +
            (v !== null && typeof v === "object" ? "\n" + toYaml(v, level + 1) : " " + scalar(v)),
        )
        .join("\n") || pad + "{}"
    );
  return pad + scalar(value);
}
export function toTxt(
  tree: Tree,
  o: Pick<ExportSettings, "template" | "imageMode" | "orderedRows">,
  origin: string,
) {
  const lines: string[] = [];
  for (const { node, depth } of exportRows(tree.nodes, o.orderedRows)) {
    if (node.kind === "category" && lines.length) lines.push("");
    lines.push(
      "    ".repeat(depth) +
        (node.kind === "item" ? "- " : "") +
        formatNode(
          node,
          o.template,
          depth,
          origin,
          o.imageMode === "icon" && node.image ? "🖼" : undefined,
        ).replace(/\r?\n/g, " ") +
        (node.kind === "category" ? ":" : ""),
    );
  }
  return lines.join("\n") + "\n";
}
