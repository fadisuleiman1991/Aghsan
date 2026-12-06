import { messages } from "../../shared/i18n/translations";
export type LibraryView = "folders" | "visibility" | "type";
import type { LibraryTree } from "../../domain/library/library-types";
export type { LibraryTree } from "../../domain/library/library-types";
export function treeAudience(tree: LibraryTree, userId?: string) {
  return tree.owner !== userId
    ? "others"
    : tree.visibility === "public"
      ? "public"
      : "private";
}
export function libraryGroups<T extends LibraryTree>(
  trees: T[],
  view: Exclude<LibraryView, "folders">,
  types: { id: string; name: string; icon: string; color: string }[],
  userId?: string,
) {
  const available = trees.filter(
    (t) => t.owner === userId || t.visibility === "public",
  );
  if (view === "visibility")
    return [
      { id: "public", name: messages.public },
      { id: "private", name: messages.private },
      { id: "others", name: messages.shared },
    ]
      .map((group) => ({
        ...group,
        trees: available.filter((t) => treeAudience(t, userId) === group.id),
      }))
      .filter((group) => group.trees.length > 0);
  const ids = [
    ...new Set([...types.map((t) => t.id), ...available.map((t) => t.type)]),
  ];
  return ids
    .map((id) => ({
      id,
      name: types.find((t) => t.id === id)?.name || id,
      trees: available.filter((t) => t.type === id),
    }))
    .filter((group) => group.trees.length > 0);
}
