import {
  libraryName,
  normalizeLocalizedName,
  type LocalizedLibraryName,
} from "../library/localized-library-name";
import { newDuplicateLocalizedListName } from "./unique-list-name";
import { dictionary, messages } from "../../shared/i18n/translations";

/**
 * Stable IDs separate labels from their role. An ordered level at or after
 * "item" represents a task; ones before it are containers.
 */
export const categoryLevel = "category";
export const itemLevel = "item";

export type NodeLevel = { id: string; label?: string; localizedName?: LocalizedLibraryName };
export type RankedNode = {
  id: string;
  parentId: string | null;
  kind: "category" | "item";
  levelId?: string;
  shortcutTo?: string;
};

export const defaultNodeLevels: readonly NodeLevel[] = [{ id: categoryLevel }, { id: itemLevel }];

export function validNodeLevelId(id: unknown): string {
  if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,60}$/.test(id))
    throw new Error(messages.invalidLevelId);
  return id;
}
export function nodeLevelNameConflict(levels: readonly NodeLevel[] = defaultNodeLevels, previous: readonly NodeLevel[] = defaultNodeLevels) {
  const rows=(list:readonly NodeLevel[],dialog=false)=>list.map(level=>{
    if (level.label?.trim() || ![categoryLevel,itemLevel].includes(level.id)) return {id:level.id,name:level.label??"",localizedName:level.localizedName};
    const name=level.id===categoryLevel?(dialog?messages.categoryFolder:messages.category):(dialog?messages.itemLeaf:messages.item);
    return {id:level.id,name,localizedName:{source:name,variants:dictionary[name]}};
  });
  return newDuplicateLocalizedListName(rows(levels),rows(previous))
    ??newDuplicateLocalizedListName(rows(levels,true),rows(previous,true));
}
export function normalizeNodeLevels(input: unknown, previous?: readonly NodeLevel[] | true): NodeLevel[] | undefined {
  return input == null ? undefined : validateNodeLevels(input,previous);
}
export function validateNodeLevels(input: unknown, previous?: readonly NodeLevel[] | true): NodeLevel[] {
  if (!Array.isArray(input) || input.length < 2 || input.length > 50)
    throw new Error(messages.invalidLevels);
  const ids = new Set<string>();
  const levels = input.map((row): NodeLevel => {
    if (!row || ids.has(validNodeLevelId(row.id))) {
      throw new Error(messages.invalidLevelId);
    }
    ids.add(row.id);
    if (row.label === undefined && (row.id === categoryLevel || row.id === itemLevel))
      return { id: row.id };
    if (typeof row.label !== "string" || !row.label.trim() || row.label.trim().length > 100) {
      throw new Error(messages.invalidLevelName);
    }
    const label = row.label.trim();
    const local = normalizeLocalizedName(row.localizedName, label, 100);
    return local ? { id: row.id, label, localizedName: local } : { id: row.id, label };
  });
  const category = levels.findIndex((row) => row.id === categoryLevel);
  const item = levels.findIndex((row) => row.id === itemLevel);
  if (category < 0 || item <= category) throw new Error(messages.invalidBaseOrder);
  if(previous!==true && nodeLevelNameConflict(levels,previous))
    throw Error(messages.duplicateNamedEntry);
  return levels;
}

export function levelIdFor(node: Pick<RankedNode, "kind" | "levelId">) {
  return node.levelId ?? node.kind;
}

export const nodeLevelLabel = (level: NodeLevel, language: string) =>
  libraryName({ name: level.label ?? "", localizedName: level.localizedName }, language);

export function nodeLevelName(
  node: RankedNode,
  levels: readonly NodeLevel[] | undefined,
  t: (key: string) => string,
  language = "",
) {
  const level = levels?.find((level) => level.id === levelIdFor(node));
  return (
    (level && nodeLevelLabel(level, language)) ||
    t(node.kind === categoryLevel ? messages.category : messages.item)
  );
}

export function nodeLevelRules(levels: readonly NodeLevel[] = defaultNodeLevels) {
  const ranks = new Map(levels.map(({ id }, index) => [id, index]));
  const itemRank = ranks.get(itemLevel) ?? Infinity;
  const rank = (id: string) => ranks.get(id);
  const role = (id: string) => {
    const index = rank(id);
    return index === undefined ? undefined : index < itemRank ? categoryLevel : itemLevel;
  };
  return {
    role,
    permits(parentId: string | null, childId: string) {
      const child = rank(childId);
      const parent = parentId === null ? -1 : rank(parentId);
      return parent !== undefined && child !== undefined && parent <= child;
    },
  };
}

/** Shared single-edge validation, also used to preview a move on an
 * already validated immutable tree. */
export function validateRankedNodeParent(
  rules: ReturnType<typeof nodeLevelRules>, node: RankedNode, parent: RankedNode | null | undefined,
) {
  const levelId = levelIdFor(node);
  if (rules.role(levelId) !== node.kind) throw new Error(messages.invalidNodeLevel);
  if (
    (node.parentId !== null && !parent) ||
    !rules.permits(parent ? levelIdFor(parent) : null, levelId)
  ) {
    throw new Error(messages.invalidParentLevel);
  }
}

/** Run after the core tree validator (which checks missing parents and cycles).
 * Call on whole draft before replacing it, including reordered definitions. */
export function validateRankedTree(
  nodes: readonly RankedNode[],
  levels: readonly NodeLevel[] = defaultNodeLevels,
) {
  const rules = nodeLevelRules(levels);
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    validateRankedNodeParent(rules, node, node.parentId === null ? null : nodesById.get(node.parentId));
  }
}

/**
 * Suggest the smallest compatible level for each affected row, in parent-first
 * order. A conversion that would discard saved quiz rules is not offered.
 * The caller still validates the full structure, relations and required fields.
 */
export function fitMovedNodeLevels<T extends RankedNode & { quizPassMinimum?: number }>(
  nodes: T[], levels: readonly NodeLevel[] = defaultNodeLevels,
): T[] {
  const rules = nodeLevelRules(levels);
  const childrenByParent = new Map<string | null, T[]>();
  for (const node of nodes) {
    const siblings = childrenByParent.get(node.parentId) ?? [];
    siblings.push(node);
    childrenByParent.set(node.parentId, siblings);
  }
  const fitted = new Map<string, T>();
  const visited = new Set<string>();
  const stack = [...(childrenByParent.get(null) ?? [])];
  while (stack.length) {
    const row = stack.pop()!;
    if (visited.has(row.id)) throw Error(messages.aTreeCannotContainACycle);
    visited.add(row.id);
    const parent = row.parentId ? fitted.get(row.parentId) : undefined;
    const parentLevel = parent ? levelIdFor(parent) : null;
    const old = levelIdFor(row);
    let next = row;
    if (!rules.permits(parentLevel, old)) {
      if (!parentLevel || !rules.role(old)) throw Error(messages.invalidNodeLevel);
      const kind = rules.role(parentLevel);
      if (!kind || (kind !== row.kind && row.quizPassMinimum != null))
        throw Error(messages.invalidParentLevel);
      next = { ...row, kind, levelId: parentLevel === kind ? undefined : parentLevel };
    }
    fitted.set(row.id, next);
    for (const child of childrenByParent.get(row.id) ?? []) stack.push(child);
  }
  if (fitted.size !== nodes.length) throw Error(messages.invalidParentLevel);
  return fitted.size && nodes.some((node) => fitted.get(node.id) !== node)
    ? nodes.map((node) => fitted.get(node.id)!) : nodes;
}

/** Split visible cards in the same scope without dropping either group.
 * Board stages apply only to item-and-below cards in a task tree. */
export function partitionLevelCards<T extends RankedNode>(
  nodes: readonly T[],
  isTaskTree: boolean,
): {
  grid: T[];
  board: T[];
} {
  const grid: T[] = [],
    board: T[] = [];
  for (const node of nodes)
    (isTaskTree && !node.shortcutTo && node.kind === itemLevel ? board : grid).push(node);
  return { grid, board };
}
