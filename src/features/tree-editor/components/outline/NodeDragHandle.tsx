"use client";
import { isForeignDialogTarget } from "../../../../shared/ui/dialog-event-boundary";
import { useRef, useState } from "react";
import type { ReactNode, DragEvent, RefObject } from "react";
import { useSystemNodeContext } from "../../../app-management/SystemNodeContext";
import { useWorkspace } from "../../../../workspace/context";
import { hitBranchDrag } from "../../movement/branch-drag-hit";
import { useTouchPickup } from "../../../../shared/ui/hooks/useTouchPickup";
/** A card photo is part of the draggable body even when implemented as a
 * preview button. Operational controls and real editable inputs remain
 * independently interactive. */
export function isCardPickupOrigin(target: EventTarget | null) {
  return !(target as Element | null)?.closest?.(
    "input,textarea,select,label,a,summary,[contenteditable=true]," +
    "button:not(.media-image-preview-trigger),[role=button]:not(.studio-card-surface):not(.media-image-preview-trigger)," +
    "audio,video,iframe,[role=slider],.task-check,.card-selection,.card-child-outline",
  );
}
// The existing icon or card heading is the touch surface; no extra grip icon.
export default function NodeDragHandle({
  id,
  children,
  className = "node-drag-surface",
  activation = "move",
  pickupSurface,
  pickupSuppress,
  touchPickup = true,
  nativeDrag = true,
  enabled = true,
}: {
  id: string;
  children: ReactNode;
  className?: string;
  activation?: "move" | "hold";
  pickupSurface?: RefObject<HTMLElement | null>;
  pickupSuppress?: RefObject<boolean>;
  touchPickup?: boolean;
  nativeDrag?: boolean;
  enabled?: boolean;
}) {
  const {
    canEdit,
    favoritesOnly,
    flatShortcutView,
    view,
    startNodeDrag,
    drag,
    drop,
    tree,
    setNodeDropTarget,
    canvasRef,
    trackNodeDrag,
    finishNodeDrag,
  } = useWorkspace();
  const system = useSystemNodeContext();
  const movable =
    enabled && (canEdit || !!system?.movable?.(id)) && !favoritesOnly && !flatShortcutView;
  const gesture = useRef<{
      x: number;
      y: number;
      active: boolean;
      source: string;
    } | null>(null),
    suppress = useRef(false);
  const surface = useRef<HTMLDivElement>(null);
  const [touchPointer, setTouchPointer] = useState(false);
  function updateTarget(point: { clientX: number; clientY: number }) {
    trackNodeDrag(point);
    const element = document.elementFromPoint(point.clientX, point.clientY);
    const navigation = element?.closest<HTMLElement>("[data-slide-direction]");
    document.dispatchEvent(
      new CustomEvent("aghsan-drag-hover", {
        detail: {
          direction:
            navigation && canvasRef.current?.contains(navigation)
              ? Number(navigation.getAttribute("data-slide-direction"))
              : 0,
        },
      }),
    );
    const hit = hitBranchDrag(canvasRef.current, point, view);
    setNodeDropTarget(hit ? { id: hit.id, zone: hit.zone } : null);
  }
  const pickupCallbacks = {
    start(source: string, point: { clientX: number; clientY: number }) {
      setTouchPointer(true);
      startNodeDrag(source, point);
    },
    move: updateTarget,
    end(
      point: { clientX: number; clientY: number },
      event: { preventDefault(): void; stopPropagation(): void },
    ) {
      const hit = hitBranchDrag(canvasRef.current, point, view);
      if (hit && surface.current) {
        // The native listener runs on document; provide the actual canvas surface
        // to the existing drop guard rather than document as currentTarget.
        const adapter = {
          currentTarget: surface.current,
          preventDefault: () => event.preventDefault(),
          stopPropagation: () => event.stopPropagation(),
        };
        drop(
          adapter as unknown as DragEvent,
          tree?.nodes.find((n) => n.id === hit.id) || null,
          hit.zone,
        );
      } else finishNodeDrag();
      document.dispatchEvent(new CustomEvent("aghsan-drag-hover", { detail: { direction: 0 } }));
    },
    cancel: finishNodeDrag,
  };
  const pickup = useTouchPickup(
    pickupSurface || surface,
    movable && touchPickup && activation === "hold",
    id,
    pickupCallbacks,
    pickupSuppress,
    pickupSurface ? {
      // The image or media can stop a bubbling touchstart. Capture at the
      // card itself, but leave short taps and all excluded controls alone.
      captureStart: true,
      allowStart: isCardPickupOrigin,
    } : undefined,
  );
  return (
    <div
      ref={surface}
      draggable={nativeDrag && movable && activation === "hold" && !touchPointer}
      className={
        className +
        (movable ? " touch-node-drag" : "") +
        (activation === "hold" ? " hold-node-drag" : "") +
        (pickup.active ? " touch-pickup-active" : "")
      }
      onClickCapture={(e) => {
        if (isForeignDialogTarget(e.target, e.currentTarget)) return;
        if (suppress.current || pickup.suppressClick.current) {
          pickup.suppressClick.current = false;
          suppress.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onPointerDown={(e) => {
        if (isForeignDialogTarget(e.target, e.currentTarget)) return;
        setTouchPointer(e.pointerType !== "mouse");
        if (
          !movable ||
          activation === "hold" ||
          e.pointerType === "mouse" ||
          (e.target as HTMLElement).closest("input, .task-check, .card-selection, button")
        )
          return;
        gesture.current = {
          x: e.clientX,
          y: e.clientY,
          active: false,
          source: id,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (isForeignDialogTarget(e.target, e.currentTarget)) return;
        const state = gesture.current;
        if (!state) return;
        if (!state.active && Math.hypot(e.clientX - state.x, e.clientY - state.y) < 6) return;
        if (!state.active) {
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.dispatchEvent(
            new CustomEvent("aghsan-node-drag-start", { bubbles: true }),
          );
        }
        if (!state.active) startNodeDrag(state.source, e);
        state.active = true;
        updateTarget(e);
      }}
      onPointerUp={(e) => {
        if (isForeignDialogTarget(e.target, e.currentTarget)) return;
        if (activation === "hold") return;
        const state = gesture.current;
        gesture.current = null;
        suppress.current = !!state?.active;
        if (state?.active) {
          e.stopPropagation();
          const hit = hitBranchDrag(canvasRef.current, e, view);
          if (hit && (view === "tree" || hit.id !== state.source)) {
            drop(e as unknown as DragEvent,
              tree?.nodes.find((n) => n.id === hit.id) || null, hit.zone);
          } else finishNodeDrag();
        }
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={(e) => {
        if (isForeignDialogTarget(e?.target, e?.currentTarget)) return;
        if (activation === "hold") return;
        if (gesture.current?.active) finishNodeDrag();
        gesture.current = null;
      }}
    >
      {children}
    </div>
  );
}
