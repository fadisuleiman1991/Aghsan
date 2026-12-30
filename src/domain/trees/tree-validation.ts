import {validatePropertyValueList} from "../properties/multiple-property-values";
import { normalizeRichText, normalizeRichValues } from "./rich-text";
import type { Node, Property } from "./model";
import { isValidNodeMediaReference } from "./example-media";
import { normalizeQuiz, normalizeQuizPassMinimum } from "./quiz";
import { validateTreeTextTranslations } from "./translated-tree-text";
import { isTaskStatus } from "./tasks";
import { isExtraTaskStageId } from "./task-stages";
import { normalizeNodeRelationFields } from "./node-relations";
import { validNodeLevelId } from "./node-levels";
import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";

/** A relocation only changes this structural edge; use the identical rule
 * during hover and full validation. */
export function validateNodeParent(node: Node, parent: Node | undefined) {
  if (!node.parentId) return;
  if (!parent) throw Error(messages.parentNotFound);
  if (parent.shortcutTo) throw Error(messages.nodeShortcutNoChildren);
  if (node.kind === "category" && parent.kind === "item")
    throw Error(messages.aCategoryCannotBePlacedUnderAn);
}

/** Validate external node records before a tree is persisted. */
export function validateNodes(input: unknown): Node[] {
  if (!Array.isArray(input)) throw Error(messages.invalidTreeData);
  const ids = new Set<string>();
  const prop = (p: any, depth = 0): Property => {
    if (
      depth > 12 ||
      !p ||
      typeof p.name !== "string" ||
      p.name.length > 200 ||
      typeof p.value !== "string" ||
      p.value.length > 10000 ||
      !Array.isArray(p.children) ||
      p.children.length > 100
    )
      throw Error(messages.invalidProperty);
    const richText = normalizeRichValues(p.richText, Array.isArray(p.values) ? p.values : [p.value]);
    return {
      id: String(p.id).slice(0, 100),
      name: p.name,
      value: p.value,
      ...(richText ? { richText } : {}),
      ...(p.values !== undefined ? {values:validatePropertyValueList(p.values,p.value)} : {}),
      ...(typeof p.manualValue === "string" && p.manualValue.length <= 10000
        ? { manualValue: p.manualValue }
        : {}),
      ...(p.translations ? { translations: validateTranslations(p.translations) } : {}),
      children: p.children.map((c: any) => prop(c, depth + 1)),
    };
  };
  const nodes: Node[] = input.map((v: any, i) => {
    if (
      !v ||
      typeof v.id !== "string" ||
      !v.id ||
      v.id.length > 100 ||
      ids.has(v.id) ||
      !["category", "item"].includes(v.kind) ||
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
    if (
      v.shortcutTo != null &&
      (typeof v.shortcutTo !== "string" ||
        !v.shortcutTo ||
        v.shortcutTo.length > 100 ||
        v.shortcutTo === v.id)
    )
      throw Error(messages.invalidNodeShortcut);
    const image = String(v.image || "");
    if (image && !isValidNodeMediaReference(image)) throw Error(messages.uploadImageFromApp);
    const descriptionRichText = normalizeRichText(v.descriptionRichText, v.description);
    return {
      id: v.id,
      parentId: v.parentId === null ? null : String(v.parentId),
      kind: v.kind,
      ...normalizeNodeRelationFields(v),
      ...(v.levelId == null ? {} : { levelId: validNodeLevelId(v.levelId) }),
      ...(typeof v.shortcutTo === "string" ? { shortcutTo: v.shortcutTo } : {}),
      name: v.name.trim(),
      ...(Number.isSafeInteger(v.temporaryLevel) && v.temporaryLevel > 0
        ? { temporaryLevel: v.temporaryLevel as number } : {}),
      description: v.description,
      ...(descriptionRichText ? { descriptionRichText } : {}),
      color: /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : dataColors.node,
      image,
      props: v.props.map((p: any) => prop(p)),
      order: Number.isFinite(v.order) ? v.order : i,
      ...(v.preserveSiblingOrder === true ? { preserveSiblingOrder: true as const } : {}),
      ...(typeof v.metaSource === "string" && v.metaSource.length <= 100
        ? { metaSource: v.metaSource }
        : {}),
      ...(typeof v.metaVisibility === "string" ? { metaVisibility: v.metaVisibility } : {}),
      ...(typeof v.metaType === "string" ? { metaType: v.metaType } : {}),
      ...(typeof v.metaArchived === "boolean" ? { metaArchived: v.metaArchived } : {}),
      ...(typeof v.metaPending === "boolean" ? { metaPending: v.metaPending } : {}),
      ...(isTaskStatus(v.status) ? { status: v.status } : {}),
      ...(v.kind === "item" && v.status === "inProgress" && isExtraTaskStageId(v.taskStageId)
        ? { taskStageId: v.taskStageId }
        : {}),
      done: isTaskStatus(v.status) ? v.status === "done" : !!v.done,
      ...(v.kind === "item" && v.quiz != null ? { quiz: normalizeQuiz(v.quiz) } : {}),
      ...(v.kind === "category" && v.quizPassMinimum != null
        ? { quizPassMinimum: normalizeQuizPassMinimum(v.quizPassMinimum) }
        : {}),
      ...(v.dataTranslations != null
        ? { dataTranslations: validateTreeTextTranslations(v.dataTranslations) }
        : {}),
    };
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const done = new Set<string>();
  for (const n of nodes) {
    validateNodeParent(n, n.parentId ? byId.get(n.parentId) : undefined);
  }
  for (const start of nodes) {
    if (done.has(start.id)) continue;
    const path: string[] = [],
      seen = new Set<string>();
    let current: Node | undefined = start;
    while (current && !done.has(current.id)) {
      if (seen.has(current.id)) throw Error(messages.aTreeCannotContainACycle);
      seen.add(current.id);
      path.push(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    for (const id of path) done.add(id);
  }
  return nodes.map((n) =>
    n.shortcutTo
      ? {
          ...n,
          description: "",
          descriptionRichText: undefined,
          image: "",
          props: [],
          status: undefined,
          done: false,
          taskStageId: undefined,
          quiz: undefined,
          quizPassMinimum: undefined,
        }
      : n,
  );
}

export function validateTranslations(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length > 20)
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
