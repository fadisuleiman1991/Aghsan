"use client";

import { useId, useRef } from "react";
import { messages } from "../i18n/translations";
import ActionButton from "./ActionButton";

export default function FileField({ label, fileName, onSelect, accept, disabled, t }: {
  label: string;
  fileName?: string;
  onSelect: (file: File) => void;
  accept?: string;
  disabled?: boolean;
  t: (message: string) => string;
}) {
  const statusId = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="file-field">
      <input ref={input} type="file" hidden accept={accept} disabled={disabled}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) onSelect(file);
        }}
      />
      <ActionButton className="button" disabled={disabled} aria-label={label}
        aria-describedby={statusId} onClick={() => input.current?.click()}>
        {t(messages.chooseFile)}
      </ActionButton>
      <span className="file-field-status" id={statusId} role="status">
        {fileName ? <bdi>{fileName}</bdi> : t(messages.noFileSelected)}
      </span>
    </div>
  );
}
