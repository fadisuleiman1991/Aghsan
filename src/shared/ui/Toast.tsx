"use client";
import { X } from "lucide-react";
import { usePreferences } from "../../features/preferences/preferences";
import { messages } from "../i18n/translations";

export const toastDuration = 5000;

export default function Toast({
  text,
  error = false,
  onDismiss,
  className = "",
  focusGroup,
}: {
  text: string;
  error?: boolean;
  onDismiss: () => void;
  className?: string;
  focusGroup?: string;
}) {
  const { t } = usePreferences();
  return (
    <div
      data-focus-group={focusGroup}
      data-motion-key="toast"
      data-motion-content={text}
      className={"toast" + (error ? " error" : "") + (className ? " " + className : "")}
      role={error ? "alert" : "status"}
    >
      <span>{text}</span>
      <button
        type="button"
        className="icon-button"
        aria-label={t(messages.dismissMessage)}
        onClick={onDismiss}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
