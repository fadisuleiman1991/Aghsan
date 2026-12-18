"use client";
import { Maximize, Minimize } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { useWorkspace } from "../../../workspace/context";
import Toast, { toastDuration } from "../../../shared/ui/Toast";
import { messages } from "../../../shared/i18n/translations";
import { useTreeKeyboardShortcuts } from "../hooks/useTreeKeyboardShortcuts";
import { useViewFullscreen } from "../hooks/useViewFullscreen";
import TreeViewTabs from "./toolbar/TreeViewTabs";
import CanvasActions from "./toolbar/CanvasActions";
import FullscreenMoreActions from "./toolbar/FullscreenMoreActions";

const fullscreenOverlaySelector =
  "dialog[open], [data-navigation-region][data-state=open], [role=menu][data-state=open]";

export default function TreeFullscreen({
  children,
  shortcuts = true,
}: {
  children: (control: ReactNode) => ReactNode;
  shortcuts?: boolean;
}) {
  const { $tr, error, notice, setError, setNotice } = useWorkspace();
  useTreeKeyboardShortcuts(shortcuts);
  const surface = useRef<HTMLDivElement>(null);
  const { fullscreen, toggleFullscreen, exitFullscreen } = useViewFullscreen(surface, "app");
  const toggleButton = useRef<HTMLButtonElement>(null);
  const wasFullscreen = useRef(false);
  const [hint, setHint] = useState(false);
  const active = Boolean(fullscreen);
  useEffect(() => {
    if (!active) {
      if (wasFullscreen.current) toggleButton.current?.focus({ preventScroll: true });
      wasFullscreen.current = false;
      setHint(false);
      return;
    }
    wasFullscreen.current = true;
    surface.current
      ?.querySelector?.<HTMLElement>(
        ".workspace-fullscreen-toolbar .view-tabs button[aria-pressed=true]",
      )
      ?.focus({ preventScroll: true });
    setHint(true);
    const timer = setTimeout(() => setHint(false), toastDuration);
    return () => clearTimeout(timer);
  }, [active]);

  const handleBodyEscape = useEffectEvent((event: KeyboardEvent) => {
    const doc = surface.current?.ownerDocument;
    if (
      doc &&
      event.target === doc.body &&
      event.key === "Escape" &&
      !event.repeat &&
      !event.defaultPrevented &&
      !doc.querySelector(fullscreenOverlaySelector)
    ) {
      event.preventDefault();
      exitFullscreen();
    }
  });
  useEffect(() => {
    if (!active) return;
    const doc = surface.current?.ownerDocument;
    if (!doc) return;
    const fallback = (event: KeyboardEvent) => handleBodyEscape(event);
    doc.addEventListener("keydown", fallback);
    return () => doc.removeEventListener("keydown", fallback);
  }, [active]);
  const label = $tr(fullscreen ? messages.exitSlideFullscreen : messages.enterViewFullscreen);
  const toggle = (
    <button
      ref={toggleButton}
      type="button"
      className="icon-button workspace-fullscreen-toggle"
      aria-label={label}
      title={label}
      onClick={toggleFullscreen}
    >
      {fullscreen ? (
        <Minimize size={17} aria-hidden="true" />
      ) : (
        <Maximize size={17} aria-hidden="true" />
      )}
    </button>
  );

  return (
    <div
      ref={surface}
      className="tree-workspace"
      data-workspace-fullscreen={fullscreen || undefined}
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" ||
          event.repeat ||
          fullscreen !== "viewport" ||
          event.defaultPrevented ||
          event.currentTarget.ownerDocument.querySelector(fullscreenOverlaySelector)
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        exitFullscreen();
      }}
    >
      {fullscreen && (
        <div className="workspace-fullscreen-toolbar" data-focus-group="view-actions">
          <div className="workspace-fullscreen-context">
            <CanvasActions fullscreen />
          </div>
          <span className="workspace-tools-separator view-tools-separator" aria-hidden="true" />
          <TreeViewTabs compact />
          <FullscreenMoreActions />
          <span
            className="workspace-tools-separator view-tools-separator workspace-fullscreen-exit-separator"
            aria-hidden="true"
          />
          {toggle}
        </div>
      )}
      {fullscreen && (error || notice || hint) && (
        <Toast
          className="workspace-fullscreen-toast"
          focusGroup="header"
          text={error || notice || $tr(messages.fullscreenExitHint)}
          error={!!error}
          onDismiss={() => {
            if (error || notice) {
              setError("");
              setNotice("");
            } else setHint(false);
          }}
        />
      )}
      {children(fullscreen ? null : toggle)}
    </div>
  );
}
