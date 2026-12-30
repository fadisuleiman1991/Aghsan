"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";
import Dialog, { suspendCallerDialog } from "./Dialog";

/** An information action uses the ordinary dialog shell and keeps the caller
 * mounted. Suspending it prevents older WebViews from closing the wrong modal. */
export default function InfoDialogButton({
  title, children, disabled = false, icon = <Info size={18} aria-hidden="true" />,
  buttonClassName = "icon-button transfer-info-button", dialogClassName = "transfer-info-dialog",
  dialogTitle = title, onOpenChange,
}: {
  title: string;
  children: ReactNode;
  disabled?: boolean;
  icon?: ReactNode;
  buttonClassName?: string;
  dialogClassName?: string;
  dialogTitle?: string;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const resume = useRef<(() => void) | undefined>(undefined);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => () => { resume.current?.(); }, []);
  const close = () => {
    setOpen(false);
    onOpenChange?.(false);
    resume.current?.();
    resume.current = undefined;
  };
  return <>
    <button type="button" className={buttonClassName} aria-label={title} title={title}
      aria-haspopup="dialog" disabled={disabled}
      onClick={event => {
        const target = event.currentTarget;
        setHost(target.closest<HTMLElement>("[data-workspace-fullscreen], :fullscreen") ?? target.ownerDocument.body);
        resume.current = suspendCallerDialog(target.ownerDocument, target);
        setOpen(true);
        onOpenChange?.(true);
      }}>
      {icon}
    </button>
    {open && host && createPortal(<Dialog open title={dialogTitle} className={dialogClassName} onCloseRequest={close}>
      {children}
    </Dialog>, host)}
  </>;
}
