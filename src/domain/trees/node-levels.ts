import {
  libraryName,
  normalizeLocalizedName,
  type LocalizedLibraryName,
} from "../library/localized-library-name";
import { messages } from "../../shared/i18n/translations";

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
export function normalizeNodeLevels(input: unknown): NodeLevel[] | undefined {
  return input == null ? undefined : validateNodeLevels(input);
}
export function validateNodeLevels(input: unknown): NodeLevel[] {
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

/** Run after the core tree validator (which checks missing parents and cycles).
 * Call on whole draft before replacing it, including reordered definitions. */
export function validateRankedTree(
  nodes: readonly RankedNode[],
  levels: readonly NodeLevel[] = defaultNodeLevels,
) {
  const rules = nodeLevelRules(levels);
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    const levelId = levelIdFor(node);
    if (rules.role(levelId) !== node.kind) throw new Error(messages.invalidNodeLevel);
    const parent = node.parentId === null ? null : nodesById.get(node.parentId);
    if (
      (node.parentId !== null && !parent) ||
      !rules.permits(parent ? levelIdFor(parent) : null, levelId)
    ) {
      throw new Error(messages.invalidParentLevel);
    }
  }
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
