"use client";
import type { ReactNode } from "react";
import ActionButton from "./ActionButton";

export type ConfirmationTone = "primary" | "danger" | "warning";

type Props = {
  question: ReactNode;
  details?: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  tone?: ConfirmationTone;
  busy?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** A decision with more than two outcomes keeps its additional actions. */
  alternatives?: ReactNode;
};

/** The first action is always the intended action, at the reading start in either direction. */
export default function ConfirmationContent({
  question,
  details,
  confirmLabel,
  cancelLabel,
  tone = "primary",
  busy = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
  alternatives,
}: Props) {
  return (
    <div className="confirmation-content">
      <p className="confirmation-question">{question}</p>
      {details}
      <div className="confirmation-actions" data-operation-group="">
        <ActionButton
          type="button"
          className={"button " + tone}
          disabled={busy || confirmDisabled}
          onClick={onConfirm}
        >
          {confirmLabel}
        </ActionButton>
        {alternatives}
        <ActionButton type="button" className="button" disabled={busy} onClick={onCancel}>
          {cancelLabel}
        </ActionButton>
      </div>
    </div>
  );
}
