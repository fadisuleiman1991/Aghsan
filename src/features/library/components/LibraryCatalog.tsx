"use client";
import { messages } from "../../../shared/i18n/translations";
import type { LibraryView } from "../library-view";
import { useWorkspace } from "../../../workspace/context";
import { useLibraryCatalogGroups } from "../hooks/useLibraryCatalogGroups";
import LibraryGroupIcon from "./LibraryGroupIcon";
import LibraryFolders from "./LibraryFolders";
import LibraryTrees from "./LibraryTrees";
import LibrarySystemTrees from "./LibrarySystemTrees";
import type { SystemTreeDestination } from "../../app-management/system-tree-options";
export default function LibraryCatalog({
  view,
  browse = false,
  onOpenSystemTree,
  activeSystemTree,
}: {
  view: LibraryView;
  browse?: boolean;
  onOpenSystemTree?: (destination: SystemTreeDestination) => void;
  activeSystemTree?: SystemTreeDestination | null;
}) {
  const { $tr } = useWorkspace();
  const { matching, groups } = useLibraryCatalogGroups(view, false, !!onOpenSystemTree);
  if (view === "folders")
    return (
      <>
        <LibraryFolders parent={null} level={0} browse={browse} />
        <LibraryTrees folder={null} level={0} movable={!browse} />
        {!matching.length && (
          <p className="sidebar-empty">{$tr(messages.yourTreesWillAppearHere)}</p>
        )}
      </>
    );
  return (
    <>
      {groups.map((group) => (
        <section key={group.id} className="library-group">
          <div className="library-label">
            <span>
              <LibraryGroupIcon id={group.id} typeView={view === "type"} type={group.type} />
              {group.title}
            </span>
            <span>{group.trees.length + group.stemTrees.length}</span>
          </div>
          <div className="library-group-items">
            <LibrarySystemTrees items={group.stemTrees} onOpen={onOpenSystemTree} active={activeSystemTree} />
            <LibraryTrees folder={null} items={group.trees} level={1} />
          </div>
        </section>
      ))}
    </>
  );
}
