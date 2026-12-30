import { messages } from "../../shared/i18n/translations";
import type { Node } from "../trees/model";
import { nodeAuditDateFilterValue } from "../trees/node-audit-columns";

export const librarySummaryLabels = {
  metaTreeId: messages.libraryTreeIdentifier,
  metaOwnerName: messages.libraryTreeOwner,
  metaUpdated: messages.libraryTreeUpdated,
  metaVersion: messages.libraryTreeVersion,
  metaCategoryCount: messages.libraryTreeCategoryCount,
  metaItemCount: messages.libraryTreeItemCount,
  metaShortcutCount: messages.libraryTreeShortcutCount,
  metaPropertyCount: messages.libraryTreePropertyCount,
  metaLevelCount: messages.libraryTreeLevelCount,
  metaRelationCount: messages.libraryTreeRelationCount,
  metaAttachmentCount: messages.libraryTreeAttachmentCount,
  metaTaskStageCount: messages.libraryTreeTaskStageCount,
} as const;
export type LibrarySummaryKey = keyof typeof librarySummaryLabels;
export type LibraryTreeMetadata = Partial<Record<LibrarySummaryKey, string | number>>;
export const librarySummaryKeys = Object.keys(librarySummaryLabels) as LibrarySummaryKey[];
export const isLibrarySummaryKey = (key: string): key is LibrarySummaryKey => Object.hasOwn(librarySummaryLabels,key);
export const librarySummaryType = (key: LibrarySummaryKey) =>
  key === "metaUpdated" ? "date" : key === "metaTreeId" || key === "metaOwnerName" ? "text" : "number";
export function librarySummaryValue(node: Node, key: LibrarySummaryKey, dates?: Intl.DateTimeFormat): string {
  const value = node.metaSummary?.[key];
  if (value === undefined) return "";
  if (key === "metaUpdated") {
    if (typeof value !== "number" || !Number.isFinite(value) || !Number.isFinite(new Date(value).getTime())) return "";
    return dates ? dates.format(value) : nodeAuditDateFilterValue({updatedAt:value},"nodeUpdatedAt");
  }
  return String(value);
}
export const libraryDefaultColumns = ["name","kind","metaType","metaNodeCount","metaVisibility","metaUpdated"];
export const libraryDefaultHiddenColumns = (keys: readonly string[], existing: boolean) =>
  keys.filter(key => !libraryDefaultColumns.includes(key) && (!existing || isLibrarySummaryKey(key) || key === "description" || key === "image" || key.startsWith("p:")));
