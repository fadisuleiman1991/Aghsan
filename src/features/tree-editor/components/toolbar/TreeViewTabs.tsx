"use client";
import { managedShortcutProps, shortcutControlProps, viewShortcut } from "../../editor-shortcuts";
import { GalleryHorizontal, LayoutGrid, Network, Redo2, Table2, Undo2 } from "lucide-react";
import { useManagementConfig } from "../../../app-management/useManagementConfig";
import { viewTabNames } from "../../../app-management/catalog";
import { useWorkspace } from "../../../../workspace/context";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ViewTab } from "../../../../shared/preferences/management-config";
import { ViewFormatDialog } from "./ViewFormatControl";
import TaskStageFormatControl from "../tasks/TaskStageFormatControl";
import { useInterfaceProfile } from "../../../preferences/hooks/useInterfaceProfile";
import { messages } from "../../../../shared/i18n/translations";
import { useTreeCommandActions, useTreeViewCommand } from "../../hooks/useTreeCommandActions";

const viewIcons = { tree: Network, table: Table2, grid: LayoutGrid, slides: GalleryHorizontal };
const historyIcons = { undo: Undo2, redo: Redo2 } as const;

export default function TreeViewTabs({
  compact = false,
  showHistory = false,
}: {
  compact?: boolean;
  showHistory?: boolean;
}) {
  const { $tr, view, setView, tree, taskBoard } = useWorkspace();
  const { shows } = useInterfaceProfile();
  const canFormat = shows("formatting");
  const [dialog, setDialog] = useState<ViewTab | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const close = () => setDialog(null);
  function openSettings(id: ViewTab) {
    if (!canFormat || (id !== view && setView(id) === false)) return;
    setDialog(id);
  }
  const chooseView = useTreeViewCommand();
  const commands = useTreeCommandActions();
  const { config } = useManagementConfig();
  // Wait for the target view so table columns and the task-board context are
  // derived for that view. Lift the dialog out of the compact toolbar, while
  // keeping it inside a native fullscreen workspace when one is active.
  const settings = dialog && view === dialog && (dialog === "grid" && taskBoard
    ? <TaskStageFormatControl key={tree?.id} dialogOnly onClose={close} />
    : <ViewFormatDialog open mode={dialog} onClose={close} />);
  const workspace = settings ? tabs.current?.closest(".tree-workspace") : null;
  return (
    <>
      <div ref={tabs} className="view-tabs" data-focus-group="views">
        {config.viewTabs.map((id) => {
          if (showHistory && (id === "grid" || id === "slides")) return null;
          return (
            <ViewTabButton key={id} id={id} name={$tr(viewTabNames[id])} compact={compact}
              active={view === id} shortcut={shortcutControlProps($tr(viewTabNames[id]), viewShortcut[id], config.shortcuts)}
              onChoose={() => chooseView(id)} onSettings={canFormat ? () => openSettings(id) : undefined}
              settingsHint={$tr(messages.viewTabSettingsGesture)}
            />
          );
        })}
        {showHistory &&
          (["undo", "redo"] as const).map((id) => {
            const label = $tr(messages[id]);
            const Icon = historyIcons[id];
            return (
              <button
                key={id}
                type="button"
                aria-label={label}
                {...managedShortcutProps(label, id, config.shortcuts)}
                disabled={commands[id].disabled}
                onClick={commands[id].run}
              >
                <Icon size={16} aria-hidden="true" />
              </button>
            );
          })}
      </div>
      {workspace && settings ? createPortal(settings, workspace) : settings}
    </>
  );
}

const holdDuration = 480;
const doubleClickWindow = 500;
type Press = { id: number; x: number; y: number };

function ignoreHeldRelease(doc: Document | undefined, point: Press) {
  if (!doc?.addEventListener) return;
  let expire: ReturnType<typeof setTimeout> | undefined;
  function clear() {
    clearTimeout(expire);
    doc?.removeEventListener("pointerdown", clear, true);
    doc?.removeEventListener("pointerup", end, true);
    doc?.removeEventListener("pointercancel", end, true);
    doc?.removeEventListener("click", click, true);
  }
  function end(event: PointerEvent) {
    if (event.pointerId === point.id) {
      clearTimeout(expire);
      expire = setTimeout(clear, 600);
    }
  }
  function click(event: MouseEvent) {
    if (event.detail > 0 && Math.hypot(event.clientX - point.x, event.clientY - point.y) < 24) {
      event.preventDefault();
      event.stopImmediatePropagation();
      clear();
    }
  }
  doc.addEventListener("pointerdown", clear, true);
  doc.addEventListener("pointerup", end, true);
  doc.addEventListener("pointercancel", end, true);
  doc.addEventListener("click", click, true);
  expire = setTimeout(clear, 15000);
}

function ViewTabButton({ id, name, compact, active, shortcut, onChoose, onSettings, settingsHint }: {
  id: ViewTab; name: string; compact: boolean; active: boolean;
  shortcut: ReturnType<typeof shortcutControlProps>;
  onChoose: () => void; onSettings?: () => void; settingsHint: string;
}) {
  const pointer = useRef("");
  const press = useRef<Press | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestSettings = useRef(onSettings);
  latestSettings.current = onSettings;
  const suppressClick = useRef(false);
  const singleClick = useRef<ReturnType<typeof setTimeout> | null>(null);
  const Icon = viewIcons[id];
  const stopPending = () => {
    if (singleClick.current !== null) clearTimeout(singleClick.current);
    singleClick.current = null;
  };
  const stopHold = () => {
    if (holdTimer.current !== null) clearTimeout(holdTimer.current);
    holdTimer.current = null;
    press.current = null;
  };
  useEffect(() => () => { stopPending(); stopHold(); }, []);

  return (
    <button
      type="button"
      data-layout-view={id}
      data-view-settings-gesture={onSettings ? "" : undefined}
      aria-label={name}
      {...shortcut}
      title={onSettings ? (shortcut.title ?? name) + " · " + settingsHint : shortcut.title}
      aria-pressed={active}
      className={active ? "active" : ""}
      onPointerDown={(event) => {
        stopHold();
        suppressClick.current = false;
        pointer.current = event.pointerType;
        if (!onSettings || !event.isPrimary || event.pointerType === "mouse" || event.button !== 0) return;
        const point = { id: event.pointerId, x: event.clientX, y: event.clientY };
        const doc = event.currentTarget?.ownerDocument;
        press.current = point;
        holdTimer.current = setTimeout(() => {
          if (press.current !== point || !latestSettings.current) return;
          stopHold();
          stopPending();
          suppressClick.current = true;
          // The release can land on the newly opened dialog's backdrop.
          ignoreHeldRelease(doc, point);
          latestSettings.current();
        }, holdDuration);
      }}
      onPointerMove={(event) => {
        const start = press.current;
        if (start?.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 8) {
          stopHold();
          suppressClick.current = true;
        }
      }}
      onPointerLeave={stopHold}
      onPointerCancel={() => { stopHold(); suppressClick.current = true; }}
      onContextMenu={(event) => { if (press.current || suppressClick.current) event.preventDefault(); }}
      onPointerUp={stopHold}
      onKeyDown={(event) => {
        if (onSettings && event.altKey && event.key === "Enter") {
          event.preventDefault();
          stopPending();
          onSettings();
        }
      }}
      onClick={(event) => {
        if (event?.detail && suppressClick.current) {
          event.preventDefault();
          suppressClick.current = false;
          return;
        }
        if (onSettings && event?.detail > 1 && (!pointer.current || pointer.current === "mouse")) {
          stopPending();
          return;
        }
        // Switching to another view is immediate. Only a re-selected card tab's
        // flip is deferred, so a desktop double-click never flips that card.
        if (!onSettings || !event?.detail || (pointer.current && pointer.current !== "mouse")
          || !active || (id !== "grid" && id !== "slides")) {
          stopPending();
          onChoose();
          return;
        }
        stopPending();
        singleClick.current = setTimeout(() => {
          singleClick.current = null;
          onChoose();
        }, doubleClickWindow);
      }}
      onDoubleClick={(event) => {
        if (!onSettings || (pointer.current && pointer.current !== "mouse")) return;
        event.preventDefault();
        stopPending();
        onSettings();
      }}
    >
      <Icon size={16} aria-hidden="true" />
      {!compact && <span>{name}</span>}
    </button>
  );
}
