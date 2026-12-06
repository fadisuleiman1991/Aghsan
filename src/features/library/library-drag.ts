import { messages } from "../../shared/i18n/translations";
import { folderDescendants, folderSiblings } from "../../domain/library/library-folders";
import type { LibraryFolder } from "../../domain/library/library-folders";
import type { LibraryTree } from "./library-view";
export const libraryDragType = "application/x-aghsan-library";
export type LibraryDrag = { kind: "folder" | "tree"; id: string };
export function readLibraryDrag(value: string): LibraryDrag | null {
  try {
    if (value.length > 1000) return null;
    const item = JSON.parse(value);
    return (item.kind === "folder" || item.kind === "tree") &&
      typeof item.id === "string" &&
      item.id.length > 0 &&
      item.id.length <= 200
      ? { kind: item.kind, id: item.id }
      : null;
  } catch {
    return null;
  }
}
export function planLibraryDrop(
  item: LibraryDrag,
  target: string | null,
  folders: LibraryFolder[],
  trees: LibraryTree[],
  userId: string,
) {
  if (
    target &&
    !folders.some((f) => f.id === target && (!f.owner || f.owner === userId))
  )
    throw Error(messages.invalidFolder);
  if (item.kind === "folder") {
    const source = folders.find(
      (f) => f.id === item.id && (!f.owner || f.owner === userId),
    );
    if (!source) throw Error(messages.folderNotFound);
    if (target && folderDescendants(folders, source.id).has(target))
      throw Error(messages.aFolderCannotBeMovedIntoItself);
    if (source.parent === target) return null;
    return {
      action: "updateFolder" as const,
      id: source.id,
      name: source.name,
      color: source.color,
      parent: target,
      position: folderSiblings(folders, target).filter(
        (f) => f.id !== source.id,
      ).length,
    };
  }
  const source = trees.find(
    (t) =>
      t.id === item.id && (t.owner === userId || t.visibility === "public"),
  );
  if (!source) throw Error(messages.onlyTheOwnerCanEditThisTree);
  if (source.folder === target) return null;
  return {
    action:
      source.owner === userId
        ? ("moveFolder" as const)
        : ("placeSharedTree" as const),
    id: source.id,
    folder: target,
  };
}
