"use client";
import { useMemo } from "react";
import { archivedLibraryFolders } from "../../../domain/library/archive-state";
import { useShowArchivedLibrary } from "./useShowArchivedLibrary";
import { useWorkspace } from "../../../workspace/context";
import { selectLibraryTrees } from "../../../domain/library/library-tree-selection";
import { usePreferences } from "../../preferences/preferences";
import { libraryGroups, type LibraryView } from "../library-view";

export function useLibraryCatalogGroups(view: LibraryView, includeEmpty = false) {
  const { trees, folders, types, user, librarySearch, $tr, typeName } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const { showArchived } = useShowArchivedLibrary();
  const hidden = useMemo(() => archivedLibraryFolders(folders ?? []), [folders]);
  const matching = selectLibraryTrees(trees, {
    language: activeLanguage,
    search: librarySearch,
    archive: showArchived ? undefined : { mode: "active", folders: hidden },
  });
  const groups =
    view === "folders" ? [] : libraryGroups(matching, view, types, user?.id, includeEmpty);
  return {
    matching,
    groups: groups.map((group) => {
      const type = view === "type" ? types.find((entry) => entry.id === group.id) : undefined;
      return { ...group, type, title: type ? typeName(type) : $tr(group.name) };
    }),
  };
}
