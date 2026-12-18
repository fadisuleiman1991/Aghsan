type ArchiveFolder = { id: string; parent: string | null; archived?: number };
type ArchiveTree = { folder: string | null; archived?: number };

/** A folder hides its contents without changing any descendant's own archive flag. */
export function archivedLibraryFolders(folders: readonly ArchiveFolder[]) {
  const hidden = new Set(
    folders.filter((folder) => folder.archived === 1).map((folder) => folder.id),
  );
  const children = new Map<string, string[]>();
  for (const { id, parent } of folders)
    if (parent) {
      const branch = children.get(parent) ?? [];
      children.set(parent, [...branch, id]);
    }
  for (const id of hidden) for (const child of children.get(id) ?? []) hidden.add(child);
  return hidden;
}

export function treeArchivedInLibrary(tree: ArchiveTree, hiddenFolders: ReadonlySet<string>) {
  return tree.archived === 1 || (tree.folder !== null && hiddenFolders.has(tree.folder));
}
