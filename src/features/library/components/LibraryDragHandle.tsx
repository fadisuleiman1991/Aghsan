"use client";
import { messages } from "../../../shared/i18n/translations";
import { relocate } from "../../../domain/trees/node-movement";
import { validateLibraryMovement } from "../../../domain/library/library-movement";
import { children as nodeChildren } from "../../../domain/trees/model";
import type { ReactNode } from "react";
import { useRef } from "react";
import type { LibraryDrag } from "../library-drag";
import { useLibraryState } from "../../../workspace/context";
import { useTouchPickup } from "../../../shared/ui/hooks/useTouchPickup";

type Point = { clientX: number; clientY: number };
const activationDistance = 12;

/** Scrolling is native until a stationary hold on the icon arms a pickup. */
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
    setLibraryDrag,
    finishLibraryDrag,
    performLibraryMove,
    setLibraryZone,
    libraryNodeList,
  } = useLibraryState();
  const surface = useRef<HTMLSpanElement>(null);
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
    const id = element?.getAttribute("data-library-item");
    const target = id && libraryNodeList.find((node) => node.id === id);
    if (!element || id === source || (id && !target)) return null;

    let parent: string | null = null;
    let before: string | undefined;
    let marker: Parameters<typeof setLibraryZone>[0] = null;
    if (target) {
      const rect = element.getBoundingClientRect();
      if (!rect.height) return null;
      const fraction = (point.clientY - rect.top) / rect.height;
      const zone = fraction < .25 ? "before" : fraction > .75 ? "after" : "inside";
      parent = zone === "inside" ? target.id : target.parentId;
      if (zone === "before") before = target.id;
      if (zone === "after") {
        const siblings = nodeChildren(libraryNodeList, parent).filter((node) => node.id !== source);
        before = siblings[siblings.findIndex((node) => node.id === target.id) + 1]?.id;
      }
      marker = { id: target.id, zone };
    } else if (element.getAttribute("data-library-folder") !== "root") {
      return null;
    }
    try {
      validateLibraryMovement(relocate(libraryNodeList, source, parent, before));
      return { parent, before, marker };
    } catch {
      return null;
    }
  }

  const { active, suppressClick } = useTouchPickup(surface, !disabled, source, {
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
  }, undefined, { allowButtonAncestor: true, holdMs: 450 });

  return (
    <span
      ref={surface}
      className={"library-drag-surface" + (disabled ? " disabled" : "")}
      data-library-pickup={active || undefined}
      aria-label={disabled ? undefined : $tr(messages.dragToMoveInTheLibrary)}
      title={disabled ? undefined : $tr(messages.dragToMoveInTheLibrary)}
      onClick={(event) => {
        if (!suppressClick.current) return;
        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
      }}
    >
      {children}
    </span>
  );
}
