"use client";
import { useRef } from "react";
import { Search, X } from "lucide-react";
import { messages } from "../../../shared/i18n/translations";

export default function LibrarySearch({
  value,
  onValueChange,
  t,
  label,
  placeholder,
  clearLabel: localizedClearLabel,
}: {
  value: string;
  onValueChange: (value: string) => void;
  t: (key: string) => string;
  label?: string;
  placeholder?: string;
  clearLabel?: string;
}) {
  const field = useRef<HTMLInputElement>(null);
  const clearLabel = localizedClearLabel ?? t(messages.clearLibrarySearch);
  return (
    <div className="library-search" data-has-value={!!value}>
      <Search className="library-search-icon" size={15} aria-hidden="true" />
      <input
        ref={field}
        aria-label={label ?? t(messages.searchLibrary)}
        placeholder={placeholder ?? label ?? t(messages.searchTheLibrary)}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
      />
      {value && (
        <button
          type="button"
          className="library-search-clear"
          aria-label={clearLabel}
          title={clearLabel}
          onClick={() => {
            onValueChange("");
            field.current?.focus();
          }}
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
