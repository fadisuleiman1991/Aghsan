import { children, flatten, nodeIndex, type Node, type Tree } from "../../domain/trees/model";
import { messages } from "../../shared/i18n/translations";
import { levelIdFor, nodeLevelRules } from "../../domain/trees/node-levels";
import { permitsParentRelation } from "../../domain/trees/node-relations";
import {
  hasEntryContent, isEntryGap, materializeEntry, removeEntryOutlineLine,
  rebaseEntryDraft, retainsEntryOrder, updateDraftNode, type EntryDraft,
} from "./direct-entry";

/** Number helpers in outline order, including folded rows; the label is not stored. */
export function entryGapNumbers(preview: Node[], draft: EntryDraft) {
  const ranks = new Map<string, number>();
  const used = new Set(preview.flatMap((node) => node.temporaryLevel ? [node.temporaryLevel] : []));
  let next = 1;
  for (const { node } of flatten(preview)) {
    if (!isEntryGap(draft, node.id)) continue;
    while (used.has(next)) next++;
    ranks.set(node.id, next++);
  }
  return ranks;
}

export function nameEntryGaps(tree: Tree, draft: EntryDraft, nameFor: (rank: number) => string, keepTemporary = false) {
  const preview = materializeEntry(tree.nodes, draft);
  const numbers = entryGapNumbers(preview, draft);
  let next = draft;
  for (const node of preview) {
    const rank = numbers.get(node.id);
    if (rank !== undefined && !node.name.trim()) {
      next = updateDraftNode(next, { ...node, name: nameFor(rank), temporaryLevel: keepTemporary ? rank : undefined });
    }
  }
  return next;
}

/** Text or values in an unnamed row are not an empty line and must never be dropped. */
export function unnamedDraftWithContent(draft: EntryDraft) {
  return [draft.node, ...(draft.gaps ?? []).map(({ node }) => node)]
    .find((node) => !node.name.trim() && hasEntryContent(node));
}

/**
 * Remove only temporary blank rows. Move affected children to the nearest
 * surviving ancestor that accepts their level and incoming relationship.
 */
export function collapseBlankEntryRows(tree: Tree, draft: EntryDraft | null, discard: readonly string[] = []): Node[] {
  const temporary = draft ? [draft.node, ...(draft.gaps ?? []).map(({ node }) => node)] : [];
  const blank = new Set([...discard, ...temporary.filter((node) => !hasEntryContent(node)).map(({ id }) => id)]);
  const preview = draft ? materializeEntry(tree.nodes, draft) : tree.nodes;
  if (!blank.size) return preview;

  const rules = nodeLevelRules(tree.nodeLevels);
  const projected = nodeIndex(preview).byId;
  const kept = new Map<string, Node>();
  const groups = new Map<string | null, Node[]>();
  const permits = (node: Node, parent: Node) =>
    !parent.shortcutTo && rules.permits(levelIdFor(parent), levelIdFor(node)) &&
    (!node.relationTypeId || permitsParentRelation(node, node.relationTypeId, parent));

  for (const { node } of flatten(preview)) {
    if (blank.has(node.id)) continue;
    let parentId = node.parentId;
    if (parentId && blank.has(parentId)) {
      while (parentId) {
        const parent: Node | undefined = kept.get(parentId) ?? projected.get(parentId);
        if (!parent || parent.id === node.id) {
          parentId = null;
          break;
        }
        if (!blank.has(parentId) && permits(node, parent)) break;
        parentId = parent.parentId;
      }
    }
    const next = parentId === node.parentId ? node : {
      ...node,
      parentId,
      relationTypeId: parentId ? node.relationTypeId : undefined,
    };
    kept.set(next.id, next);
    const siblings = groups.get(parentId) ?? [];
    siblings.push(next);
    groups.set(parentId, siblings);
  }

  // Reuse stable orders for untouched sibling groups and retain category-before-item ordering.
  const original = nodeIndex(tree.nodes).byId;
  for (const [parentId, group] of groups) {
    const ordered = group.some((node) => node.preserveSiblingOrder) ? group
      : [...group.filter((node) => node.kind === "category"), ...group.filter((node) => node.kind === "item")];
    const previous = children(tree.nodes, parentId);
    const unchanged = previous.length === ordered.length &&
      previous.every(({ id }, index) => id === ordered[index].id);
    ordered.forEach((node, index) => {
      const order = unchanged ? previous[index].order : index;
      const before = original.get(node.id);
      if (before && before.parentId === node.parentId && before.relationTypeId === node.relationTypeId &&
        before.order === order && before.kind === node.kind && before.levelId === node.levelId &&
        before.temporaryLevel === node.temporaryLevel && before.preserveSiblingOrder === node.preserveSiblingOrder &&
        node.name === before.name && node.description === before.description && node.props === before.props) {
        kept.set(node.id, before);
      } else if (node.order !== order) kept.set(node.id, { ...node, order });
    });
  }

  const result = preview.flatMap(({ id }) => {
    const node = kept.get(id);
    return node ? [node] : [];
  });
  return result.length === tree.nodes.length && result.every((node, index) => node === tree.nodes[index])
    ? tree.nodes : result;
}


/** Plan both snapshots before changing the editor or asking for confirmation. */
export function planEntryRemoval(
  tree: Tree,
  draft: EntryDraft | null,
  id: string,
  nameFor: (rank: number) => string,
  expanded?: ReadonlySet<string>,
  closed?: ReadonlySet<string>,
  allowMixed = false,
) {
  const saved = tree.nodes;
  const before = draft ? materializeEntry(saved, draft) : saved;
  const target = nodeIndex(before).byId.get(id);
  if (!target) throw Error(messages.nodeNotFound);
  const savedTarget = nodeIndex(saved).byId.get(id);
  const isDraft = !savedTarget;
  const visible = expanded && draft
    ? new Set([...expanded, draft.node.id, ...(draft.gaps ?? []).map(({ node }) => node.id)]
      .filter((rowId) => !closed?.has(rowId)))
    : expanded;
  let stored = savedTarget ? removeEntryOutlineLine(tree, id, undefined, allowMixed) : { nodes: saved, receivingId: undefined, reason: undefined };
  let edited = before === saved ? stored
    : removeEntryOutlineLine({ ...tree, nodes: before }, id, undefined, allowMixed);
  const reasons = [...new Set([stored.reason, edited.reason].filter((reason) => !!reason))];
  if (reasons.includes("missing")) throw Error(messages.nodeNotFound);
  let bridgeId: string | undefined;
  if (reasons.length) {
    bridgeId = crypto.randomUUID();
    const ranks = new Set(before.map(({ temporaryLevel }) => temporaryLevel));
    let rank = 1;
    while (ranks.has(rank)) rank++;
    const bridge = (row: Node): Node => ({
      id: bridgeId!, parentId: row.parentId, order: row.order,
      kind: row.kind, levelId: row.levelId, color: row.color, preserveSiblingOrder: row.preserveSiblingOrder,
      name: isDraft ? "" : nameFor(rank), temporaryLevel: isDraft ? undefined : rank,
      description: "", props: [], image: "",
    });
    stored = savedTarget ? removeEntryOutlineLine(tree, id, bridge(savedTarget)) : { nodes: saved, receivingId: undefined, reason: undefined };
    edited = before === saved ? stored : removeEntryOutlineLine({ ...tree, nodes: before }, id, bridge(target));
  }
  if (!stored.nodes || !edited.nodes) throw Error(messages.directEntryWouldMoveRows);
  const updated = stored.nodes;
  const preview = edited.nodes;
  const pending = draft && rebaseEntryDraft(updated, preview, draft, isDraft ? bridgeId : undefined);
  const savedIndex = nodeIndex(saved).byId;
  const unchanged = preview.length === saved.length && preview.every((row) => {
    const prior = savedIndex.get(row.id);
    return prior && Object.keys(row).every((key) => key === "order" ||
      row[key as keyof Node] === prior[key as keyof Node]);
  }) && retainsEntryOrder(saved, preview);
  const next = pending ? updated : unchanged ? saved : preview;
  return {
    isDraft,
    next,
    pending,
    insertedBridge: !!bridgeId,
    conflicts: reasons,
    openedReceiver: visible?.has(id) ? edited.receivingId : undefined,
    hasShortcuts: before.some((row) => row.shortcutTo === id),
    changed: next !== saved,
  };
}
