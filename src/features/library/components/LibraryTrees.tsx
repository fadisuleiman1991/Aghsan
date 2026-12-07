"use client";
import { libraryName, matchesLibraryName } from "../../../domain/library/localized-library-name";
import { usePreferences } from "../../preferences/preferences";
import { messages } from "../../../shared/i18n/translations";
import BranchMovement from "../../tree-editor/components/BranchMovement";
import { Globe, Lock, Users } from "lucide-react";
import LibraryDragRow from "./LibraryDragRow";
import { treeAudience } from "../library-view";
import type { LibraryTree } from "../library-view";
import { useWorkspace } from "../../../workspace/context";

export default function LibraryTrees({
  folder,
  level = 0,
  items,
  movable = false,
}: {
  folder: string | null;
  level?: number;
  items?: LibraryTree[];
  movable?: boolean;
}) {
  const {
    trees,
    libraryOrder,
    libraryItemDropProps,
    user,
    librarySearch,
    tree,
    openTree,
    types,
    $tr,
    busy,
    startLibraryDrag,
    finishLibraryDrag,
  } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const displayName = (item: LibraryTree) => libraryName(item, activeLanguage);
  return (
    items ||
    trees.filter(
      (t) =>
        (t.owner === user?.id || t.visibility === "public") &&
        t.folder === folder &&
        matchesLibraryName(t, activeLanguage, librarySearch),
    )
  )
    .slice()
    .sort(
      (a, b) =>
        (libraryOrder[a.id] ?? trees.indexOf(a)) -
        (libraryOrder[b.id] ?? trees.indexOf(b)),
    )
    .map((t) => (
      <LibraryDragRow
        item={{ kind: "tree", id: t.id }}
        disabled={!movable || !user || !!user.must_change || busy}
        {...(movable ? libraryItemDropProps("tree:" + t.id) : {})}
        key={t.id}
        data-motion-key={"library-tree:" + t.id}
        data-motion-parent={t.folder || ""}
        data-motion-item
        className="library-entry"
        style={{ paddingInlineStart: movable ? 32 + level * 16 : 0 }}
        draggable={movable && !!user && !user.must_change && !busy}
        onPointerDownCapture={(e) => {
          // Native HTML dragging belongs to the mouse; touch uses the icon hold.
          e.currentTarget.draggable = e.pointerType === "mouse" && (movable && !!user && !user.must_change && !busy);
        }}
        onDragStart={(e) => startLibraryDrag(e, { kind: "tree", id: t.id })}
        onDragEnd={finishLibraryDrag}
      >
        {movable && <BranchMovement id={"tree:" + t.id} library />}
        <button
          data-drag-row-trigger
          className={"library-tree " + (tree?.id === t.id ? "active" : "")}
          style={{ paddingInlineStart: movable ? 0 : 32 + level * 16 }}
          title={displayName(t)}
          aria-label={displayName(t)}
          onClick={() => openTree(t.id)}
        >
          <span
            style={{
              color: t.color || types.find((x) => x.id === t.type)?.color,
            }}
          >
            <span className="library-drag-surface">
              {types.find((x) => x.id === t.type)?.icon || "◇"}
            </span>
          </span>
          <span>
            <bdi>{displayName(t)}</bdi>
          </span>
          <span
            className="tree-audience"
            title={$tr(
              treeAudience(t, user?.id) === "others"
                ? messages.shared
                : t.visibility === "public"
                  ? messages.public
                  : messages.private,
            )}
          >
            {treeAudience(t, user?.id) === "others" ? (
              <Users size={14} />
            ) : t.visibility === "public" ? (
              <Globe size={14} />
            ) : (
              <Lock size={14} />
            )}
          </span>
        </button>
      </LibraryDragRow>
    ));
}
