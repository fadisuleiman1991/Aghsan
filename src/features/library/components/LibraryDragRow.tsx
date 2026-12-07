"use client";
import { messages } from "../../../shared/i18n/translations";
import { relocate } from "../../../domain/trees/node-movement";
import { validateLibraryMovement } from "../../../domain/library/library-movement";
import { libraryRowPlacement } from "../library-drop-placement";
import type { ComponentPropsWithoutRef } from "react";
import { useRef } from "react";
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
  const source = item.kind + ":" + item.id;

  function findDrop(point: Point) {
    if (!origin.current || Math.hypot(
      point.clientX - origin.current.clientX,
      point.clientY - origin.current.clientY,
    ) < activationDistance) return null;
    const element = document
      .elementFromPoint(point.clientX, point.clientY)
      ?.closest("[data-library-item], [data-library-folder]");
    if (!element) return null;
    const id = element.getAttribute("data-library-item");
    if (id) {
      const rect = element.getBoundingClientRect();
      return libraryRowPlacement(libraryNodeList, source, id, (point.clientY - rect.top) / rect.height);
    }
    if (element.getAttribute("data-library-folder") !== "root") return null;
    try {
      validateLibraryMovement(relocate(libraryNodeList, source, null));
      return { parent: null, before: undefined, marker: null };
    } catch {
      return null;
    }
  }

  const pickup = useRowPickup(!disabled, source, {
    start: (_, point) => {
      origin.current = point;
      setLibraryDrag(item);
    },
    move: (point) => setLibraryZone(findDrop(point)?.marker ?? null),
    end: (point) => {
      // The release point can differ from the last move (or leave the target).
      const drop = findDrop(point);
      origin.current = null;
      finishLibraryDrag();
      if (drop) void performLibraryMove(source, undefined, drop.parent, drop.before);
    },
    cancel: () => {
      origin.current = null;
      finishLibraryDrag();
    },
  });

  return <div {...props} {...pickup} title={disabled ? props.title : $tr(messages.dragToMoveInTheLibrary)}>{children}</div>;
}
