"use client";

import { useId, useRef } from "react";
import { messages } from "../i18n/translations";
import ActionButton from "./ActionButton";

export default function FileField({
  label,
  fileName,
  onSelect,
  accept,
  disabled,
  t,
  hasFile = false,
}: {
  label: string;
  fileName?: string;
  hasFile?: boolean;
  onSelect: (file: File) => void;
  accept?: string;
  disabled?: boolean;
  t: (message: string) => string;
}) {
  const statusId = useId();
  const input = useRef<HTMLInputElement>(null);
  const caption = t(hasFile ? messages.bulkReplaceAttachment : messages.chooseFile);
  return (
    <div className="file-field">
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        disabled={disabled}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) onSelect(file);
        }}
      />
      <ActionButton
        className="button file-field-button"
        disabled={disabled}
        aria-label={caption + ": " + label}
        aria-describedby={statusId}
        onClick={() => input.current?.click()}
      >
        {caption}
      </ActionButton>
      <span className="file-field-status" id={statusId} role="status">
        {fileName ? (
          <bdi>{fileName}</bdi>
        ) : (
          t(hasFile ? messages.fileAttached : messages.noFileSelected)
        )}
      </span>
    </div>
  );
}
