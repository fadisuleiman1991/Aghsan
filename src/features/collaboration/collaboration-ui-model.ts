import type { Node, Tree } from "../../domain/trees/model";
import { messages } from "../../shared/i18n/translations";

export const treeRoles = ["read", "propose", "edit"] as const;
export type TreeRole = (typeof treeRoles)[number];
export type ProposalContent = Pick<
  Tree,
  "nodes" | "propertyDefinitions" | "taskStages" | "nodeLevels" | "relationTypes"
>;
export type TreeGrant = { userId: string; name: string; role: TreeRole };
export type ProposalSummary = {
  id: string;
  authorName: string;
  baseVersion: number;
  createdAt: number;
  nodeCount: number;
};
export type TreeAccessDetails = {
  access: "owner" | TreeRole | null;
  grants: TreeGrant[];
  emailGrants: Array<{ email: string; role: TreeRole }>;
  proposals: ProposalSummary[];
};
export type MyAccessDetails = {
  incoming: Array<{ treeId: string; treeName: string; ownerName: string; role: TreeRole }>;
  outgoing: Array<TreeGrant & { treeId: string; treeName: string }>;
};
export const treeAccessMessage = {
  read: messages.collaborationRead,
  propose: messages.collaborationPropose,
  edit: messages.collaborationEdit,
} satisfies Record<TreeRole, string>;

export function collaboratorRole(tree: Tree | null): TreeRole | null {
  const role = (tree as (Tree & { collaborationAccess?: string }) | null)?.collaborationAccess;
  return role === "read" || role === "propose" || role === "edit" ? role : null;
}

function stableValue(value: unknown): string {
  return (
    JSON.stringify(value, (key, entry: unknown) =>
      entry && typeof entry === "object" && !Array.isArray(entry)
        ? Object.fromEntries(Object.entries(entry).sort(([a], [b]) => a.localeCompare(b)))
        : entry,
    ) ?? ""
  );
}

export function proposalDifference(current: ProposalContent, proposed: ProposalContent) {
  const currentNodes = new Map(current.nodes.map((node) => [node.id, node]));
  const proposedNodes = new Map(proposed.nodes.map((node) => [node.id, node]));
  const nodeChanges: Array<{ id: string; before?: Node; after?: Node }> = [];
  for (const [id, after] of proposedNodes) {
    const before = currentNodes.get(id);
    if (!before || stableValue(before) !== stableValue(after))
      nodeChanges.push({ id, before, after });
  }
  for (const [id, before] of currentNodes)
    if (!proposedNodes.has(id)) nodeChanges.push({ id, before });
  const structure = (data: ProposalContent) => ({
    propertyDefinitions: data.propertyDefinitions ?? [],
    taskStages: data.taskStages ?? null,
    nodeLevels: data.nodeLevels ?? [],
    relationTypes: data.relationTypes ?? [],
  });
  const before = structure(current),
    after = structure(proposed);
  return {
    nodeChanges,
    structure: stableValue(before) === stableValue(after) ? null : { before, after },
  };
}
