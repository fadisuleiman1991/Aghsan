import { isLibrarySummaryKey, librarySummaryType } from "../../domain/meta/library-tree-metadata";
import { messages } from "../../shared/i18n/translations";
import { isQuizColumn } from "../../domain/trees/quiz-columns";
import { taskAssigneeColumn } from "../../domain/trees/tasks";

export const tableColumnGroups = ["general", "metadata", "treeType", "custom"] as const;
export type TableColumnGroup = (typeof tableColumnGroups)[number];
const generalColumnKeys = new Set(["name", "kind", "description", "image", "color", "nodeChildren", "depth", "nodePosition"]);
const treeTypeColumnKeys = new Set([
  "status",
  taskAssigneeColumn,
  "metaNodeCount",
  "metaVisibility",
  "metaType",
  "metaArchived",
  "metaPermissionGiven",
  "metaPermissionReceived",
]);

export function tableColumnGroup(key: string, appManaged = false): TableColumnGroup {
  if (generalColumnKeys.has(key)) return "general";
  if (isLibrarySummaryKey(key) && librarySummaryType(key) === "number" && key !== "metaVersion") return "treeType";
  if (key.startsWith("ops:") || treeTypeColumnKeys.has(key) || isQuizColumn(key)) return "treeType";
  if (key.startsWith("card-expr:")) return "custom";
  if (key.startsWith("p:")) return appManaged ? "treeType" : "custom";
  return "metadata";
}

export const columnGroupNames = {
  general: messages.tableColumnsGeneral,
  metadata: messages.tableColumnsMetadata,
  treeType: messages.tableColumnsTreeType,
  custom: messages.tableColumnsCustom,
};
