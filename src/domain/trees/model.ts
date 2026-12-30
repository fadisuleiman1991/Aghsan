import { libraryName, type LibraryNameItem } from "../library/localized-library-name";
import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import type { RichText } from "./rich-text";
import type { PropertyDefinition } from "../properties/tree-properties";
import type { ExamPlan } from "./quiz-exam-plan";
import type { Quiz } from "./quiz";
import type { TreeTextTranslation } from "./translated-tree-text";
import type { TaskStatus } from "./tasks";
import type { TaskStages } from "./task-stages";
import type { RelationType } from "./node-relations";
import type { NodeLevel } from "./node-levels";
export type Property = {
  id: string;
  name: string;
  value: string;
  /** Optional ordered values for a multi-valued custom property; value mirrors the first. */
  values?: string[];
  richText?: RichText[];
  manualValue?: string;
  translations?: Record<string, string>;
  children: Property[];
};
export type Node = {
  id: string;
  parentId: string | null;
  kind: "category" | "item";
  levelId?: string;
  /** Ordinal of a helper explicitly saved without converting it to a regular node. */
  temporaryLevel?: number;
  /** Keep actual outline order for a sibling group after an explicitly confirmed deletion. */
  preserveSiblingOrder?: true;
  relationTypeId?: string;
  allowedChildRelationTypeIds?: string[];
  allowedParentRelationTypeIds?: string[];
  shortcutTo?: string;
  name: string;
  color: string;
  image: string;
  description: string;
  descriptionRichText?: RichText;
  props: Property[];
  order: number;
  metaSource?: string;
  metaVisibility?: string;
  metaType?: string;
  metaPending?: boolean;
  metaArchived?: boolean;
  /** Derived, read-only total of the real tree; folders aggregate descendants. */
  metaNodeCount?: number;
  /** Derived read-only tree metadata, never a writable library field. */
  metaSummary?: import("../meta/library-tree-metadata").LibraryTreeMetadata;
  metaPermissionGiven?: { name: string; role: "read" | "propose" | "edit" }[];
  metaPermissionReceived?: { name: string; role: "read" | "propose" | "edit" }[];
  done?: boolean;
  status?: TaskStatus;
  taskStageId?: string;
  quiz?: Quiz;
  quizPassMinimum?: number;
  dataTranslations?: TreeTextTranslation[];
};
export function renameTreeNode(node: Node, name: string): Node {
  if (name === node.name) return node;
  const { temporaryLevel: _cleared, ...content } = node;
  return { ...content, name };
}

export type Tree = {
  sharedDefaultView?: import("../../shared/preferences/shared-default-view").SavedView;
  /** Local projection baseline; never sent as a tree record to the server. */
  propertyViewBaseline?: Record<string,Record<string,string>>;
  draftNodeAudit?: import("./node-audit").NodeAuditIndex;
  nodeAudit?: import("./node-audit").NodeAuditIndex;
  imageAttachments?: Record<string, true>;
  localizedName?: import("../library/localized-library-name").LocalizedLibraryName;
  color?: string | null;
  id: string;
  owner: string;
  folder: string | null;
  name: string;
  type: string;
  visibility: string;
  pending: number;
  nodes: Node[];
  version: number;
  updated: number;
  propertyDefinitions?: PropertyDefinition[];
  taskStages?: TaskStages;
  examPlan?: ExamPlan;
  nodeLevels?: NodeLevel[];
  relationTypes?: RelationType[];
  metaSnapshot?: string;
};
export const baseTypes = [
  {
    id: "content",
    name: messages.content,
    icon: "▤",
    color: dataColors.node,
    semantics: "content",
  },
  { id: "tasks", name: messages.tasks, icon: "✓", color: dataColors.tasks, semantics: "tasks" },
  {
    id: "quiz",
    name: messages.quizType,
    icon: "?",
    color: dataColors.properties,
    semantics: "quiz",
  },
  {
    id: "knowledge",
    name: messages.knowledge,
    icon: "✦",
    color: dataColors.knowledge,
    semantics: "knowledge",
  },
  // Keep the legacy type available so existing property trees retain their identity.
  {
    id: "properties",
    name: messages.properties,
    icon: "◇",
    color: dataColors.properties,
    semantics: "properties",
  },
  { id: "stem", name: messages.stemTreeType, icon: "⌘", color: dataColors.node, semantics: "content" },
];
export function displayTreeTypeName(
  type: LibraryNameItem & { id: string },
  language: string,
  translate: (text: string) => string,
) {
  return baseTypes.some((base) => base.id === type.id)
    ? translate(type.name)
    : libraryName(type, language);
}
/** Preserve the legacy type in storage and display, but do not offer it as a new choice. */
export function selectableTreeTypes<T extends { id: string }>(
  types: readonly T[],
  currentType?: string,
): T[] {
  return types.filter((type) => type.id !== "properties" || type.id === currentType);
}
export function treeColor(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value))
    throw Error(messages.invalidTreeColor);
  return value.toLowerCase();
}

export {
  children,
  descendants,
  flatten,
  nodeIndex,
  nodePath,
  visibleOutline,
} from "./tree-traversal";
export { validateNodes, validateTranslations } from "./tree-validation";
