"use client";
import { libraryName } from "../../../domain/library/localized-library-name";
import { usePreferences } from "../../preferences/preferences";
import { messages } from "../../../shared/i18n/translations";
import BranchMovement from "../../tree-editor/components/BranchMovement";
import LibraryDragRow from "./LibraryDragRow";
import { Ellipsis, Folder, FolderOpen } from "lucide-react";
import { folderSiblings } from "../../../domain/library/library-folders";
import { useWorkspace } from "../../../workspace/context";
import LibraryTrees from "./LibraryTrees";
export default function LibraryFolders({
  parent,
  level = 0,
}: {
  parent: string | null;
  level?: number;
}) {
  const {
    folders,
    libraryItemDropProps,
    setFolderExpanded,
    folderExpanded,
    $tr,
    manageFolder,
    busy,
    user,
    startLibraryDrag,
    finishLibraryDrag,
    libraryDropProps,
    libraryDropTarget,
  } = useWorkspace();
  const { activeLanguage } = usePreferences();
  return folderSiblings(folders, parent).map((f) => (
    <div key={f.id} className="library-folder-branch">
      <LibraryDragRow
        item={{ kind: "folder", id: f.id }}
        disabled={!user || !!user.must_change || busy}
        className={
          "library-folder" +
          (libraryDropTarget === f.id ? " library-drop-active" : "")
        }
        data-motion-key={"folder:" + f.id}
        data-motion-parent={f.parent || ""}
        data-motion-item
        draggable={!!user && !user.must_change && !busy}
        onPointerDownCapture={(e) => {
          // Native HTML dragging belongs to the mouse; touch uses the icon hold.
          e.currentTarget.draggable = e.pointerType === "mouse" && (!!user && !user.must_change && !busy);
        }}
        onDragStart={(e) => startLibraryDrag(e, { kind: "folder", id: f.id })}
        onDragEnd={finishLibraryDrag}
        {...libraryItemDropProps("folder:" + f.id)}
        style={{ paddingInlineStart: 32 + Math.min(level, 12) * 16 }}
      >
        <BranchMovement id={"folder:" + f.id} library />
        <button
          className="library-folder-name"
          data-drag-row-trigger
          title={libraryName(f, activeLanguage)}
          aria-label={libraryName(f, activeLanguage)}
          aria-expanded={folderExpanded.has(f.id)}
          onClick={() =>
            setFolderExpanded((s) => {
              const n = new Set(s);
              n.has(f.id) ? n.delete(f.id) : n.add(f.id);
              return n;
            })
          }
        >
          <span className="library-drag-surface">
            {folderExpanded.has(f.id) ? (
              <FolderOpen size={17} style={{ color: f.color }} />
            ) : (
              <Folder size={17} style={{ color: f.color }} />
            )}
          </span>
          <span>
            <bdi>{libraryName(f, activeLanguage)}</bdi>
          </span>
        </button>
        <button
          className="icon-button"
          disabled={busy}
          aria-label={$tr(messages.folderOperations) + " " + libraryName(f, activeLanguage)}
          title={$tr(messages.folderOperations)}
          onClick={() => manageFolder(f.id)}
        >
          <Ellipsis size={15} />
        </button>
      </LibraryDragRow>
      {folderExpanded.has(f.id) && (
        <>
          <LibraryFolders parent={f.id} level={level + 1} />
          <LibraryTrees folder={f.id} level={level + 1} movable />
        </>
      )}
    </div>
  ));
}
