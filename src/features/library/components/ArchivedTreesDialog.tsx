"use client";
import { useMemo, useState } from "react";
import { ArchiveRestore, FolderOpen } from "lucide-react";
import { archivedLibraryFolders } from "../../../domain/library/archive-state";
import { folderPath } from "../../../domain/library/library-folders";
import {
  canBrowseLibraryTree,
  selectLibraryTrees,
} from "../../../domain/library/library-tree-selection";
import { libraryName } from "../../../domain/library/localized-library-name";
import { messages as m } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import { useWorkspace } from "../../../workspace/context";
import { usePreferences } from "../../preferences/preferences";
import { useShowArchivedLibrary } from "../hooks/useShowArchivedLibrary";
import LibrarySearch from "./LibrarySearch";

export default function ArchivedTreesDialog({ onOpen }: { onOpen: (id: string) => void }) {
  const { $tr, user, trees, folders, busy, run, folderRequest } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const { showArchived, setShowArchived } = useShowArchivedLibrary();
  const [librarySearch, setLibrarySearch] = useState("");
  const hidden = useMemo(() => archivedLibraryFolders(folders), [folders]);
  const archived = selectLibraryTrees(trees, {
    language: activeLanguage,
    search: "",
    scope: (tree) => canBrowseLibraryTree(tree, user?.id),
    archive: { mode: "archived", folders: hidden },
  });
  const results = selectLibraryTrees(archived, { language: activeLanguage, search: librarySearch });

  return (
    <section className="archived-trees-content">
      <label className="inline-preference-check">
        <input
          type="checkbox"
          checked={showArchived}
          onChange={(event) => setShowArchived(event.currentTarget.checked)}
        />
        <span>{$tr(m.libraryShowArchivedInSidebar)}</span>
      </label>
      {!!archived.length && (
        <LibrarySearch value={librarySearch} onValueChange={setLibrarySearch} t={$tr} />
      )}
      {results.length ? (
        <ul className="archived-trees-list">
          {results.map((tree) => {
            const name = libraryName(tree, activeLanguage);
            const path = tree.folder
              ? folderPath(folders, tree.folder, activeLanguage)
              : $tr(m.mainLibrary);
            const canRestore = tree.owner === user?.id && tree.archived === 1 && !user?.must_change;
            const inherited = tree.folder != null && hidden.has(tree.folder);
            const restoreLabel = $tr(m.libraryUnarchiveItem) + ": " + name;
            return (
              <li key={tree.id} className="archived-trees-row">
                <div className="archived-trees-entry">
                  <ActionButton disabled={busy} onClick={() => onOpen(tree.id)}>
                    <FolderOpen size={16} aria-hidden="true" />
                    <bdi>{name}</bdi>
                  </ActionButton>
                  <small>
                    <bdi>{path}</bdi>
                    {inherited && <> · {$tr(m.libraryTreeInArchivedFolder)}</>}
                  </small>
                </div>
                {canRestore && (
                  <button
                    type="button"
                    className="icon-button"
                    disabled={busy}
                    aria-label={restoreLabel}
                    title={restoreLabel}
                    onClick={() =>
                      run(async () => {
                        await folderRequest({
                          action: "archiveLibraryItem",
                          kind: "tree",
                          id: tree.id,
                          archived: false,
                        });
                      })
                    }
                  >
                    <ArchiveRestore size={18} aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted" role="status">
          {$tr(archived.length ? m.libraryArchivedSearchEmpty : m.libraryArchivedTreesEmpty)}
        </p>
      )}
    </section>
  );
}
