import { messages } from "../../shared/i18n/translations";
import { nodeIndex, validateNodes, type Node } from "./model";
import { validateNodeRelations, type RelationType } from "./node-relations";
import { maxTreeTranslationEntries } from "./translated-tree-text";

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

/** Delete a row, not its branch. Preserve identities and the local sibling order. */
export function deleteNodePromotingChildren(
  nodes: Node[],
  id: string,
  relationTypes?: readonly RelationType[],
) {
  const remaining = projectNodeRemoval(nodes, id);
  validateNodes(remaining);
  validateNodeRelations(remaining, relationTypes);
  return remaining;
}

/** Pure preview operation; callers must validate before saving real nodes. */
export function projectNodeRemoval(nodes: Node[], id: string): Node[] {
  const { byId, byParent } = nodeIndex(nodes);
  const removed = byId.get(id);
  if (!removed) throw Error(messages.nodeNotFound);
  const promoted = byParent.get(id) ?? [];
  const order = new Map(
    (byParent.get(removed.parentId) ?? [])
      .flatMap((node) => (node.id === id ? promoted : [node]))
      .map((node, index) => [node.id, index]),
  );
  return nodes.filter((node) => node.id !== id).map((node) => {
    let next = node;
    if (node.parentId === id) {
      next = {
        ...node,
        parentId: removed.parentId,
        // A root node has no incoming edge; keep the kind for other promoted edges.
        relationTypeId: removed.parentId ? node.relationTypeId : undefined,
      };
    }
    const position = order.get(node.id);
    if (position !== undefined && position !== next.order) next = { ...next, order: position };
    if (next.shortcutTo !== id) return next;
    // Keep an alias's identity, name, placement and relation rules, but give it
    // the content that was previously rendered through the original.
    const { shortcutTo: _reference, ...standalone } = next;
    if (removed.shortcutTo) return standalone;
    const translations = new Map(standalone.dataTranslations?.map((row) => [row.source, row]));
    for (const row of removed.dataTranslations ?? []) {
      if (translations.size === maxTreeTranslationEntries) break;
      if (!translations.has(row.source)) translations.set(row.source, row);
    }
    return {
      ...standalone,
      description: removed.description,
      ...(removed.descriptionRichText?{descriptionRichText:structuredClone(removed.descriptionRichText)}:{}),
      image: removed.image,
      props: structuredClone(removed.props),
      done: removed.done,
      status: removed.status,
      taskStageId: removed.taskStageId,
      quiz: structuredClone(removed.quiz),
      quizPassMinimum: removed.quizPassMinimum,
      dataTranslations: translations.size ? structuredClone([...translations.values()]) : undefined,
    };
  });
}
