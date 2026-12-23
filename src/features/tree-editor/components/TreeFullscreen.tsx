"use client";
import { ArrowLeft, Maximize, Minimize } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useWorkspace } from "../../../workspace/context";
import Toast from "../../../shared/ui/Toast";
import { propertyTreeBackLabel } from "../../../domain/properties/property-tree";
import { messages } from "../../../shared/i18n/translations";
import { useTreeKeyboardShortcuts } from "../hooks/useTreeKeyboardShortcuts";
import { useViewFullscreen } from "../hooks/useViewFullscreen";
import TreeViewTabs from "./toolbar/TreeViewTabs";
import CanvasActions from "./toolbar/CanvasActions";
import FullscreenMoreActions from "./toolbar/FullscreenMoreActions";
import { useDirectEntry } from "./DirectEntry";

const phoneViewport = "(max-width: 760px)";
const isPhoneViewport = () => window.matchMedia(phoneViewport).matches;
const isServerPhoneViewport = () => false;
function subscribePhoneViewport(update: () => void) {
  const query = window.matchMedia(phoneViewport);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

const fullscreenOverlaySelector =
  "dialog[open], [data-navigation-region][data-state=open], [role=menu][data-state=open]";

export default function TreeFullscreen({
  children,
  shortcuts = true,
}: {
  children: (control: ReactNode) => ReactNode;
  shortcuts?: boolean;
}) {
  const { $tr, error, notice, setError, setNotice, propertySource, returnToPropertySource, busy } =
    useWorkspace();
  useTreeKeyboardShortcuts(shortcuts);
  const surface = useRef<HTMLDivElement>(null);
  const { fullscreen, toggleFullscreen, exitFullscreen } = useViewFullscreen(surface, "app");
  const toggleButton = useRef<HTMLButtonElement>(null);
  const wasFullscreen = useRef(false);
  const active = Boolean(fullscreen);
  const directEntry = useDirectEntry();
  const phone = useSyncExternalStore(
    subscribePhoneViewport,
    isPhoneViewport,
    isServerPhoneViewport,
  );
  const showHistory = active && phone && directEntry?.active === true;
  useEffect(() => {
    if (!active) {
      if (wasFullscreen.current) toggleButton.current?.focus({ preventScroll: true });
      wasFullscreen.current = false;
      return;
    }
    wasFullscreen.current = true;
    surface.current
      ?.querySelector?.<HTMLElement>(
        ".workspace-fullscreen-toolbar .view-tabs button[aria-pressed=true]",
      )
      ?.focus({ preventScroll: true });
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
          {propertySource && (
            <button
              type="button"
              className="icon-button property-tree-back"
              title={$tr(propertyTreeBackLabel(propertySource))}
              aria-label={$tr(propertyTreeBackLabel(propertySource))}
              disabled={busy}
              onClick={() => {
                exitFullscreen();
                returnToPropertySource();
              }}
            >
              <ArrowLeft size={17} />
            </button>
          )}
          <div className="workspace-fullscreen-context">
            <CanvasActions fullscreen />
          </div>
          <span className="workspace-tools-separator view-tools-separator" aria-hidden="true" />
          <TreeViewTabs compact showHistory={showHistory} />
          <FullscreenMoreActions hideHistory={showHistory} />
          <span
            className="workspace-tools-separator view-tools-separator workspace-fullscreen-exit-separator"
            aria-hidden="true"
          />
          {toggle}
        </div>
      )}
      {fullscreen && (error || notice) && (
        <Toast
          className="workspace-fullscreen-toast"
          focusGroup="header"
          text={error || notice}
          error={!!error}
          onDismiss={() => {
            setError("");
            setNotice("");
          }}
        />
      )}
      {children(fullscreen ? null : toggle)}
    </div>
  );
}
