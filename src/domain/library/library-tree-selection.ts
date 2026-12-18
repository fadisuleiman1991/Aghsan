import { treeArchivedInLibrary } from "./archive-state";
import { matchesLibraryName, type LibraryNameItem } from "./localized-library-name";

type CatalogTree = LibraryNameItem & {
  owner: string;
  visibility: string;
  folder: string | null;
  archived?: number;
  collaborationRole?: string | null;
};

export function canBrowseLibraryTree(
  tree: Pick<CatalogTree, "owner" | "visibility" | "collaborationRole">,
  viewer?: string | null,
) {
  return tree.owner === viewer || !!tree.collaborationRole || tree.visibility === "public";
}

export function selectLibraryTrees<T extends CatalogTree>(
  trees: readonly T[],
  options: {
    language: string;
    search: string;
    scope?: (tree: T) => boolean;
    archive?: { mode: "active" | "archived"; folders?: ReadonlySet<string> };
  },
) {
  const { scope, archive, language, search } = options;
  return trees.filter((tree) => {
    if (scope && !scope(tree)) return false;
    if (archive) {
      // Folder navigation already filters archived ancestors; callers can omit
      // folders when they only need to distinguish directly archived entries.
      const archived = archive.folders
        ? treeArchivedInLibrary(tree, archive.folders)
        : tree.archived === 1;
      if (archived !== (archive.mode === "archived")) return false;
    }
    return matchesLibraryName(tree, language, search);
  });
}
