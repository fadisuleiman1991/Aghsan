"use client";
import { handleFieldEscape } from "./focus-field-exit";
import { useSpatialFocus } from "./spatial-focus";
import { useOperationKeys } from "./operation-key-navigation";
import { messages } from "../i18n/translations";
import { createContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type {
  ComponentPropsWithoutRef,
  ReactNode,
  Ref,
  RefObject,
} from "react";
import { X, LoaderCircle } from "lucide-react";
import { usePreferences } from "../../features/preferences/preferences";
import { forgetDialogFilePicker, hasDialogFilePicker, trackDialogFilePickers } from "./dialog-file-picker";

type Props = Omit<ComponentPropsWithoutRef<"dialog">, "title" | "open"> & {
  ref?: Ref<HTMLDialogElement>;
  title: ReactNode;
  headingActions?: ReactNode;
  open?: boolean;
  navigationKey?: string;
  onCloseRequest?: () => void;
  closeLabel?: string;
  dismissible?: boolean;
  dismissOnBackdrop?: boolean;
  busy?: boolean;
  allowChild?: boolean;
  keyboardGroups?: readonly string[];
};
export const DialogHeadingSlot = createContext<HTMLElement | null>(null);
export const DialogChildLayer = createContext<{
  host: HTMLElement | null;
  active: boolean;
  setActive: (active: boolean) => void;
} | null>(null);

const suspenders = new WeakMap<HTMLDialogElement, () => () => void>();

export function suspendCallerDialog(doc: Document) {
  const parent = doc.activeElement?.closest<HTMLDialogElement>("dialog[open]");
  return parent ? suspenders.get(parent)?.() : undefined;
}

/** Native modal: focus trapping/return, Escape and one header/body layout. */
export default function Dialog({
  ref,
  title,
  headingActions,
  open,
  navigationKey,
  onCloseRequest,
  closeLabel,
  dismissible = true,
  dismissOnBackdrop = true,
  busy = false,
  allowChild = false,
  keyboardGroups,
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
  const resume = useRef<{ focus: HTMLElement | null; body: HTMLElement | null; scroll: number } | null>(null);

  function closeFromComponent(node: HTMLDialogElement) {
    forgetDialogFilePicker(node);
    // close events are queued. Count only closes that actually change the DOM.
    if (node.open) componentCloseEvents.current++;
    node.close();
  }
  const titleId = useId();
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
    return () => { forgetDialogFilePicker(node); stop(); };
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
    return () => { suspenders.delete(node); };
  }, []);
  useLayoutEffect(() => {
    const node = local.current;
    if (!allowChild || !childActive || !node?.open) return;
    const active = node.ownerDocument?.activeElement as HTMLElement | null;
    const body = node.querySelector<HTMLElement>(".dialog-body");
    resume.current = { focus: node.contains(active) ? active : null, body, scroll: body?.scrollTop ?? 0 };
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
    if (local.current) closeFromComponent(local.current);
    onCloseRequest?.();
  };
  return <>
    <dialog
      {...props}
      ref={bind}
      data-motion-key={"dialog:"+titleId}
      data-motion-content={typeof title==="string"?title:undefined}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-busy={busy || undefined}
      className={"app-dialog " + className}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        // Holding Escape should never dismiss a newly restored parent.
        if (e.key !== "Escape" || e.defaultPrevented) return;
        if (e.repeat) { e.preventDefault(); return; }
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
          onCloseRequest?.();
        }
        onClose?.(e);
      }}
      onClick={(e) => {
        onClick?.(e);
        if (dismissOnBackdrop && e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.x ||
            e.clientX > r.right ||
            e.clientY < r.y ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <header className="modal-title dialog-header" data-focus-group={keyboardGroups ? "dialog-header" : undefined}>
        <div className="modal-heading">
          <h2 id={titleId}>{title}</h2>
          {headingActions}
          {busy&&<span className="motion-inline-busy" role="status"><LoaderCircle size={15}/>{t(messages.operationInProgress)}</span>}
        </div>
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
      </header>
      <div className="dialog-body">
        <DialogHeadingSlot.Provider value={headingSlot}>
          <DialogChildLayer.Provider value={allowChild ? { host: childHost, active: childActive, setActive: setChildActive } : null}>
            {children}
          </DialogChildLayer.Provider>
        </DialogHeadingSlot.Provider>
      </div>
    </dialog>
    {allowChild && <div ref={setChildHost} className="dialog-child-host" />}
  </>;
}
