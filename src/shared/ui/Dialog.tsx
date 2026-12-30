"use client";
import { handleFieldEscape } from "./focus-field-exit";
import { useSpatialFocus } from "./spatial-focus";
import { useOperationKeys } from "./operation-key-navigation";
import { messages } from "../i18n/translations";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ComponentPropsWithoutRef, ReactNode, Ref, RefObject } from "react";
import { X, LoaderCircle, ChevronDown, ChevronUp } from "lucide-react";
import { usePreferences } from "../../features/preferences/preferences";
import {
  forgetDialogFilePicker,
  hasDialogFilePicker,
  trackDialogFilePickers,
} from "./dialog-file-picker";

export type DialogDesktopWidth = "comfortable" | "spacious";

type Props = Omit<ComponentPropsWithoutRef<"dialog">, "title" | "open"> & {
  ref?: Ref<HTMLDialogElement>;
  title: ReactNode;
  headingActions?: ReactNode;
  desktopWidth?: DialogDesktopWidth;
  footer?: ReactNode;
  open?: boolean;
  navigationKey?: string;
  onCloseRequest?: () => void;
  closeLabel?: string;
  dismissible?: boolean;
  dismissOnBackdrop?: boolean;
  busy?: boolean;
  allowChild?: boolean;
  keyboardGroups?: readonly string[];
  expandable?: boolean;
  viewKey?: string;
  viewStore?: DialogViewStore;
};
export const DialogHeadingSlot = createContext<HTMLElement | null>(null);
export const DialogChildLayer = createContext<{
  host: HTMLElement | null;
  active: boolean;
  setActive: (active: boolean) => void;
} | null>(null);

type DialogView = { scroll: number };
export type DialogViewStore = Map<string, DialogView>;

type AdvancedLayout = {
  expanded: boolean;
  controls: string;
  busy: boolean;
  reveal: (anchor?: HTMLElement) => void;
  collapse: () => void;
};
const AdvancedLayoutContext = createContext<AdvancedLayout | null>(null);
export function useDialogAdvanced() {
  return useContext(AdvancedLayoutContext);
}

export function DialogAdvancedToggle({ labelSuffix }: { labelSuffix?: string } = {}) {
  const panel = useDialogAdvanced();
  const { t } = usePreferences();
  if (!panel) return null;
  return (
    <DialogDisclosureToggle expanded={panel.expanded} controls={panel.controls} disabled={panel.busy}
      data-dialog-advanced-toggle=""
      onClick={(event) => panel.expanded ? panel.collapse() : panel.reveal(event.currentTarget)}>
      {t(panel.expanded ? messages.dialogHideAdvancedSettings : messages.dialogAdvancedSettings)}
      {labelSuffix ? " (" + labelSuffix + ")" : ""}
    </DialogDisclosureToggle>
  );
}

export function DialogDisclosureToggle({
  expanded, controls, children, ...props
}: ComponentPropsWithoutRef<"button"> & { expanded: boolean; controls: string }) {
  const Chevron = expanded ? ChevronUp : ChevronDown;
  return (
    <button {...props} type="button" className="dialog-advanced-toggle"
      aria-expanded={expanded} aria-controls={controls}>
      <Chevron size={16} aria-hidden="true" />
      <span>{children}</span>
    </button>
  );
}

export function revealDialogSection(body: HTMLElement, anchor: HTMLElement) {
  const bounds = body.getBoundingClientRect();
  const toggle = anchor.getBoundingClientRect();
  if (body.scrollHeight > body.clientHeight && bounds.bottom - toggle.bottom < 64)
    body.scrollTop += toggle.top - bounds.top - 8;
}

// Keeping the fields mounted preserves entered values when a section is
// folded. Disabled fieldsets do not take part in native form validation.
export function DialogAdvanced({
  children,
  revealWhen = false,
}: {
  children: ReactNode;
  revealWhen?: boolean;
}) {
  const layout = useDialogAdvanced();
  const reveal = layout?.reveal;
  useEffect(() => {
    if (revealWhen) reveal?.();
  }, [revealWhen, reveal]);
  if (!layout) return children;
  return (
    <fieldset
      className="dialog-advanced-section"
      hidden={!layout.expanded}
      disabled={!layout.expanded}
    >
      {children}
    </fieldset>
  );
}

const suspenders = new WeakMap<HTMLDialogElement, () => () => void>();

export function suspendCallerDialog(doc: Document, caller?: HTMLElement) {
  const parent = (caller ?? doc.activeElement)?.closest<HTMLDialogElement>("dialog[open]");
  return parent ? suspenders.get(parent)?.() : undefined;
}

/** Native modal: focus trapping/return, Escape and one header/body layout. */
export default function Dialog({
  ref,
  title,
  headingActions,
  desktopWidth,
  footer,
  open,
  navigationKey,
  onCloseRequest,
  closeLabel,
  dismissible = true,
  dismissOnBackdrop = true,
  busy = false,
  allowChild = false,
  keyboardGroups,
  expandable = false,
  viewKey,
  viewStore,
  style,
  className = "",
  children,
  onCancel,
  onClose,
  onClick,
  onKeyDown,
  ...props
}: Props) {
  const local = useRef<HTMLDialogElement>(null);
  useOperationKeys(local, true, !keyboardGroups);
  useSpatialFocus(local, keyboardGroups, true);
  const componentCloseEvents = useRef(0);
  const suspended = useRef(false);
  const [childHost, setChildHost] = useState<HTMLDivElement | null>(null);
  const [childActive, setChildActive] = useState(false);
  const resume = useRef<{
    focus: HTMLElement | null;
    body: HTMLElement | null;
    scroll: number;
  } | null>(null);

  function closeFromComponent(node: HTMLDialogElement) {
    forgetDialogFilePicker(node);
    // close events are queued. Count only closes that actually change the DOM.
    if (node.open) componentCloseEvents.current++;
    node.close();
  }
  const titleId = useId();
  const bodyId = useId();
  const layoutKey = viewKey ?? navigationKey ?? (typeof title === "string" ? title : "");
  const isolated = useRef<DialogViewStore>(new Map());
  const views = viewStore ?? isolated.current;
  const bodyRef = useRef<HTMLDivElement>(null);
  const revealAnchor = useRef<HTMLElement | undefined>(undefined);
  const [, updateView] = useState(0);
  const advancedView = views.get(layoutKey);
  const expanded = expandable && open !== false && !!advancedView;
  const revealAdvanced = useCallback(
    (anchor?: HTMLElement) => {
      if (views.has(layoutKey)) return;
      if (views.size >= 32) views.delete(views.keys().next().value!);
      views.set(layoutKey, { scroll: bodyRef.current?.scrollTop ?? 0 });
      revealAnchor.current = anchor;
      updateView((n) => n + 1);
    },
    [layoutKey, views],
  );
  const collapseAdvanced = useCallback(() => {
    if (views.delete(layoutKey)) updateView((n) => n + 1);
  }, [layoutKey, views]);
  useEffect(() => {
    if (open === false) collapseAdvanced();
  }, [open, collapseAdvanced]);
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const anchor = revealAnchor.current;
    revealAnchor.current = undefined;
    if (!expanded || !body) return;
    if (anchor?.isConnected) {
      // Let the dialog grow with its content. When the viewport caps its
      // height, reveal the start of the new section in the body scroll area.
      revealDialogSection(body, anchor);
      if (advancedView) advancedView.scroll = body.scrollTop;
    } else if (advancedView) body.scrollTop = advancedView.scroll;
  }, [expanded, layoutKey, advancedView]);
  const [headingSlot, setHeadingSlot] = useState<HTMLSpanElement | null>(null);
  const { t } = usePreferences();
  const bind = (node: HTMLDialogElement | null) => {
    local.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) (ref as RefObject<HTMLDialogElement | null>).current = node;
  };
  useEffect(() => {
    const node = local.current;
    if (!node?.ownerDocument) return;
    const stop = trackDialogFilePickers(node.ownerDocument);
    return () => {
      forgetDialogFilePicker(node);
      stop();
    };
  }, []);
  useLayoutEffect(() => {
    const node = local.current;
    if (!node?.ownerDocument) return;
    suspenders.set(node, () => {
      const field = node.ownerDocument.activeElement as HTMLElement | null;
      const body = node.querySelector<HTMLElement>(".dialog-body");
      const scroll = body?.scrollTop ?? 0;
      suspended.current = true;
      closeFromComponent(node);
      return () => {
        suspended.current = false;
        if (!node.isConnected || node.open) return;
        node.showModal();
        if (body) body.scrollTop = scroll;
        if (field?.isConnected && node.contains(field)) field.focus({ preventScroll: true });
      };
    });
    return () => {
      suspenders.delete(node);
    };
  }, []);
  useLayoutEffect(() => {
    const node = local.current;
    if (!allowChild || !childActive || !node?.open) return;
    const active = node.ownerDocument?.activeElement as HTMLElement | null;
    const body = node.querySelector<HTMLElement>(".dialog-body");
    resume.current = {
      focus: node.contains(active) ? active : null,
      body,
      scroll: body?.scrollTop ?? 0,
    };
    // Older Android builds close the first open native dialog, so never leave
    // this parent in the top layer behind its child.
    closeFromComponent(node);
  }, [allowChild, childActive]);
  useEffect(() => {
    const node = local.current;
    if (!node || open === undefined || childActive || suspended.current) return;
    if (open && !node.open) {
      node.showModal();
      const prior = resume.current;
      resume.current = null;
      if (prior?.body) prior.body.scrollTop = prior.scroll;
      else if (bodyRef.current && views.get(layoutKey))
        bodyRef.current.scrollTop = views.get(layoutKey)!.scroll;
      if (prior?.focus?.isConnected) prior.focus.focus({ preventScroll: true });
    }
    if (!open && node.open) closeFromComponent(node);
  }, [open, childActive, navigationKey, typeof title === "string" ? title : null]);
  useEffect(() => {
    const node = local.current;
    if (
      open &&
      node?.open &&
      typeof document !== "undefined" &&
      !node.contains(document.activeElement)
    ) {
      node
        .querySelector<HTMLElement>(
          "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)",
        )
        ?.focus();
    }
  }, [open, navigationKey, typeof title === "string" ? title : null]);
  const close = () => {
    if (!dismissible || busy) return;
    // Explicit close restores browser focus before a controlled dialog unmounts.
    collapseAdvanced();
    if (local.current) closeFromComponent(local.current);
    onCloseRequest?.();
  };
  return (
    <>
      <dialog
        {...props}
        ref={bind}
        data-dialog-desktop-width={desktopWidth}
        data-motion-key={"dialog:" + titleId}
        data-motion-content={typeof title === "string" ? title : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy || undefined}
        className={"app-dialog " + className}
        style={style}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          // Holding Escape should never dismiss a newly restored parent.
          if (e.key !== "Escape" || e.defaultPrevented) return;
          if (e.repeat) {
            e.preventDefault();
            return;
          }
          if (e.target instanceof HTMLElement && e.target.closest("dialog") === e.currentTarget)
            handleFieldEscape(e, e.currentTarget);
        }}
        onCancel={(e) => {
          // File inputs bubble their own cancel event; it is not a dialog cancel.
          if (e.target !== e.currentTarget) return;
          if (hasDialogFilePicker(e.currentTarget)) {
            e.preventDefault();
            return;
          }
          onCancel?.(e);
          if (!e.defaultPrevented) {
            e.preventDefault();
            close();
          }
        }}
        onClose={(e) => {
          if (e.target !== e.currentTarget) return;
          const node = e.currentTarget;
          if (componentCloseEvents.current > 0) {
            componentCloseEvents.current--;
            onClose?.(e);
            return;
          }
          // Older Android builds call dialog.close() directly. Handle that the
          // same as normal dismissal, or restore a dialog that must stay open.
          if (open !== false && !childActive && !node.open && node.isConnected) {
            if (!dismissible || busy || hasDialogFilePicker(node)) {
              node.showModal();
              return;
            }
            collapseAdvanced();
            onCloseRequest?.();
          }
          onClose?.(e);
        }}
        onClick={(e) => {
          onClick?.(e);
          if (dismissOnBackdrop && e.target === e.currentTarget) {
            const r = e.currentTarget.getBoundingClientRect();
            if (e.clientX < r.x || e.clientX > r.right || e.clientY < r.y || e.clientY > r.bottom)
              close();
          }
        }}
      >
        <header
          className="modal-title dialog-header"
          data-focus-group={keyboardGroups ? "dialog-header" : undefined}
        >
          <div className="modal-heading">
            <h2 id={titleId}>{title}</h2>
            {headingActions}
            {busy && (
              <span className="motion-inline-busy" role="status">
                <LoaderCircle size={15} />
                {t(messages.operationInProgress)}
              </span>
            )}
          </div>
          <div className="dialog-header-actions">
            <span ref={setHeadingSlot} className="dialog-heading-slot" />
            {dismissible && (
              <button
                type="button"
                className="icon-button dialog-close"
                aria-label={closeLabel || t(messages.close)}
                title={closeLabel || t(messages.close)}
                disabled={busy}
                onClick={close}
              >
                <X size={18} />
              </button>
            )}
          </div>
        </header>
        <div
          className="dialog-body"
          id={bodyId}
          ref={bodyRef}
          onScroll={(event) => {
            if (advancedView && expanded) advancedView.scroll = event.currentTarget.scrollTop;
          }}
        >
          <DialogHeadingSlot.Provider value={headingSlot}>
            <DialogChildLayer.Provider
              value={
                allowChild
                  ? { host: childHost, active: childActive, setActive: setChildActive }
                  : null
              }
            >
              <AdvancedLayoutContext.Provider
                value={
                  expandable
                    ? {
                        expanded,
                        controls: bodyId,
                        busy,
                        reveal: revealAdvanced,
                        collapse: collapseAdvanced,
                      }
                    : null
                }
              >
                {children}
              </AdvancedLayoutContext.Provider>
            </DialogChildLayer.Provider>
          </DialogHeadingSlot.Provider>
        </div>
        {footer && (
          <footer className="dialog-footer" data-focus-group={keyboardGroups ? "dialog-footer" : undefined}>
            {footer}
          </footer>
        )}
      </dialog>
      {allowChild && <div ref={setChildHost} className="dialog-child-host" />}
    </>
  );
}
