"use client";
import { Pin, PinOff, X } from "lucide-react";
import { usePreferences } from "../../features/preferences/preferences";
import { messages } from "../i18n/translations";

export const toastDuration = 5000;

export default function Toast({
  text,
  error = false,
  onDismiss,
  className = "",
  focusGroup,
  pinned = false,
  onTogglePin,
}: {
  text: string;
  error?: boolean;
  onDismiss: () => void;
  className?: string;
  focusGroup?: string;
  pinned?: boolean;
  onTogglePin?: () => void;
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
      {error && onTogglePin && <button type="button" className="icon-button" aria-pressed={pinned}
        aria-label={t(pinned ? messages.unpinErrorMessage : messages.pinErrorMessage)}
        title={t(pinned ? messages.unpinErrorMessage : messages.pinErrorMessage)} onClick={onTogglePin}>
        {pinned ? <PinOff size={16} aria-hidden="true"/> : <Pin size={16} aria-hidden="true"/>}
      </button>}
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
