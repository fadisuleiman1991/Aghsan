"use client";
import { useEffect, useId, useRef } from "react";
import type {
  ComponentPropsWithoutRef,
  ReactNode,
  Ref,
  RefObject,
} from "react";
import { X, LoaderCircle } from "lucide-react";
import { usePreferences } from "../../../preferences";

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
  onClick,
  ...props
}: Props) {
  const local = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { t } = usePreferences();
  const bind = (node: HTMLDialogElement | null) => {
    local.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) (ref as RefObject<HTMLDialogElement | null>).current = node;
  };
  useEffect(() => {
    const node = local.current;
    if (!node || open === undefined) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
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
    local.current?.close();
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
        onCancel?.(e);
        if (!e.defaultPrevented) {
          e.preventDefault();
          close();
        }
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
          {busy&&<span className="motion-inline-busy" role="status"><LoaderCircle size={15}/>{t("جارٍ تنفيذ العملية…")}</span>}
        </div>
        {dismissible && (
          <button
            type="button"
            className="icon-button dialog-close"
            aria-label={closeLabel || t("إغلاق")}
            title={closeLabel || t("إغلاق")}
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
