import {propertyValues,withPropertyValues} from "../../domain/properties/multiple-property-values";
import { propertyMeta, isPropertyTree, isProtectedPropertyRow, isCustomPropertyGroup, propertyCreationParent } from "../../domain/properties/property-tree";
import { canonicalPropertyType, supportsPropertyExpression } from "../../domain/properties/property-types";
import { propertyApplies } from "../../domain/properties/property-applicability";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import {
  children,
  flatten,
  nodeIndex,
  renameTreeNode,
  visibleOutline,
  type Node,
  type Property,
} from "../../domain/trees/model";
import { defaultNodeLevels, fitMovedNodeLevels, levelIdFor, nodeLevelRules } from "../../domain/trees/node-levels";
import type { Tree } from "../../domain/trees/model";
import { projectNodeRemoval } from "../../domain/trees/delete-selection";
import { permitsParentRelation } from "../../domain/trees/node-relations";

export type EntryField = {
  value: string;
  type: "text" | "select" | "selectText" | "number" | "multiline" | "date" | "file" | "link";
  options?: string[];
  multiple?: boolean;
  values?: string[];
  definition?:PropertyDefinition;
  writeValues?(values:string[]):Node;
  write(value: string): Node;
};

function propertyPath(definitions: PropertyDefinition[], id: string): PropertyDefinition[] {
  for (const definition of definitions) {
    if (definition.id === id) return [definition];
    const children = propertyPath(definition.children, id);
    if (children.length) return [definition, ...children];
  }
  return [];
}

function changeProperty(props: Property[], path: PropertyDefinition[], value: string|string[]): Property[] {
  const [definition, ...rest] = path;
  const previous = props.find(({ id }) => id === definition.id);
  const property: Property = previous ?? {
    id: definition.id,
    name: definition.name,
    value: "",
    children: [],
  };
  const next = rest.length
    ? { ...property, children: changeProperty(property.children, rest, value) }
    : Array.isArray(value)?withPropertyValues(property,value):definition.multiple?withPropertyValues(property,value?[value,...propertyValues(property).slice(1)]:propertyValues(property).slice(1)):{ ...property, value };
  return previous ? props.map((p) => (p === previous ? next : p)) : [...props, next];
}

export function entryField(
  node: Node,
  column: string,
  definitions: PropertyDefinition[],
): EntryField | undefined {
  if (node.shortcutTo && column !== "name" && column !== "description") return;
  if (column === "name" || column === "description")
    return {
      value: node[column],
      type: column === "name" ? "text" : "multiline",
      write: (value) => column === "name" ? renameTreeNode(node, value.trim()) : { ...node, description: value },
    };
  if (!column.startsWith("p:")) return;
  const path = propertyPath(definitions, column.slice(2));
  if (path.some((definition) => !propertyApplies(definition, node))) return;
  const definition = path.at(-1);
  if (
    !definition ||
    definition.readOnly ||
    definition.defaultMode === "childrenSum" ||
    definition.type === "heading"
  )
    return;
  if (node.kind === "category" && [propertyMeta.type, propertyMeta.options, propertyMeta.defaultMode, propertyMeta.defaultValue, propertyMeta.required, propertyMeta.readonly, propertyMeta.translatable].some(id => definition.id === id)) return;
  let previous: Property | undefined;
  let properties = node.props;
  for (const step of path) {
    previous = properties.find(({ id }) => id === step.id);
    properties = previous?.children ?? [];
  }
  const schemaMode = definition.id === propertyMeta.defaultMode;
  const schemaType = node.props.find(p => p.id === propertyMeta.type)?.value || "text";
  const schemaModeValue = node.props.find(p => p.id === propertyMeta.defaultMode)?.value;
  const schemaMultiple=node.props.find(p=>p.id===propertyMeta.multiple)?.value==="yes";
  if (canonicalPropertyType(schemaType) === "heading" && [propertyMeta.options,propertyMeta.defaultMode,propertyMeta.defaultValue,propertyMeta.required,propertyMeta.readonly,propertyMeta.translatable,propertyMeta.multiple].some(id=>definition.id===id)) return;
  if (schemaType === "file" && [propertyMeta.defaultMode,propertyMeta.defaultValue,propertyMeta.readonly,propertyMeta.translatable].some(id=>definition.id===id)) return;
  if ((schemaType === "date" || schemaType === "link") && propertyMeta.translatable===definition.id) return;
  if(definition.id===propertyMeta.multiple&&(schemaModeValue==="childrenSum"||schemaModeValue==="expression"||node.props.find(p=>p.id===propertyMeta.readonly)?.value==="yes"))return;
  if(schemaMultiple&&definition.id===propertyMeta.readonly)return;
  return {
    ...(definition.multiple?{multiple:true,values:propertyValues(previous),definition,writeValues:(values:string[])=>({...node,props:changeProperty(node.props,path,values)})}:{}),
    value: previous?.value ?? "",
    type: (definition.id === propertyMeta.defaultValue && (schemaType === "date" || schemaType === "link") && schemaModeValue === "constant" ? schemaType : canonicalPropertyType(definition.type)) as EntryField["type"],
    options: schemaMode ? definition.options.filter(option =>
      (option !== "expression" || supportsPropertyExpression(schemaType)&&!schemaMultiple) &&
      (option !== "childrenSum" || schemaType === "number"&&!schemaMultiple)
    ) : definition.options,
    write: (value) => {
      const props = changeProperty(node.props, path, value);
      if (definition.id === propertyMeta.type && (value === "file" || value === "date" || value === "link")) {
        return {...node,props:props.map(p=>[propertyMeta.options,propertyMeta.defaultMode,propertyMeta.defaultValue,propertyMeta.readonly,propertyMeta.translatable].some(id=>id===p.id)?{...p,value:[propertyMeta.readonly,propertyMeta.translatable].some(id=>id===p.id)?"no":""}:p)};
      }
      if (definition.id === propertyMeta.type && value === "heading") {
        return {...node,props:props.map(p=>[propertyMeta.options,propertyMeta.defaultMode,propertyMeta.defaultValue,propertyMeta.required,propertyMeta.readonly,propertyMeta.translatable,propertyMeta.multiple].some(id=>id===p.id)
          ? {...p,value:[propertyMeta.required,propertyMeta.readonly,propertyMeta.translatable,propertyMeta.multiple].some(id=>id===p.id)?"no":""}:p)};
      }
      if (definition.id === propertyMeta.type && (
        (schemaModeValue === "expression" && !supportsPropertyExpression(value)) ||
        (schemaModeValue === "childrenSum" && value !== "number")
      )) {
        return { ...node, props: props.map(p =>
          [propertyMeta.defaultMode, propertyMeta.defaultValue, propertyMeta.readonly].some(id => id === p.id)
            ? { ...p, value: p.id === propertyMeta.readonly ? "no" : "" } : p
        ) };
      }
      return { ...node, props };
    },
  };
}

export function blankEntry(
  tree: Tree,
  parentId: string | null,
  id: string,
  color: string,
  preferredLevel?: string,
): Node | undefined {
  const parent = tree.nodes.find((node) => node.id === parentId);
  if ((parentId && !parent) || parent?.shortcutTo) return;
  const rules = nodeLevelRules(tree.nodeLevels);
  const level = parent ? levelIdFor(parent) : null;
  const allowed = (tree.nodeLevels ?? defaultNodeLevels).filter(({ id }) =>
    rules.permits(level, id),
  );
  const next = preferredLevel
    ? allowed.find(({ id }) => id === preferredLevel)
    : (allowed.find(({ id }) => rules.role(id) === "item") ?? allowed[0]);
  if (!next) return;
  const kind = rules.role(next.id);
  if (!kind) return;
  return {
    id,
    parentId,
    kind,
    ...(next.id !== kind ? { levelId: next.id } : {}),
    name: "",
    description: "",
    props: [],
    image: "",
    color,
    order: tree.nodes.reduce(
      (max, node) => (node.parentId === parentId ? Math.max(max, node.order + 1) : max),
      0,
    ),
  };
}

export type EntryPlacement = { parentId: string | null; afterId: string | null };
export type EntryDraft = EntryPlacement & {
  node: Node;
  adoptIds?: readonly string[];
  outdentFrom?: EntryDraft;
  gaps?: readonly EntryGap[];
  relocated?: ReadonlyMap<string, EntryPosition>;
  levelChange?: { rowId: string; before: EntryDraft };
  pendingNamedMove?: boolean;
  primaryGap?: boolean;
  gapOwners?: ReadonlyMap<string, string>;
};
type EntryGap = { node: Node; adoptIds: readonly string[]; independent?: boolean };
type EntryPosition = Pick<Node, "parentId" | "order" | "kind" | "levelId" | "relationTypeId" | "preserveSiblingOrder">;

export function draftNode(draft: EntryDraft | null, id: string) {
  return draft?.node.id === id ? draft.node : draft?.gaps?.find((gap) => gap.node.id === id)?.node;
}

/** Automatically inserted bridges belong to the action that created them. */
export function isEntryGap(draft: EntryDraft | null, id: string): boolean {
  if (!draft) return false;
  return id === draft.node.id ? !!draft.primaryGap
    : !!draft.gaps?.some(({ node, independent }) => node.id === id && !independent);
}

export function retainsEntryOrder(before: Node[], after: Node[]): boolean {
  const prior = flatten(before).map(({ node }) => node.id);
  const next = flatten(after).map(({ node }) => node.id);
  const previousIds = new Set(prior);
  const retainedIds = new Set(next);
  const retainedBefore = prior.filter((id) => retainedIds.has(id));
  const retainedAfter = next.filter((id) => previousIds.has(id));
  return retainedBefore.every((id, i) => retainedAfter[i] === id);
}

export function updateDraftNode(draft: EntryDraft, node: Node): EntryDraft {
  return node.id === draft.node.id
    ? { ...draft, node }
    : { ...draft, gaps: draft.gaps?.map((gap) => gap.node.id === node.id ? { ...gap, node } : gap) };
}

export function missingDraftName(draft: EntryDraft) {
  return [draft.node, ...(draft.gaps ?? []).map((gap) => gap.node)].find((node) => !node.name.trim());
}

export type EntryRow = { node: Node; depth: number; parentId?: string | null; draft?: boolean };

export function followingEntry(
  tree: Tree,
  anchor: Node,
  id: string,
  color: string,
): EntryDraft | undefined {
  if (isPropertyTree(tree) && isProtectedPropertyRow(anchor)) {
    const parentId = propertyCreationParent(tree.nodes,anchor.id);
    // Enter within the fixed part of a schema creates a new editable
    // property in the permitted group instead of an invalid fixed child.
    const node=blankEntry(tree,parentId,id,color,"item");
    return node ? {parentId, afterId:isCustomPropertyGroup(anchor)?null:children(tree.nodes,parentId).at(-1)?.id??null,node} : undefined;
  }
  const firstChild = anchor.shortcutTo ? undefined : children(tree.nodes, anchor.id)[0];
  const parentId = firstChild ? anchor.id : anchor.parentId;
  const node = blankEntry(tree, parentId, id, color, levelIdFor(firstChild ?? anchor));
  return node ? { parentId, afterId: firstChild ? null : anchor.id, node } : undefined;
}

/** Add a blank line before the existing row without replacing its identity or children. */
export function precedingEntry(tree: Tree, anchor: Node, id: string, color: string): EntryDraft | undefined {
  const node = blankEntry(tree, anchor.parentId, id, color, levelIdFor(anchor));
  if (!node) return;
  const siblings = children(tree.nodes, anchor.parentId);
  const group = siblings.some((child) => child.preserveSiblingOrder)
    ? siblings : siblings.filter((child) => child.kind === anchor.kind);
  const index = group.findIndex((child) => child.id === anchor.id);
  if (index < 0) return;
  return { node, parentId: anchor.parentId, afterId: group[index - 1]?.id ?? null };
}

export function namePartsAtCaret(value: string, start?: number | null, end?: number | null) {
  if (start == null || end == null || start < 0 || end < start || end > value.length) return;
  const before = value.slice(0, start).trim();
  const after = value.slice(end).trim();
  // At the end, including trailing whitespace, the normal empty-row behavior applies.
  return after ? { before, after } : undefined;
}

/** Keep the app's category/item grouping and place a new sibling immediately after its anchor. */
export function insertEntry(nodes: Node[], draft: Node, afterId: string | null): Node[] {
  const group = children(nodes, draft.parentId);
  const siblings = group.some((node) => node.preserveSiblingOrder) ? group : group.filter(({ kind }) => kind === draft.kind);
  const index = afterId ? siblings.findIndex(({ id }) => id === afterId) + 1 : 0;
  const target = afterId && !index ? siblings.length : index;
  const ordered = [...siblings.slice(0, target), draft, ...siblings.slice(target)];
  const orders = new Map(ordered.map(({ id }, index) => [id, index]));
  return [...nodes, draft].map((node) => {
    const order = orders.get(node.id);
    return order === undefined || order === node.order ? node : { ...node, order };
  });
}

/** Add the draft and, on commit only, transfer the tail needed to keep its line in place. */
export function materializeEntry(nodes: Node[], draft: EntryDraft): Node[] {
  const inserted = insertEntry(nodes, draft.node, draft.afterId);
  const placement = new Map<string, { parentId: string; order: number }>();
  const place = (parentId: string, ids: readonly string[]) =>
    ids.forEach((id, order) => placement.set(id, { parentId, order }));
  place(draft.node.id, draft.adoptIds ?? []);
  for (const gap of draft.gaps ?? []) place(gap.node.id, gap.adoptIds);
  return [...inserted, ...(draft.gaps ?? []).map(({ node }) => node)].map((node) => {
    const next = placement.get(node.id);
    const moved = draft.relocated?.get(node.id);
    return moved ? { ...node, ...moved } : next ? { ...node, ...next } : node;
  });
}

function position(node: Node): EntryPosition {
  return {
    parentId: node.parentId, order: node.order, kind: node.kind, levelId: node.levelId,
    relationTypeId: node.relationTypeId, preserveSiblingOrder: node.preserveSiblingOrder,
  };
}

/** Re-anchor surviving drafts after a deletion, without committing temporary rows. */
export function rebaseEntryDraft(
  nodes: Node[], preview: Node[], draft: EntryDraft, addedGapId?: string,
): EntryDraft | null {
  const temporary = new Set([draft.node.id, ...(draft.gaps ?? []).map(({ node }) => node.id)]);
  if (addedGapId) temporary.add(addedGapId);
  const drafts = preview.filter(({ id }) => temporary.has(id));
  const first = drafts.find(({ id }) => id === draft.node.id) ?? drafts[0];
  if (!first) return null;
  const previousGaps = new Map((draft.gaps ?? []).map((gap) => [gap.node.id, gap]));
  const base = new Map(insertEntry(nodes, first, null).map((node) => [node.id, node]));
  const relocated = new Map<string, EntryPosition>();
  for (const node of preview) {
    const old = base.get(node.id);
    if (!old || old.parentId !== node.parentId || old.order !== node.order || old.kind !== node.kind ||
      old.levelId !== node.levelId || old.relationTypeId !== node.relationTypeId || old.preserveSiblingOrder !== node.preserveSiblingOrder) {
      relocated.set(node.id, position(node));
    }
  }
  const gaps = drafts.filter(({ id }) => id !== first.id).map((node) => ({
    node, adoptIds: [], independent: node.id === draft.node.id ? !draft.primaryGap : previousGaps.get(node.id)?.independent,
  }));
  return {
    node: first, parentId: first.parentId, afterId: null, relocated, pendingNamedMove: draft.pendingNamedMove,
    gaps: gaps.length ? gaps : undefined,
    primaryGap: first.id === addedGapId || isEntryGap(draft, first.id),
    gapOwners: draft.gapOwners && new Map(drafts.flatMap(({ id }) => {
      const owner = draft.gapOwners?.get(id);
      return owner ? [[id, owner] as const] : [];
    })),
  };
}

/** Add a second editable row without replacing or committing the current preview. */
export function appendEntryDraft(tree: Tree, draft: EntryDraft, entry: EntryDraft): EntryDraft {
  const before = materializeEntry(tree.nodes, draft);
  const old = new Map(before.map((node) => [node.id, node]));
  const relocated = new Map(draft.relocated);
  for (const node of insertEntry(before, entry.node, entry.afterId)) {
    if (node !== old.get(node.id)) relocated.set(node.id, position(node));
  }
  return {
    ...draft,
    relocated,
    gaps: [...(draft.gaps ?? []), { node: entry.node, adoptIds: [], independent: true }],
    // A prior structural snapshot predates this new row and cannot replace it.
    levelChange: undefined,
  };
}

type OutlineLine = { node: Node; depth: number };

/** Compile preorder only for an intentional structural operation, never for a text edit. */
function compileEntryOutline(lines: readonly OutlineLine[], previous: Node[], allowMixed = false): Node[] | undefined {
  const ancestry: Node[] = [];
  const groups = new Map<string | null, Node[]>();
  const nodes = new Map<string, Node>();
  const old = nodeIndex(previous);
  for (const { node, depth } of lines) {
    if (depth < 0 || depth > ancestry.length) return;
    ancestry.length = depth;
    const parent = ancestry.at(-1);
    if (parent?.shortcutTo) return;
    const parentId = parent?.id ?? null;
    const updated = node.parentId === parentId ? node : { ...node, parentId };
    ancestry.push(updated);
    nodes.set(node.id, updated);
    const siblings = groups.get(parentId) ?? [];
    siblings.push(updated);
    groups.set(parentId, siblings);
  }
  for (const [parentId, siblings] of groups) {
    const prior = old.byParent.get(parentId) ?? [];
    const sameOrder = siblings.length === prior.length &&
      siblings.every(({ id, kind }, i) => id === prior[i].id && kind === prior[i].kind);
    if (sameOrder) continue;
    let seenItem = false;
    const mixed = siblings.some((node) => {
      if (node.kind === "category" && seenItem) return true;
      seenItem ||= node.kind === "item";
      return false;
    });
    const manual = siblings.some((node) => node.preserveSiblingOrder);
    if (mixed && !manual && !allowMixed) return;
    for (const [order, node] of siblings.entries()) {
      const preserveSiblingOrder = mixed ? true : undefined;
      if (node.order !== order || node.preserveSiblingOrder !== preserveSiblingOrder)
        nodes.set(node.id, { ...node, order, preserveSiblingOrder });
    }
  }
  return previous.flatMap(({ id }) => nodes.has(id) ? [nodes.get(id)!] : [])
    .concat(lines.filter(({ node }) => !old.byId.has(node.id)).map(({ node }) => nodes.get(node.id)!));
}

type EntryLineRemoval =
  | { nodes: Node[]; receivingId?: string; reason?: undefined }
  | { reason: "missing" | "level" | "relation" | "order"; nodes?: undefined; receivingId?: undefined };

/**
 * Erase one outline line, closing a depth gap in place when necessary.
 * The unchanged sequence of rows determines the new parent links.
 */
export function removeEntryOutlineLine(tree: Tree, id: string, bridge?: Node, allowMixed = false): EntryLineRemoval {
  const { nodes } = tree;
  const lines = flatten(nodes);
  const position = lines.findIndex(({ node }) => node.id === id);
  const removed = lines[position]?.node;
  if (!removed) return { reason: "missing" } as const;
  const removedDepth = lines[position].depth;
  const { byId, byParent } = nodeIndex(nodes);
  const children = byParent.get(id) ?? [];
  const previousDepth = lines[position - 1]?.depth ?? -1;
  const shift = !bridge && children.length ? Math.max(0, removedDepth - previousDepth) : 0;
  let end = position + 1;
  while (lines[end]?.depth > removedDepth) end++;

  const siblings = byParent.get(removed.parentId) ?? [];
  const previous = siblings[siblings.findIndex((row) => row.id === id) - 1];
  const parent = bridge ?? (shift ? byId.get(removed.parentId ?? "") : previous);
  if (!bridge && children.length) {
    const rules = nodeLevelRules(tree.nodeLevels);
    if (parent?.shortcutTo || children.some((row) => !rules.permits(
      parent ? levelIdFor(parent) : null, levelIdFor(row),
    ))) return { reason: "level" } as const;
    if (children.some((row) => row.relationTypeId &&
      (!parent || !permitsParentRelation(row, row.relationTypeId, parent))))
      return { reason: "relation" } as const;
  }

  // Reuse shortcut detachment, not the parent changes from ordinary removal.
  const detached = nodes.some((row) => row.shortcutTo === id)
    ? nodeIndex(projectNodeRemoval(nodes, id)).byId : undefined;
  const edited = lines.flatMap(({ node, depth }, i) => {
    if (node.id === id) return bridge ? [{ node: bridge, depth }] : [];
    return [{
      node: node.shortcutTo === id ? detached!.get(node.id)! : node,
      depth: i > position && i < end ? depth - shift : depth,
    }];
  });
  const result = compileEntryOutline(edited, nodes, allowMixed);
  if (!result) return { reason: "order" } as const;
  const actual = flatten(result);
  if (actual.length !== edited.length || actual.some(({ node, depth }, i) =>
    node.id !== edited[i].node.id || depth !== edited[i].depth)) return { reason: "order" } as const;
  return { nodes: result, receivingId: children.length ? parent?.id : undefined };
}

/** Raise one blank line in place. A gap keeps its own descendants at their
 * previous depth; the rest of the preorder, including hidden rows, stays put. */
function raiseDraftLine(tree: Tree, draft: EntryDraft, id: string): EntryDraft | null | undefined {
  const previous = materializeEntry(tree.nodes, draft);
  const lines = flatten(previous);
  const index = lines.findIndex(({ node }) => node.id === id);
  if (index < 0) return;
  const { node, depth } = lines[index];
  if (!depth) return null;
  const parent = node.parentId && nodeIndex(previous).byId.get(node.parentId);
  if (!parent) return;
  const raised = { ...node, kind: parent.kind, levelId: parent.levelId };
  const blank = lines[index + 1]?.depth > depth
    ? { ...node, id: crypto.randomUUID(), name: "", description: "", props: [], order: 0 }
    : undefined;
  const edited = [
    ...lines.slice(0, index),
    { node: raised, depth: depth - 1 },
    ...(blank ? [{ node: blank, depth }] : []),
    ...lines.slice(index + 1),
  ];
  const compiled = compileEntryOutline(edited, previous);
  if (!compiled) return;
  const withGap = blank
    ? { ...draft, gaps: [...(draft.gaps ?? []), { node: blank, adoptIds: [] }],
      gapOwners: new Map([...(draft.gapOwners ?? []), [blank.id, id]]) }
    : draft;
  return rebaseEntryDraft(tree.nodes, compiled, withGap);
}

export function outdentTemporaryEntry(tree: Tree, draft: EntryDraft, id: string): EntryDraft | null | undefined {
  const next = raiseDraftLine(tree, draft, id);
  return next ? { ...next, levelChange: { rowId: id, before: draft } } : next;
}

/** Reverse the latest temporary-row move, without throwing away names of surviving rows. */
export function restoreTemporaryEntry(draft: EntryDraft, id: string): EntryDraft | undefined {
  const change = draft.levelChange;
  if (!change || change.rowId !== id) return;
  const { before } = change;
  const restoreContent = (node: Node) => {
    const current = draftNode(draft, node.id);
    return current ? { ...node, name: current.name, description: current.description, props: current.props } : node;
  };
  return {
    ...before,
    node: restoreContent(before.node),
    gaps: before.gaps?.map((gap) => ({ ...gap, node: restoreContent(gap.node) })),
  };
}

/** Indent a second (or later) blank line without rebuilding the other drafts. */
export function indentTemporaryEntry(tree: Tree, draft: EntryDraft, id: string): EntryDraft | undefined {
  const prior = restoreTemporaryEntry(draft, id);
  if (prior) return prior;
  const previous = materializeEntry(tree.nodes, draft);
  const row = draftNode(draft, id);
  const restored = row && replaceOwnedEntryGap(tree, previous, draft, row);
  if (restored) return rebaseEntryDraft(tree.nodes, restored, draft) ?? undefined;
  const lines = flatten(previous);
  const index = lines.findIndex(({ node }) => node.id === id);
  if (index < 1) return;
  const { node, depth } = lines[index];
  let siblingIndex = index - 1;
  while (lines[siblingIndex]?.depth > depth) siblingIndex--;
  const sibling = lines[siblingIndex];
  if (!sibling || sibling.depth !== depth || sibling.node.shortcutTo) return;
  const context = { ...tree, nodes: previous };
  const last = children(previous, sibling.node.id).at(-1);
  const preferred = blankEntry(context, sibling.node.id, id, node.color, levelIdFor(last ?? node));
  const target = preferred ?? blankEntry(context, sibling.node.id, id, node.color);
  if (!target) return;
  let end = index + 1;
  while (lines[end]?.depth > depth) end++;
  const edited = lines.map((line, i) => i < index || i >= end ? line : {
    depth: line.depth + 1,
    node: i === index ? { ...node, kind: target.kind, levelId: target.levelId } : line.node,
  });
  const compiled = compileEntryOutline(edited, previous);
  return compiled ? rebaseEntryDraft(tree.nodes, compiled, draft) ?? undefined : undefined;
}

export function outdentEntry(tree: Tree, draft: EntryDraft): EntryDraft | null | undefined {
  const next = raiseDraftLine(tree, draft, draft.node.id);
  return next ? { ...next, outdentFrom: draft } : next;
}

export function indentEntry(tree: Tree, draft: EntryDraft): EntryDraft | undefined {
  // Reverse a previous outdent without moving stored nodes or losing the original slot.
  if (draft.outdentFrom) {
    const prior = draft.outdentFrom;
    const gaps = prior.gaps?.map((gap) => draft.gaps?.find(({ node }) => node.id === gap.node.id) ?? gap);
    return gaps?.length ? { ...prior, gaps } : prior;
  }
  const siblings = children(materializeEntry(tree.nodes, draft), draft.node.parentId);
  const index = siblings.findIndex(({ id }) => id === draft.node.id);
  const parent = siblings[index - 1];
  if (!parent || parent.shortcutTo) return;
  const last = children(tree.nodes, parent.id).at(-1);
  const level = levelIdFor(last ?? draft.node);
  const node =
    blankEntry(tree, parent.id, draft.node.id, draft.node.color, level) ??
    blankEntry(tree, parent.id, draft.node.id, draft.node.color);
  if (!node) return;
  return { node, parentId: parent.id, afterId: last?.id ?? null };
}

export function hasEntryContent(node: Node) {
  function hasValues(properties: Property[]): boolean {
    return properties.some(({ value, children }) => value !== "" || hasValues(children));
  }
  return !!(node.name.trim() || node.description.trim() || hasValues(node.props));
}

function acceptsEntryParent(tree: Tree, row: Node, parent?: Node): boolean {
  const rules = nodeLevelRules(tree.nodeLevels);
  return !parent?.shortcutTo && rules.permits(parent ? levelIdFor(parent) : null, levelIdFor(row)) &&
    (!parent || !row.relationTypeId || permitsParentRelation(row, row.relationTypeId, parent));
}

/** Empty helpers are disposable once nobody needs their level, unlike user-created rows. */
export function pruneEntryGaps(tree: Tree, preview: Node[], draft: EntryDraft, removedOwner?: string): Node[] {
  const candidates = flatten(preview).map(({ node }) => node).reverse();
  let next = preview;
  let index = nodeIndex(next);
  for (const gap of candidates) {
    if (!isEntryGap(draft, gap.id) || hasEntryContent(gap) ||
      (removedOwner !== undefined && draft.gapOwners?.get(gap.id) !== removedOwner)) continue;
    const { byId, byParent } = index;
    const current = byId.get(gap.id);
    if (!current) continue;
    const children = byParent.get(gap.id) ?? [];
    const owner = draft.gapOwners?.get(gap.id);
    if (children.length && (!owner || byId.has(owner))) continue;
    const parent = current.parentId ? byId.get(current.parentId) : undefined;
    if (children.some((row) => !acceptsEntryParent(tree, row, parent))) continue;
    if (next.some((row) => row.shortcutTo === gap.id)) continue;
    const removed = projectNodeRemoval(next, gap.id);
    if (retainsEntryOrder(next, removed)) {
      next = removed;
      index = nodeIndex(next);
    }
  }
  return next;
}

/** Reverse an indent change even when another edit invalidated the old snapshot. */
export function replaceOwnedEntryGap(tree: Tree, preview: Node[], draft: EntryDraft, proposed: Node, scope?: string | null) {
  const lines = flatten(preview);
  const start = lines.findIndex(({ node }) => node.id === proposed.id);
  if (start < 0 || proposed.id === scope || proposed.shortcutTo) return;
  const depth = lines[start].depth;
  const gap = lines[start + 1];
  if (!gap || gap.depth !== depth + 1 || draft.gapOwners?.get(gap.node.id) !== proposed.id ||
    !isEntryGap(draft, gap.node.id) || hasEntryContent(gap.node)) return;
  const index = nodeIndex(preview);
  let previous = start - 1;
  while (lines[previous]?.depth > depth) previous--;
  const parent = lines[previous]?.depth === depth ? lines[previous].node : undefined;
  const row = { ...proposed, kind: gap.node.kind, levelId: gap.node.levelId };
  if (!parent || (row.kind !== proposed.kind && (proposed.quizPassMinimum != null || proposed.quiz != null)) ||
    !acceptsEntryParent(tree, row, parent) ||
    (index.byParent.get(gap.node.id) ?? []).some((child) => !acceptsEntryParent(tree, child, row))) return;
  if (preview.some((node) => node.shortcutTo === gap.node.id)) return;
  const next = compileEntryOutline([
    ...lines.slice(0, start),
    { node: row, depth: gap.depth },
    ...lines.slice(start + 2),
  ], preview);
  return next && retainsEntryOrder(preview, next) ? next : undefined;
}

/** Move a named row with its descendants, never adopting neighbors as a side effect. */
/** Raise the branch in place and adopt the suffix of its old sibling group.
 * Descendants of the raised branch rise with it; adopted branches keep their depth. */
function raiseNamedEntryWithFollowingSiblings(tree: Tree, row: Node, fitRepresentation: boolean) {
  const lines = flatten(tree.nodes);
  const position = lines.findIndex(({ node }) => node.id === row.id);
  if (position < 0 || !lines[position].depth) return;
  const depth = lines[position].depth;
  let end = position + 1;
  while (lines[end]?.depth > depth) end++;
  const edited = lines.map((line, i) => i < position || i >= end ? line : {
    depth: line.depth - 1,
    node: i === position ? { ...row, relationTypeId: depth === 1 ? undefined : row.relationTypeId } : line.node,
  });
  const compiled = compileEntryOutline(edited, tree.nodes, true);
  if (!compiled) return;
  const next = fitRepresentation ? fitMovedNodeLevels(compiled, tree.nodeLevels) : compiled;
  const byId = nodeIndex(next).byId;
  const result = next === compiled ? next : compileEntryOutline(
    edited.map(({ node, depth }) => ({ node: byId.get(node.id)!, depth })), tree.nodes, true,
  );
  if (!result) return;
  const before = nodeIndex(tree.nodes).byId;
  const after = nodeIndex(result).byId;
  for (const node of result) {
    const old = before.get(node.id)!;
    const parent = node.parentId ? after.get(node.parentId) : undefined;
    const oldParent = old.parentId ? before.get(old.parentId) : undefined;
    if ((old.parentId !== node.parentId || levelIdFor(old) !== levelIdFor(node) ||
      (parent && oldParent && levelIdFor(parent) !== levelIdFor(oldParent))) &&
      !acceptsEntryParent(tree, node, parent)) return;
  }
  return retainsEntryOrder(tree.nodes, result) ? result : undefined;
}

export function moveNamedEntry(
  tree: Tree, row: Node, indent: boolean, scope: string | null, fitRepresentation = false,
): Node[] | undefined {
  const index = nodeIndex(tree.nodes);
  const base = index.byId.get(row.id);
  if (!base) return;
  const oldParent = base.parentId ? index.byId.get(base.parentId) : undefined;
  const siblings = index.byParent.get(base.parentId) ?? [];
  const siblingIndex = siblings.findIndex(({ id }) => id === row.id);
  const previous = siblings[siblingIndex - 1];
  if (indent ? !previous : !oldParent || oldParent.id === scope) return;
  if (!indent && siblingIndex + 1 < siblings.length)
    return raiseNamedEntryWithFollowingSiblings(tree, row, fitRepresentation);
  const parentId = indent ? previous.id : oldParent!.parentId;
  const parent = parentId ? index.byId.get(parentId) : undefined;
  const rules = nodeLevelRules(tree.nodeLevels);
  if (parent?.shortcutTo ||
    (!fitRepresentation && !rules.permits(parent ? levelIdFor(parent) : null, levelIdFor(row))) ||
    (parent && row.relationTypeId && !permitsParentRelation(row, row.relationTypeId, parent))) return;
  let moved: Node = { ...row, parentId, relationTypeId: parentId ? row.relationTypeId : undefined };
  let candidates = tree.nodes.map((entry) => entry.id === row.id ? moved : entry);
  if (fitRepresentation) {
    candidates = fitMovedNodeLevels(candidates, tree.nodeLevels);
    moved = candidates.find(({ id }) => id === row.id)!;
  }
  const destination = index.byParent.get(parentId) ?? [];
  const order = new Map(flatten(tree.nodes).map(({ node }, i) => [node.id, i]));
  const rowIndex = order.get(row.id)!;
  // Insert in the only slot that can preserve the row's visual position.
  const manual = destination.some((entry) => entry.preserveSiblingOrder);
  const after = destination.filter((entry) => (manual || entry.kind === moved.kind) &&
    order.get(entry.id)! < rowIndex).at(-1)?.id ?? null;
  const changed = nodeIndex(insertEntry(candidates.filter(({ id }) => id !== row.id), moved, after)).byId;
  const next = tree.nodes.map((entry) => changed.get(entry.id) ?? entry);
  return retainsEntryOrder(tree.nodes, next) ? next : undefined;
}

export function startsNameForLevelMove(value: string, start?: number | null, end?: number | null) {
  return start === 0 && end === 0 || !value && start == null && end == null;
}

/** Display-only fold: hide consecutive blank temporary levels, never their populated descendants. */
export function foldBlankEntryLevels(rows: readonly EntryRow[], folded: ReadonlySet<string>): readonly EntryRow[] {
  if (!folded.size) return rows;
  const folds = new Set(rows.filter(({ node, draft }) => draft && !hasEntryContent(node) && folded.has(node.id))
    .map(({ node }) => node.id));
  const hidden = new Set<string>();
  const offsets = new Map<string, number>();
  return rows.flatMap((row) => {
    const parentId = row.parentId === undefined ? row.node.parentId : row.parentId;
    const offset = parentId ? (offsets.get(parentId) ?? 0) : 0;
    const hide = !!parentId && (folds.has(parentId) || hidden.has(parentId)) &&
      !!row.draft && !hasEntryContent(row.node);
    if (hide) hidden.add(row.node.id);
    offsets.set(row.node.id, offset + Number(hide));
    if (hide) return [];
    return [offset ? { ...row, depth: row.depth - offset } : row];
  });
}

export function previewEntryRows(
  rows: readonly EntryRow[],
  nodes: Node[],
  expanded: Set<string>,
  draft: EntryDraft | null,
  scope: string | null = null,
  closedDrafts: ReadonlySet<string> = new Set(),
  projection?: Node[],
): readonly EntryRow[] {
  if (!draft) return rows;
  const temporary = new Set([draft.node.id, ...(draft.gaps ?? []).map(({ node }) => node.id)]);
  const projected = projection ?? materializeEntry(nodes, draft);
  const open = new Set([...expanded, ...temporary]);
  for (const id of closedDrafts) open.delete(id);
  const preview = visibleOutline(projected, scope, open);
  const original = new Map(rows.map((row) => [row.node.id, row]));
  return preview.flatMap<EntryRow>((row) => {
    if (temporary.has(row.node.id)) return [{ ...row, draft: true }];
    const previous = original.get(row.node.id);
    if (!previous) return [];
    return [{ ...previous, depth: row.depth, parentId: row.node.parentId }];
  });
}
