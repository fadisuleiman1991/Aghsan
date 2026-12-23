import { messages } from "../../shared/i18n/translations";
import type { AuditActor, NodeAudit } from "./node-audit";

export const nodeAuditLabels = {
  nodeCreatedAt: messages.nodeCreatedAt,
  nodeUpdatedAt: messages.nodeUpdatedAt,
  nodeCreatedBy: messages.nodeCreatedBy,
  nodeUpdatedBy: messages.nodeUpdatedBy,
};
export type NodeAuditColumn = keyof typeof nodeAuditLabels;
export const nodeAuditColumns = Object.keys(nodeAuditLabels) as NodeAuditColumn[];
export function isNodeAuditColumn(key: string): key is NodeAuditColumn {
  return Object.hasOwn(nodeAuditLabels, key);
}
export function nodeAuditColumnValue(
  audit: NodeAudit | undefined,
  column: NodeAuditColumn,
  language: string,
  dates: Intl.DateTimeFormat,
) {
  if (column === "nodeCreatedAt" || column === "nodeUpdatedAt") {
    const at = column === "nodeCreatedAt" ? audit?.createdAt : audit?.updatedAt;
    return at === undefined ? "" : dates.format(at);
  }
  const actor = column === "nodeCreatedBy" ? audit?.createdBy : audit?.updatedBy;
  return auditActorName(actor, language);
}

export function auditActorName(actor: AuditActor | undefined, language: string) {
  return (
    (language.split("-")[0] === "ar" ? actor?.arabicName : undefined) ?? actor?.primaryName ?? ""
  );
}
