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
export function isNodeAuditDateColumn(key:string):key is "nodeCreatedAt"|"nodeUpdatedAt" {
  return key==="nodeCreatedAt"||key==="nodeUpdatedAt";
}
/** Convert immutable epoch milliseconds into the same local calendar minute
 * displayed by the audit column; date filters operate on that civil value. */
export function nodeAuditDateFilterValue(audit:NodeAudit|undefined,key:"nodeCreatedAt"|"nodeUpdatedAt") {
  const at=key==="nodeCreatedAt"?audit?.createdAt:audit?.updatedAt;
  if(at===undefined||!Number.isFinite(at))return "";
  const d=new Date(at);if(!Number.isFinite(d.getTime()))return "";
  const pad=(n:number)=>String(n).padStart(2,"0");
  return String(d.getFullYear()).padStart(4,"0")+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"T"+pad(d.getHours())+":"+pad(d.getMinutes());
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
