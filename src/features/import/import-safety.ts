import { messages as m } from "../../shared/i18n/translations";

export type ImportIssueSeverity = "repair" | "block" | "warning";
export type ImportIssue = {
  severity: ImportIssueSeverity;
  message: string;
  affected: string;
  original?: string;
  proposed?: string;
};

/** A report belongs to one source preview; no repair is executed on its destination. */
export function addImportIssue(
  issues: ImportIssue[], severity: ImportIssueSeverity, message: string,
  affected: string, original?: unknown, proposed?: unknown,
) {
  const stringify = (value: unknown) => typeof value === "string" ? value : JSON.stringify(value);
  issues.push({severity,message,affected,...(original===undefined?{}:{original:stringify(original)}),...(proposed===undefined?{}:{proposed:stringify(proposed)})});
}
export function importErrorIssue(error:unknown,affected:string):ImportIssue {
  return {severity:"block",message:error instanceof Error?error.message:m.couldNotCompleteTheOperation,affected};
}
export function requiresImportApproval(issues:readonly ImportIssue[]) {
  return issues.some(issue=>issue.severity==="repair"||issue.severity==="warning");
}
export function importApproved(issues:readonly ImportIssue[],approved:boolean) {
  return !issues.some(issue=>issue.severity==="block") && (!requiresImportApproval(issues)||approved);
}
export function mergeImportIssues(...lists:readonly ImportIssue[][]) {
  return [...new Map(lists.flat().map(issue=>[JSON.stringify(issue),issue])).values()];
}
