"use client";
import { useState } from "react";
import { WorkspaceContext, useWorkspace } from "../../../workspace/context";
import { messages as m } from "../../../shared/i18n/translations";
import { usePreferences } from "../../preferences/preferences";
import { selectLibraryTrees } from "../../../domain/library/library-tree-selection";
import { useLibraryView } from "../hooks/useLibraryView";
import LibraryCatalog from "./LibraryCatalog";
import LibrarySearch from "./LibrarySearch";

export default function OpenTreePicker({ onOpen }: { onOpen: (id: string) => void }) {
  const workspace = useWorkspace();
  const { activeLanguage } = usePreferences();
  const { libraryView } = useLibraryView(workspace.user?.id || "guest");
  const [librarySearch, setLibrarySearch] = useState("");
  const [expanded, setExpanded] = useState(() => new Set(workspace.folderExpanded));
  const folderExpanded = new Set(expanded);
  if (librarySearch.trim() && libraryView === "folders") {
    const parents = new Map(workspace.folders.map((folder) => [folder.id, folder.parent]));
    for (const tree of selectLibraryTrees(workspace.trees, {
      language: activeLanguage,
      search: librarySearch,
    })) {
      const visited = new Set<string>();
      for (let folder = tree.folder; folder && !visited.has(folder); folder = parents.get(folder)) {
        visited.add(folder);
        folderExpanded.add(folder);
      }
    }
  }
  return (
    <WorkspaceContext.Provider
      value={{
        ...workspace,
        librarySearch,
        setLibrarySearch,
        folderExpanded,
        setFolderExpanded: setExpanded,
        openTree: async (id) => {
          if (!workspace.busy) onOpen(id);
        },
      }}
    >
      <div className="open-tree-picker">
        <LibrarySearch value={librarySearch} onValueChange={setLibrarySearch} t={workspace.$tr} />
        <nav className="library ui-scroll-region" aria-label={workspace.$tr(m.mainLibrary)}>
          <LibraryCatalog view={libraryView} browse />
        </nav>
      </div>
    </WorkspaceContext.Provider>
  );
}
