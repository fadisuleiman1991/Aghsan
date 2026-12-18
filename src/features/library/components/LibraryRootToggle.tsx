"use client";
import { useEffect, useRef } from "react";
import { Folder, FolderOpen } from "lucide-react";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";

const holdDelay = 500;
const moveTolerance = 9;

export default function LibraryRootToggle({
  open,
  controls,
  onToggle,
  onExpandAll,
}: {
  open: boolean;
  controls: string;
  onToggle: () => void;
  onExpandAll: () => void;
}) {
  const { $tr } = useWorkspace();
  const press = useRef<{
    id: number;
    x: number;
    y: number;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const skipClick = useRef(false);

  function cancelHold() {
    if (!press.current) return;
    clearTimeout(press.current.timer);
    press.current = null;
  }

  useEffect(() => cancelHold, []);
  const Icon = open ? FolderOpen : Folder;

  return (
    <button
      type="button"
      className="library-root-name"
      aria-expanded={open}
      aria-controls={controls}
      aria-keyshortcuts="Shift+Enter"
      title={$tr(messages.mainLibraryHoldHint)}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        cancelHold();
        skipClick.current = false;
        const id = event.pointerId;
        press.current = {
          id,
          x: event.clientX,
          y: event.clientY,
          timer: setTimeout(() => {
            if (press.current?.id !== id) return;
            skipClick.current = true;
            onExpandAll();
          }, holdDelay),
        };
      }}
      onPointerMove={(event) => {
        const active = press.current;
        if (
          active?.id === event.pointerId &&
          Math.hypot(event.clientX - active.x, event.clientY - active.y) > moveTolerance
        ) {
          skipClick.current = true;
          cancelHold();
        }
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onContextMenu={(event) => {
        if (press.current || skipClick.current) event.preventDefault();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.shiftKey) {
          event.preventDefault();
          cancelHold();
          if (!event.repeat) onExpandAll();
        }
      }}
      onClick={(event) => {
        if (event.detail > 0 && skipClick.current) {
          skipClick.current = false;
          return;
        }
        onToggle();
      }}
    >
      <Icon size={17} aria-hidden="true" />
      {$tr(messages.mainLibrary)}
    </button>
  );
}
