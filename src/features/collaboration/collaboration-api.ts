import { api } from "../../infrastructure/browser/workspace-api";
import type {
  MyAccessDetails,
  ProposalContent,
  TreeAccessDetails,
  TreeRole,
} from "./collaboration-ui-model";
const path = (language?: string, query: Record<string, string> = {}) =>
  "/api/tree-collaboration?" +
  new URLSearchParams({ ...(language ? { lang: language } : {}), ...query });

export function readMyPermissions(language?: string): Promise<MyAccessDetails> {
  return api(path(language));
}
export function readTreePermissions(treeId: string, language?: string): Promise<TreeAccessDetails> {
  return api(path(language, { treeId }));
}
export function readEditProposal(
  treeId: string,
  proposalId: string,
  language?: string,
): Promise<TreeAccessDetails & { proposal: ProposalContent }> {
  return api(path(language, { treeId, proposalId }));
}
export function updateTreePermission(
  treeId: string,
  userId: string,
  role: TreeRole | null,
  language?: string,
) {
  return api(path(language), { treeId, userId, role }, "PUT");
}
export function updateTreeEmailPermission(
  treeId: string,
  email: string,
  role: TreeRole | null,
  language?: string,
) {
  return api(path(language), { treeId, email, role }, "PUT");
}
export function resolveEditProposal(
  treeId: string,
  proposalId: string,
  decision: "approve" | "reject",
  language?: string,
) {
  return api(path(language), { treeId, proposalId, decision });
}
