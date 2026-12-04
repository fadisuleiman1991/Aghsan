"use client";
import { children as nodeChildren } from "../../lib/model";
import type { ReactNode } from "react";
import { useRef } from "react";
import type { LibraryDrag } from "../../lib/library-drag";
import { useWorkspace } from "../context";
/** A small touch handle avoids disabling scrolling on the entire library row. */
export default function LibraryDragHandle({
  item,
  disabled,
  children,
}: {
  children?: ReactNode;
  item: LibraryDrag;
  disabled: boolean;
}) {
  const {
    $tr,
    folders,
    trees,
    user,
    setLibraryDrag,
    finishLibraryDrag,
    performLibraryMove,
    setLibraryZone,
    libraryNodeList,
  } = useWorkspace();
  const suppressClick = useRef(false);
  const gesture = useRef<{
    x: number;
    y: number;
    dragging: boolean;
    target: string | null | undefined;
    before?: string;
    parent?: string | null;
  } | null>(null);
  return (
    <span
      className={"library-drag-surface" + (disabled ? " disabled" : "")}
      aria-label={$tr("سحب للنقل في المكتبة")}
      title={$tr("سحب للنقل في المكتبة")}
      onClick={(e) => {
        if (suppressClick.current) {
          e.preventDefault();
          e.stopPropagation();
          suppressClick.current = false;
        }
      }}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" || disabled) return;
        e.preventDefault();
        e.stopPropagation();
        gesture.current = {
          x: e.clientX,
          y: e.clientY,
          dragging: false,
          target: undefined,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const state = gesture.current;
        if (!state) return;
        e.stopPropagation();
        if (
          !state.dragging &&
          Math.hypot(e.clientX - state.x, e.clientY - state.y) < 6
        )
          return;
        if (!state.dragging)
          e.currentTarget.dispatchEvent(
            new CustomEvent("aghsan-node-drag-start", { bubbles: true }),
          );
        state.dragging = true;
        setLibraryDrag(item);
        const element = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest("[data-library-item], [data-library-folder]");
        const targetId = element?.getAttribute("data-library-item");
        if (targetId && element) {
          const rect = element.getBoundingClientRect(),
            fraction = (e.clientY - rect.top) / rect.height;
          const zone =
            fraction < 0.25 ? "before" : fraction > 0.75 ? "after" : "inside";
          setLibraryZone({ id: targetId, zone });
          state.target = targetId;
          const target = targetId.startsWith("folder:")
            ? folders.find((f) => "folder:" + f.id === targetId)
            : trees.find((t) => "tree:" + t.id === targetId);
          const parent =
            target && ("parent" in target ? target.parent : target.folder);
          state.parent =
            zone === "inside" ? targetId : parent ? "folder:" + parent : null;
          if (zone === "before") state.before = targetId;
          else if (zone === "after") {
            const siblings = nodeChildren(
              libraryNodeList,
              parent ? "folder:" + parent : null,
            )
              .filter((n) => n.id !== item.kind + ":" + item.id)
              .map((n) => n.id);
            state.before = siblings[siblings.indexOf(targetId) + 1];
          } else state.before = undefined;
        } else {
          setLibraryZone(null);
          state.target =
            element?.getAttribute("data-library-folder") === "root"
              ? null
              : undefined;
          state.parent = null;
          state.before = undefined;
        }
      }}
      onPointerUp={(e) => {
        const state = gesture.current;
        gesture.current = null;
        suppressClick.current = !!state?.dragging;
        e.stopPropagation();
        if (state?.dragging && state.target !== undefined)
          void performLibraryMove(
            item.kind + ":" + item.id,
            undefined,
            state.parent,
            state.before,
          );
        else finishLibraryDrag();
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        gesture.current = null;
        finishLibraryDrag();
      }}
    >
      {children}
    </span>
  );
}
