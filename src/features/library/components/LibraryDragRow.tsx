"use client";
import { messages } from "../../../shared/i18n/translations";
import { relocate } from "../../../domain/trees/node-movement";
import { validateLibraryMovement } from "../../../domain/library/library-movement";
import { inspectLibraryRowPlacement } from "../library-drop-placement";
import type { ComponentPropsWithoutRef } from "react";
import { useEffect, useRef } from "react";
import { createDragCarry, dragHitAt, dragLayoutRect } from "../../../shared/ui/drag-visual";
import type { LibraryDrag } from "../library-drag";
import { useWorkspace } from "../../../workspace/context";
import { useRowPickup } from "../../../shared/ui/hooks/useRowPickup";

type Point = { clientX: number; clientY: number };
const activationDistance = 12;

export default function LibraryDragRow({
  item,
  disabled,
  children,
  ...props
}: ComponentPropsWithoutRef<"div"> & { item: LibraryDrag; disabled: boolean }) {
  const {
    $tr,
    setLibraryDrag,
    finishLibraryDrag,
    performLibraryMove,
    setLibraryZone,
    libraryNodeList,
  } = useWorkspace();
  const origin = useRef<Point | null>(null);
  const surface = useRef<HTMLDivElement>(null);
  const carry = useRef<ReturnType<typeof createDragCarry>>(null);
  function cleanCarry() {
    carry.current?.remove();
    carry.current = null;
  }
  useEffect(() => cleanCarry, []);
  const source = item.kind + ":" + item.id;

  function findDrop(point: Point) {
    if (
      !origin.current ||
      Math.hypot(point.clientX - origin.current.clientX, point.clientY - origin.current.clientY) <
        activationDistance
    )
      return null;
    const physical = document.elementFromPoint(point.clientX, point.clientY);
    const library = surface.current?.closest<HTMLElement>(".library");
    const element = library?.querySelectorAll && physical?.closest(".library") === library
      ? dragHitAt(library.querySelectorAll<HTMLElement>("[data-library-item]"), point)
      : physical?.closest<HTMLElement>("[data-library-item], [data-library-folder]");
    if (!element) return null;
    const id = element.getAttribute("data-library-item");
    if (id) {
      const rect = dragLayoutRect(element);
      return inspectLibraryRowPlacement(
        libraryNodeList,
        source,
        id,
        (point.clientY - rect.top) / rect.height,
      );
    }
    if (element.getAttribute("data-library-folder") !== "root") return null;
    try {
      const row = libraryNodeList.find((row) => row.id === source);
      if (row?.parentId === null)
        return {
          marker: { id: "library-root", zone: "inside" as const },
          reason: messages.dropSamePosition,
        };
      validateLibraryMovement(relocate(libraryNodeList, source, null));
      return { parent: null, before: undefined, marker: null };
    } catch (error) {
      return {
        marker: { id: "library-root", zone: "inside" as const },
        reason: error instanceof Error ? error.message : messages.dropActionRejected,
      };
    }
  }

  const pickup = useRowPickup(!disabled, source, {
    start: (_, point) => {
      origin.current = point;
      const row = surface.current;
      setLibraryDrag(item, row ?? undefined);
      if (row?.getBoundingClientRect) carry.current = createDragCarry(row, point, { className: "library-row-carry" });
    },
    move: (point) => {
      carry.current?.move(point);
      const drop = findDrop(point);
      setLibraryZone(
        drop?.marker
          ? "reason" in drop && drop.reason
            ? { ...drop.marker, reason: drop.reason }
            : drop.marker
          : null,
      );
    },
    end: (point) => {
      // The release point can differ from the last move (or leave the target).
      const drop = findDrop(point);
      origin.current = null;
      cleanCarry();
      finishLibraryDrag();
      if (drop && "parent" in drop)
        void performLibraryMove(source, undefined, drop.parent, drop.before);
    },
    cancel: () => {
      origin.current = null;
      cleanCarry();
      finishLibraryDrag();
    },
  });

  return (
    <div
      ref={surface}
      {...props}
      {...pickup}
      title={disabled ? props.title : $tr(messages.dragToMoveInTheLibrary)}
    >
      {children}
    </div>
  );
}
