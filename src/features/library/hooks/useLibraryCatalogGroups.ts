"use client";
import { useMemo } from "react";
import { archivedLibraryFolders } from "../../../domain/library/archive-state";
import { useShowArchivedLibrary } from "./useShowArchivedLibrary";
import { useWorkspace } from "../../../workspace/context";
import {foldSearchText} from "../../../domain/filtering/search-text";
import { selectLibraryTrees } from "../../../domain/library/library-tree-selection";
import { usePreferences } from "../../preferences/preferences";
import { baseTypes } from "../../../domain/trees/model";
import { messages } from "../../../shared/i18n/translations";
import { canAccessCodeTree } from "../../../shared/accounts/user";
import { systemTreeOptions, systemTreeSections, visibleSystemTreeOptions } from "../../app-management/system-tree-options";
import { libraryGroups, type LibraryView } from "../library-view";

export type StemTreeOption = (typeof systemTreeOptions)[number];
export function useLibraryCatalogGroups(view: LibraryView, includeEmpty = false, includeStemTrees = false) {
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
  const stemType = types.find(type => type.id === "stem") ?? baseTypes.find(type => type.id === "stem")!;
  const query = foldSearchText(librarySearch.trim());
  // Generated destinations are not database library records. Never pass them
  // to the regular tree API, archive, visibility, drag, or export workflows.
  const stemTrees = view === "type" && includeStemTrees
    ? visibleSystemTreeOptions(canAccessCodeTree(user), !!user && !user.must_change).filter(option => !query ||
        [option.label, $tr(option.label), $tr(messages.stemTreeType), $tr(messages.advancedManagementTrees), $tr(systemTreeSections.find(section=>section.id===option.section)!.label)]
          .some(label => foldSearchText(label).includes(query)))
    : [];
  if (stemTrees.length && !groups.some(group => group.id === "stem"))
    groups.push({ id: "stem", name: stemType.name, trees: [] });
  return {
    matching,
    groups: groups.map((group) => {
      const type = view === "type"
        ? (group.id === "stem" ? stemType : types.find((entry) => entry.id === group.id))
        : undefined;
      return { ...group, type, title: type ? typeName(type) : $tr(group.name),
        stemTrees: group.id === "stem" ? stemTrees : [] };
    }),
  };
}
