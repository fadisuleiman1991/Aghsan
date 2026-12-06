"use client";
import { messages } from "../i18n/translations";
import { useEffect, useId, useRef } from "react";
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
  onCloseRequest?: () => void;
  closeLabel?: string;
  dismissible?: boolean;
  dismissOnBackdrop?: boolean;
  busy?: boolean;
};
/** Native modal: focus trapping/return, Escape and one header/body layout. */
export default function Dialog({
  ref,
  title,
  headingActions,
  open,
  onCloseRequest,
  closeLabel,
  dismissible = true,
  dismissOnBackdrop = true,
  busy = false,
  className = "",
  children,
  onCancel,
  onClose,
  onClick,
  ...props
}: Props) {
  const local = useRef<HTMLDialogElement>(null);
  const componentCloseEvents = useRef(0);

  function closeFromComponent(node: HTMLDialogElement) {
    forgetDialogFilePicker(node);
    // close events are queued. Count only closes that actually change the DOM.
    if (node.open) componentCloseEvents.current++;
    node.close();
  }
  const titleId = useId();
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
  useEffect(() => {
    const node = local.current;
    if (!node || open === undefined) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) closeFromComponent(node);
  }, [open, typeof title === "string" ? title : null]);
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
  }, [open, typeof title === "string" ? title : null]);
  const close = () => {
    if (!dismissible || busy) return;
    // Explicit close restores browser focus before a controlled dialog unmounts.
    if (local.current) closeFromComponent(local.current);
    onCloseRequest?.();
  };
  return (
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
        if (open !== false && !node.open && node.isConnected) {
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
      <header className="modal-title dialog-header">
        <div className="modal-heading">
          <h2 id={titleId}>{title}</h2>
          {headingActions}
          {busy&&<span className="motion-inline-busy" role="status"><LoaderCircle size={15}/>{t(messages.operationInProgress)}</span>}
        </div>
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
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}
