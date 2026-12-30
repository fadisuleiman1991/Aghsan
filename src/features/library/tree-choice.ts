import type {LibraryFolder} from "../../domain/library/library-folders";
import type {LibraryTree} from "../../domain/library/library-tree";
import {libraryName} from "../../domain/library/localized-library-name";
import {selectionTree} from "../../shared/ui/selection-tree";

/** Library hierarchy limited to the exact eligible choices supplied by caller. */
export function libraryTreeChoices(trees: readonly LibraryTree[], folders: readonly LibraryFolder[], language: string) {
  const eligibleFolders = folders.filter(folder => !folder.archived)
    .sort((a,b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));
  return selectionTree([
    ...eligibleFolders.map(folder => ({key: "folder:" + folder.id, parent: folder.parent ? "folder:" + folder.parent : null, name: libraryName(folder, language)})),
    ...trees.map(tree => ({key: "tree:" + tree.id, parent: tree.folder ? "folder:" + tree.folder : null, name: libraryName(tree, language), value: tree.id})),
  ]);
}

/** Folder destinations use the same tree menu without widening their options. */
export function libraryFolderChoices(folders: readonly LibraryFolder[], language: string) {
  return selectionTree(folders.map(folder => ({key:folder.id,parent:folder.parent,name:libraryName(folder,language),value:folder.id})));
}
