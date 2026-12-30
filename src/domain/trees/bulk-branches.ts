import {canonicalListName} from "./unique-list-name";
import { messages } from "../../shared/i18n/translations";
import { children, descendants, flatten, nodeIndex, validateNodes, type Node } from "./model";

/** Select each structural branch once, in tree order, regardless of checkbox order. */
export function selectedBranchRoots(nodes: Node[], selected: ReadonlySet<string>) {
  if (!selected.size) return [];
  const underSelection = new Set<string>();
  const result: Node[] = [];
  for (const { node } of flatten(nodes)) {
    if (node.parentId && underSelection.has(node.parentId)) {
      underSelection.add(node.id);
    } else if (selected.has(node.id)) {
      underSelection.add(node.id);
      result.push(node);
    }
  }
  return result;
}

/** A projected shortcut row represents just its own ID, not its stored branch. */
export function toggleNodeSelection(
  nodes: Node[],
  previous: ReadonlySet<string>,
  id: string,
  includeBranch: boolean,
  eligible?: ReadonlySet<string>,
) {
  const next=new Set([...previous].filter(key=>!eligible||eligible.has(key)));
  if(eligible&&!eligible.has(id))return next;
  const branch = new Set([...(includeBranch ? descendants(nodes, id) : new Set([id]))].filter(key=>!eligible||eligible.has(key)));
  const all = [...branch].every((key) => previous.has(key));
  if (!previous.has(id)) branch.forEach((key) => next.add(key));
  else if (branch.size > 1 && all) {
    branch.forEach((key) => next.delete(key));
    next.add(id);
  } else branch.forEach((key) => next.delete(key));
  return next;
}

/** Only a checked origin acts on the checked set; focus alone never expands an action. */
export function nodeActionTargets(nodes: Node[], selected: ReadonlySet<string>, origin: string) {
  return new Set(
    nodes
      .filter((node) => (selected.has(origin) ? selected.has(node.id) : node.id === origin))
      .map((node) => node.id),
  );
}

/** Resolve a dragged selection only once, then reuse the same relocation plan
 * for hover previews and the eventual drop. No full node array is copied until
 * a caller actually materializes a candidate. */
export function createSelectedBranchDropPlanner(nodes: Node[], selected: ReadonlySet<string>) {
  const roots = selectedBranchRoots(nodes, selected);
  const moved = new Set(roots.map((node) => node.id));
  const carried = new Set<string>();
  for (const root of roots) for (const id of descendants(nodes, root.id)) carried.add(id);
  return {
    roots,
    plan(target: Node | null, zone: "before" | "inside" | "after") {
      if (target && carried.has(target.id)) throw Error(messages.aNodeCannotBeMovedIntoItself);
      const parent = zone === "inside" ? (target?.id ?? null) : (target?.parentId ?? null);
      const siblings = children(nodes, parent).filter((node) => !moved.has(node.id));
      const before = !target || zone === "inside"
        ? undefined
        : zone === "before"
          ? target.id
          : siblings[siblings.findIndex((node) => node.id === target.id) + 1]?.id;
      return planSelectedRelocation(nodes, roots, moved, carried, parent, before);
    },
  };
}

export function dropSelectedBranches(
  nodes: Node[],
  selected: ReadonlySet<string>,
  target: Node | null,
  zone: "before" | "inside" | "after",
) {
  return createSelectedBranchDropPlanner(nodes, selected).plan(target, zone).apply();
}

export function selectedBranchNodes(nodes: Node[], roots: readonly Node[]) {
  const ids = new Set<string>();
  for (const node of roots) for (const id of descendants(nodes, node.id)) ids.add(id);
  return nodes.filter((node) => ids.has(node.id));
}

function resetSiblingOrders(nodes: Node[], groups: Map<string | null, Node[]>) {
  const orders = new Map<string, number>();
  for (const siblings of groups.values())
    siblings.forEach((node, index) => orders.set(node.id, index));
  return nodes.map((node) =>
    orders.has(node.id) ? { ...node, order: orders.get(node.id)! } : node,
  );
}

function planSelectedRelocation(
  nodes: Node[],
  roots: Node[],
  moved: ReadonlySet<string>,
  carried: ReadonlySet<string>,
  parent: string | null,
  before?: string,
) {
  const index = nodeIndex(nodes);
  const noChange = { parent, siblings: children(nodes, parent), changed: false, apply: (_validate?: (nodes: Node[]) => Node[]) => nodes };
  if (!roots.length) return noChange;
  if (parent && !index.byId.has(parent)) throw Error(messages.parentNotFound);
  if (parent && carried.has(parent)) throw Error(messages.aNodeCannotBeMovedIntoItself);
  const current = children(nodes, parent);
  const dest = current.filter((node) => !moved.has(node.id));
  const position =
    before === undefined ? dest.length : dest.findIndex((node) => node.id === before);
  if (position < 0) throw Error(messages.invalidDropPosition);
  const manual = current.some((node) => node.preserveSiblingOrder);
  const proposed = [...dest.slice(0, position), ...roots, ...dest.slice(position)];
  if (!manual) proposed.sort((a, b) => Number(a.kind === "item") - Number(b.kind === "item"));
  if (roots.every((node) => node.parentId === parent) &&
    current.every((node, i) => node.id === proposed[i].id)) return noChange;
  return {
    parent,
    siblings: proposed,
    changed: true,
    // Source sibling groups and full validation are only necessary on commit.
    apply(validate: (nodes: Node[]) => Node[] = validateNodes) {
      const groups = new Map<string | null, Node[]>();
      for (const id of new Set(roots.map((node) => node.parentId).concat(parent))) {
        groups.set(id, id === parent ? proposed : children(nodes, id).filter((node) => !moved.has(node.id)));
      }
      return validate(
        resetSiblingOrders(
          nodes.map((node) => (moved.has(node.id)
            ? { ...node, parentId: parent, preserveSiblingOrder: manual ? true : undefined }
            : node)),
          groups,
        ),
      );
    },
  };
}

export function relocateSelectedBranches(
  nodes: Node[],
  selected: ReadonlySet<string>,
  parent: string | null,
  before?: string,
  validate: (nodes: Node[]) => Node[] = validateNodes,
) {
  const roots = selectedBranchRoots(nodes, selected);
  const moved = new Set(roots.map((node) => node.id));
  const carried = new Set<string>();
  for (const root of roots) for (const id of descendants(nodes, root.id)) carried.add(id);
  return planSelectedRelocation(nodes, roots, moved, carried, parent, before).apply(validate);
}

export function moveSelectedBlock(
  nodes: Node[],
  selected: ReadonlySet<string>,
  mode: "earlier" | "later" | "indent" | "outdent",
) {
  const roots = selectedBranchRoots(nodes, selected);
  if (!roots.length) return nodes;
  const parent = roots[0].parentId;
  if (roots.some((node) => node.parentId !== parent)) throw Error(messages.bulkDifferentParents);
  const rootIds = new Set(roots.map((node) => node.id));
  const siblings = children(nodes, parent);
  const first = siblings.findIndex((node) => rootIds.has(node.id));
  if (mode === "indent") {
    const previous = siblings[first - 1];
    if (!previous) throw Error(messages.thereIsNoPrecedingSiblingToIndent);
    return relocateSelectedBranches(nodes, rootIds, previous.id);
  }
  if (mode === "outdent") {
    const ancestor = parent ? nodeIndex(nodes).byId.get(parent) : undefined;
    if (!ancestor) throw Error(messages.theNodeIsAlreadyAtTheTop);
    const outer = children(nodes, ancestor.parentId);
    return relocateSelectedBranches(
      nodes,
      rootIds,
      ancestor.parentId,
      outer[outer.findIndex((node) => node.id === ancestor.id) + 1]?.id,
    );
  }
  if (roots.some((node) => node.kind !== roots[0].kind)) throw Error(messages.bulkMixedKinds);
  const typed = siblings.filter((node) => node.kind === roots[0].kind);
  const a = typed.findIndex((node) => rootIds.has(node.id));
  const b = typed.findLastIndex((node) => rootIds.has(node.id));
  const neighbor = mode === "earlier" ? typed[a - 1] : typed[b + 1];
  if (!neighbor) throw Error(messages.bulkNoReorderTarget);
  const remaining = siblings.filter((node) => !rootIds.has(node.id));
  const neighborIndex = remaining.findIndex((node) => node.id === neighbor.id);
  return relocateSelectedBranches(
    nodes,
    rootIds,
    parent,
    mode === "earlier" ? neighbor.id : remaining[neighborIndex + 1]?.id,
  );
}

export function addToSelectedNodes(
  nodes: Node[],
  selection: ReadonlySet<string>,
  draft: Pick<Node, "name" | "description" | "kind" | "color" | "levelId"> &
    Partial<Pick<Node, "props">>,
  where: "child" | "sibling",
  makeId = () => crypto.randomUUID(),
) {
  const selected = flatten(nodes)
    .map((row) => row.node)
    .filter((node) => selection.has(node.id));
  const added = new Map(
    selected.map((node) => [
      node.id,
      {
        ...draft,
        id: makeId(),
        parentId: where === "child" ? node.id : node.parentId,
        props: structuredClone(draft.props ?? []),
        image: "",
        order: 0,
      } satisfies Node,
    ]),
  );
  const groups = new Map<string | null, Node[]>();
  for (const parent of new Set([...added.values()].map((node) => node.parentId))) {
    const siblings = children(nodes, parent);
    groups.set(
      parent,
      where === "child"
        ? [...siblings, ...(parent && added.has(parent) ? [added.get(parent)!] : [])]
        : siblings.flatMap((node) => (added.has(node.id) ? [node, added.get(node.id)!] : [node])),
    );
  }
  return {
    nodes: validateNodes(resetSiblingOrders([...nodes, ...added.values()], groups)),
    added: [...added.values()],
  };
}

/** Clone a normalized forest, assigning fresh IDs on every paste/duplicate. */
export function cloneSelectedBranches(
  source: Node[],
  roots: readonly Node[],
  destination: Node[],
  parentOf: (root: Node) => string | null,
  meta: boolean,
  afterOriginal = false,
  makeId = () => crypto.randomUUID(),
  sameTree = true,
) {
  const branches = selectedBranchNodes(source, roots);
  const idMap = new Map(branches.map((node) => [node.id, makeId()]));
  const rootIds = new Set(roots.map((node) => node.id));
  const rootByCopyId = new Map(roots.map((node) => [idMap.get(node.id)!, node.id]));
  const copies = branches.map((node) => ({
    ...structuredClone(node),
    id: idMap.get(node.id)!,
    ...(node.shortcutTo
      ? {
          shortcutTo:
            idMap.get(node.shortcutTo) ?? (sameTree ? node.shortcutTo : crypto.randomUUID()),
        }
      : {}),
    ...(meta ? { metaVisibility: "private", metaPending: false } : {}),
    parentId: rootIds.has(node.id) ? parentOf(node) : idMap.get(node.parentId!)!,
  }));
  if(!meta){
    const used=new Map<string|null,Set<string>>();
    const names=(parent:string|null)=>{
      let group=used.get(parent);
      if(!group){group=new Set();used.set(parent,group);}
      return group;
    };
    for(const n of destination)if(!n.shortcutTo)names(n.parentId).add(canonicalListName(n.name));
    for(const n of copies)if(!n.shortcutTo){
      const group=names(n.parentId);
      const original=n.name.trim();
      let next=original;
      for(let index=2;group.has(canonicalListName(next));index++){
        const suffix=" ("+index+")";
        next=original.slice(0,200-suffix.length)+suffix;
      }
      if(next!==n.name){n.name=next;n.temporaryLevel=undefined;}
      group.add(canonicalListName(next));
    }
  }
  const copiedRoots = new Map(
    copies
      .filter((node) => rootByCopyId.has(node.id))
      .map((node) => [rootByCopyId.get(node.id)!, node]),
  );
  const groups = new Map<string | null, Node[]>();
  for (const parent of new Set(roots.map(parentOf))) {
    const siblings = children(destination, parent);
    groups.set(
      parent,
      afterOriginal
        ? siblings.flatMap((node) =>
            copiedRoots.has(node.id) ? [node, copiedRoots.get(node.id)!] : [node],
          )
        : [
            ...siblings,
            ...roots
              .filter((root) => parentOf(root) === parent)
              .map((root) => copiedRoots.get(root.id)!),
          ],
    );
  }
  return {
    nodes: resetSiblingOrders([...destination, ...copies], groups),
    ids: roots.map((node) => idMap.get(node.id)!),
  };
}

export function selectedTargets(
  nodes: Node[],
  selected: ReadonlySet<string>,
  visible: ReadonlySet<string>,
) {
  const { byId } = nodeIndex(nodes);
  const all = new Set([...selected].filter((id) => byId.has(id)));
  const shown = new Set([...all].filter((id) => visible.has(id)));
  return { all, shown, hidden: all.size - shown.size };
}
