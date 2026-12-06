import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import type { PropertyDefinition } from "../properties/tree-properties";
import type { Quiz } from "./quiz";
import type { TreeTextTranslation } from "./translated-tree-text";
import type { TaskStatus } from "./tasks";
export type Property = {
  id: string;
  name: string;
  value: string;
  manualValue?: string;
  translations?: Record<string, string>;
  children: Property[];
};
export type Node = {
  id: string;
  parentId: string | null;
  kind: "category" | "item";
  name: string;
  color: string;
  image: string;
  description: string;
  props: Property[];
  order: number;
  metaSource?: string;
  metaVisibility?: string;
  metaType?: string;
  metaPending?: boolean;
  done?: boolean;
  status?: TaskStatus;
  quiz?: Quiz;
  quizPassMinimum?: number;
  dataTranslations?: TreeTextTranslation[];
};
export type Tree = {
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
  {
    id: "tasks",
    name: messages.tasks,
    icon: "✓",
    color: dataColors.tasks,
    semantics: "tasks",
  },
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
];
// Keep the existing public imports stable while ownership is split by responsibility.
export {
  children,
  descendants,
  flatten,
  nodeIndex,
  nodePath,
  visibleOutline,
} from "./hierarchy";
export { validateNodes, validateTranslations, treeColor } from "./validation";
