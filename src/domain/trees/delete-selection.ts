import { nodeIndex, type Node } from "./model";

export function planSelectedDeletion(nodes: Node[], selected: ReadonlySet<string>) {
  const { byId, byParent } = nodeIndex(nodes);
  const stack = [...selected].filter((id) => byId.has(id));
  const selectedCount = stack.length;
  const removed = new Set<string>();
  while (stack.length) {
    const id = stack.pop()!;
    if (removed.has(id)) continue;
    removed.add(id);
    for (const child of byParent.get(id) ?? []) stack.push(child.id);
  }

  return {
    removed,
    selectedCount,
    // Returning up the same branch is less disruptive than jumping to the root.
    survivingScope(scope: string | null) {
      while (scope && removed.has(scope)) scope = byId.get(scope)?.parentId ?? null;
      return scope;
    },
  };
}
