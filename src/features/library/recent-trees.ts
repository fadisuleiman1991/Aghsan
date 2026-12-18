import type { LibraryTree } from "./library-view";

export const recentTreeLimit = 10;
const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-z\d_-]{1,128}$/i.test(id);

export function normalizeRecentTreeIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter(validId))].slice(0, recentTreeLimit) : [];
}

export function recordRecentTree(value: unknown, treeId: string): string[] {
  const prior = normalizeRecentTreeIds(value);
  return validId(treeId)
    ? [treeId, ...prior.filter((id) => id !== treeId)].slice(0, recentTreeLimit)
    : prior;
}

export function availableRecentTrees(
  ids: string[],
  catalog: LibraryTree[],
  viewer?: string,
): LibraryTree[] {
  const available = new Map(
    catalog
      .filter((tree) => tree.owner === viewer || tree.visibility === "public")
      .map((tree) => [tree.id, tree]),
  );
  return normalizeRecentTreeIds(ids).flatMap((id) => {
    const tree = available.get(id);
    return tree ? [tree] : [];
  });
}
