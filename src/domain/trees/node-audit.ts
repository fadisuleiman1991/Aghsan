import type { Node } from "./model";

export type AuditActor = { primaryName: string; arabicName?: string };
export type NodeAudit = {
  createdAt?: number;
  createdBy?: AuditActor;
  updatedAt?: number;
  updatedBy?: AuditActor;
};
export type NodeAuditIndex = Record<string, NodeAudit>;
export type StoredNode = Node & { _audit?: NodeAudit };

export function separateNodeAudit(nodes: StoredNode[]) {
  const entries: [string, NodeAudit][] = [];
  const content = nodes.map(({ _audit, ...node }) => {
    if (_audit) entries.push([node.id, _audit]);
    return node;
  });
  return { nodes: content, nodeAudit: Object.fromEntries(entries) as NodeAuditIndex };
}

// Compare the canonical validated content, never client-supplied audit metadata.
export function stampNodeAudit(
  nodes: Node[],
  previous: Node[],
  history: NodeAuditIndex,
  at: number,
  actor?: AuditActor,
): StoredNode[] {
  const oldById = new Map(previous.map((node) => [node.id, node]));
  return nodes.map((node) => {
    const old = oldById.get(node.id);
    const audit = old && Object.hasOwn(history, node.id) ? history[node.id] : undefined;
    if (!old) return { ...node, _audit: { createdAt: at, createdBy: actor } };
    if (JSON.stringify(old) === JSON.stringify(node))
      return audit ? { ...node, _audit: audit } : node;
    return { ...node, _audit: { ...audit, updatedAt: at, updatedBy: actor } };
  });
}

export function attachNodeAudit(nodes: Node[], history: NodeAuditIndex): StoredNode[] {
  return nodes.map((node) =>
    Object.hasOwn(history, node.id) ? { ...node, _audit: history[node.id] } : node,
  );
}

// Draft provenance is local UI feedback. The server independently stamps the
// validated commit, and client-provided audit data is never accepted as input.
export function draftAuditChanges(
  nodes: Node[],
  previous: Node[],
  persisted: NodeAuditIndex | undefined,
  drafts: NodeAuditIndex | undefined,
  at: number,
  actor?: AuditActor,
): NodeAuditIndex | undefined {
  const priorById = new Map(previous.map((node) => [node.id, node]));
  const pending = nodes.flatMap((node): [string, NodeAudit][] => {
    const { id } = node;
    const old = priorById.get(id);
    const saved = persisted && Object.hasOwn(persisted, id) ? persisted[id] : undefined;
    const preview = drafts && Object.hasOwn(drafts, id) ? drafts[id] : undefined;
    if (!old && !saved) return [[id, { createdAt: at, createdBy: actor }]];
    if (old && JSON.stringify(old) === JSON.stringify(node)) return preview ? [[id, preview]] : [];
    return [[id, { ...preview, updatedAt: at, updatedBy: actor }]];
  });
  return pending.length ? Object.fromEntries(pending) : undefined;
}

export function visibleNodeAudit(
  id: string,
  saved?: NodeAuditIndex,
  drafts?: NodeAuditIndex,
): NodeAudit | undefined {
  const record = saved && Object.hasOwn(saved, id) ? saved[id] : undefined;
  const draft = drafts && Object.hasOwn(drafts, id) ? drafts[id] : undefined;
  if (!draft) return record;
  return {
    ...record,
    ...draft,
    // A redo after a save cannot override the already-confirmed creation.
    ...(record?.createdAt !== undefined
      ? { createdAt: record.createdAt, createdBy: record.createdBy }
      : {}),
  };
}
