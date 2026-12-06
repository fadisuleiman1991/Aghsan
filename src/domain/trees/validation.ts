import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { normalizeQuiz, normalizeQuizPassMinimum } from "./quiz";
import { validateTreeTextTranslations } from "./translated-tree-text";
import { isTaskStatus } from "./tasks";
import type { Node, Property } from "./model";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function validateProperty(value: unknown, depth = 0): Property {
  const prop = record(value);
  if (
    depth > 12 ||
    typeof prop.name !== "string" ||
    prop.name.length > 200 ||
    typeof prop.value !== "string" ||
    prop.value.length > 10000 ||
    !Array.isArray(prop.children) ||
    prop.children.length > 100
  )
    throw Error(messages.invalidProperty);

  return {
    id: String(prop.id).slice(0, 100),
    name: prop.name,
    value: prop.value,
    ...(typeof prop.manualValue === "string" && prop.manualValue.length <= 10000
      ? { manualValue: prop.manualValue }
      : {}),
    ...(prop.translations
      ? { translations: validateTranslations(prop.translations) }
      : {}),
    children: prop.children.map((child) => validateProperty(child, depth + 1)),
  };
}

function normalizeNode(
  value: unknown,
  position: number,
  ids: Set<string>,
): Node {
  const v = record(value);
  if (
    typeof v.id !== "string" ||
    !v.id ||
    v.id.length > 100 ||
    ids.has(v.id) ||
    (v.kind !== "category" && v.kind !== "item") ||
    typeof v.name !== "string" ||
    !v.name.trim() ||
    v.name.length > 200 ||
    typeof v.description !== "string" ||
    v.description.length > 20000 ||
    !Array.isArray(v.props) ||
    v.props.length > 100
  )
    throw Error(messages.invalidNodeData);
  ids.add(v.id);

  const image = String(v.image || "");
  if (image && !/^\/api\/media\?id=[a-f0-9-]{36}$/.test(image))
    throw Error(messages.uploadImageFromApp);
  const status = isTaskStatus(v.status) ? v.status : undefined;
  return {
    id: v.id,
    parentId: v.parentId === null ? null : String(v.parentId),
    kind: v.kind,
    name: v.name.trim(),
    description: v.description,
    color: /^#[0-9a-f]{6}$/i.test(String(v.color))
      ? (v.color as string)
      : dataColors.node,
    image,
    props: v.props.map((prop) => validateProperty(prop)),
    order:
      typeof v.order === "number" && Number.isFinite(v.order)
        ? v.order
        : position,
    ...(typeof v.metaSource === "string" && v.metaSource.length <= 100
      ? { metaSource: v.metaSource }
      : {}),
    ...(typeof v.metaVisibility === "string"
      ? { metaVisibility: v.metaVisibility }
      : {}),
    ...(typeof v.metaType === "string" ? { metaType: v.metaType } : {}),
    ...(typeof v.metaPending === "boolean"
      ? { metaPending: v.metaPending }
      : {}),
    ...(status ? { status } : {}),
    done: status ? status === "done" : !!v.done,
    ...(v.kind === "item" && v.quiz != null
      ? { quiz: normalizeQuiz(v.quiz) }
      : {}),
    ...(v.kind === "category" && v.quizPassMinimum != null
      ? { quizPassMinimum: normalizeQuizPassMinimum(v.quizPassMinimum) }
      : {}),
    ...(v.dataTranslations != null
      ? { dataTranslations: validateTreeTextTranslations(v.dataTranslations) }
      : {}),
  };
}

function validateParents(nodes: Node[]) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    if (!node.parentId) continue;
    const parent = byId.get(node.parentId);
    if (!parent) throw Error(messages.parentNotFound);
    if (node.kind === "category" && parent.kind === "item")
      throw Error(messages.aCategoryCannotBePlacedUnderAn);
  }

  // Walk each ancestry path iteratively to handle deep trees without overflowing the call stack.
  const visited = new Set<string>();
  for (const start of nodes) {
    const path = new Set<string>();
    let current: Node | undefined = start;
    while (current && !visited.has(current.id)) {
      if (path.has(current.id)) throw Error(messages.aTreeCannotContainACycle);
      path.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    for (const id of path) visited.add(id);
  }
}

export function validateNodes(input: unknown): Node[] {
  if (!Array.isArray(input)) throw Error(messages.invalidTreeData);
  const ids = new Set<string>();
  const nodes = input.map((node, position) =>
    normalizeNode(node, position, ids),
  );
  validateParents(nodes);
  return nodes;
}

export function treeColor(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value))
    throw Error(messages.invalidTreeColor);
  return value.toLowerCase();
}

export function validateTranslations(value: unknown): Record<string, string> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).length > 20
  )
    throw Error(messages.invalidTranslations);
  const result: Record<string, string> = {};
  for (const [key, text] of Object.entries(value)) {
    if (
      !/^[a-z]{2,3}(?:-[A-Za-z]{2,8})?$/.test(key) ||
      typeof text !== "string" ||
      text.length > 10000
    )
      throw Error(messages.invalidTranslations);
    result[key] = text;
  }
  return result;
}
