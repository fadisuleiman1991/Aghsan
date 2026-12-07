"use client";
import { matchesLibraryName } from "../../../domain/library/localized-library-name";
import { usePreferences } from "../../preferences/preferences";
import { messages } from "../../../shared/i18n/translations";
import { Globe, Lock, Users } from "lucide-react";
import { libraryGroups } from "../library-view";
import type { LibraryView } from "../library-view";
import { useWorkspace } from "../../../workspace/context";
import LibraryFolders from "./LibraryFolders";
import LibraryTrees from "./LibraryTrees";
export default function LibraryCatalog({ view }: { view: LibraryView }) {
  const { trees, types, user, librarySearch, $tr, typeName } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const matching = trees.filter((t) =>
    matchesLibraryName(t, activeLanguage, librarySearch),
  );
  if (view === "folders")
    return (
      <>
        <LibraryFolders parent={null} level={0} />
        <LibraryTrees folder={null} level={0} movable />
        {!matching.length && (
          <p className="sidebar-empty">{$tr(messages.yourTreesWillAppearHere)}</p>
        )}
      </>
    );
  const groups = libraryGroups(matching, view, types, user?.id);
  return (
    <>
      {groups.map((group) => {
        const type = types.find((t) => t.id === group.id),
          Icon =
            group.id === "private"
              ? Lock
              : group.id === "public"
                ? Globe
                : Users;
        return (
          <section key={group.id} className="library-group">
            <div className="library-label">
              <span>
                {view === "type" ? (
                  <span style={{ color: type?.color }}>
                    {type?.icon || "◇"}
                  </span>
                ) : (
                  <Icon size={16} />
                )}
                {view === "type" && type ? typeName(type) : $tr(group.name)}
              </span>
              <span>{group.trees.length}</span>
            </div>
            <div className="library-group-items">
              <LibraryTrees folder={null} items={group.trees} level={1} />
            </div>
          </section>
        );
      })}
    </>
  );
}
