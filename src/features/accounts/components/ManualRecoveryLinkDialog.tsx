"use client";
import { Copy } from "lucide-react";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import Dialog, { DialogChildLayer } from "../../../shared/ui/Dialog";

export type ManualRecoveryDisclosure = { recoveryLink?: string; expires?: number };
export default function ManualRecoveryLinkDialog({
  disclosure,
  translate,
  onClose,
}: {
  disclosure: ManualRecoveryDisclosure;
  translate: (message: string) => string;
  onClose: () => void;
}) {
  const layer = useContext(DialogChildLayer);
  const setChildActive = layer?.setActive;
  const input = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState("");
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const { recoveryLink, expires } = disclosure;
  useLayoutEffect(() => {
    if (!setChildActive) return;
    setChildActive(true);
    return () => setChildActive(false);
  }, [setChildActive]);
  useEffect(() => {
    if (!expires || !recoveryLink) return;
    input.current?.focus();
    input.current?.select();
    const timeout = setTimeout(() => onCloseRef.current(), Math.max(0, expires - Date.now()));
    return () => clearTimeout(timeout);
  }, [expires, recoveryLink]);

  async function copy() {
    if (!recoveryLink || !expires || expires <= Date.now()) return onClose();
    try {
      await navigator.clipboard.writeText(recoveryLink);
      setFeedback(messages.adminRecoveryManualCopied);
    } catch {
      input.current?.focus();
      input.current?.select();
      setFeedback(messages.treeLinkCopyManually);
    }
  }

  const dialog = (
    <Dialog
      open={!layer || layer.active}
      className="modal"
      title={translate(messages.adminRecoveryLink)}
      busy={!recoveryLink}
      onCloseRequest={onClose}
    >
      <div className="account-recovery-form" aria-busy={!recoveryLink}>
        {recoveryLink ? (
          <>
            <p>{translate(messages.adminRecoveryManualNote)}</p>
            <label>
              <span>{translate(messages.adminRecoveryLink)}</span>
              <input
                ref={input}
                type="text"
                inputMode="url"
                autoComplete="off"
                dir="ltr"
                readOnly
                value={recoveryLink}
                onFocus={(event) => event.currentTarget.select()}
              />
            </label>
            <div className="account-recovery-actions">
              <ActionButton type="button" className="button primary" onClick={() => void copy()}>
                <Copy size={16} aria-hidden="true" />
                {translate(messages.adminRecoveryCopyLink)}
              </ActionButton>
            </div>
            <p role="status" hidden={!feedback}>
              {feedback ? translate(feedback) : ""}
            </p>
          </>
        ) : (
          <p role="status">{translate(messages.adminRecoveryCreatingLink)}</p>
        )}
      </div>
    </Dialog>
  );
  return layer ? layer.host && createPortal(dialog, layer.host) : dialog;
}
