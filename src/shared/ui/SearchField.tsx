"use client";
import { useRef, type KeyboardEvent } from "react";
import { Search, X } from "lucide-react";

/** A plain text search box with the app's standard inset icon and clear action.
 * Typed/advanced filtering still belongs to the workspace filter controls. */
export default function SearchField({
  value,
  onValueChange,
  label,
  placeholder = label,
  clearLabel,
  controls,
  className,
  variant = "library",
  maxLength,
  direction,
  type = "text",
  preventSubmit = false,
}: {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  placeholder?: string;
  clearLabel: string;
  controls?: string;
  className?: string;
  variant?: "library" | "workspace";
  maxLength?: number;
  direction?: "auto" | "ltr" | "rtl";
  type?: "text" | "search";
  preventSubmit?: boolean;
}) {
  const field = useRef<HTMLInputElement>(null);
  const prefix = variant === "workspace" ? "workspace-search" : "library-search";
  const rootClass = variant === "workspace" ? prefix + "-field" : prefix;
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (preventSubmit && event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
  }
  return (
    <div className={rootClass + (className ? " " + className : "")} data-has-value={!!value}>
      <Search className={prefix + "-icon"} size={15} aria-hidden="true" />
      <input
        ref={field}
        type={type === "search" ? type : undefined}
        dir={direction}
        aria-label={label}
        aria-controls={controls}
        placeholder={placeholder}
        maxLength={maxLength}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={preventSubmit ? onKeyDown : undefined}
      />
      {value && (
        <button type="button" className={prefix + "-clear"} aria-label={clearLabel} title={clearLabel}
          onClick={() => {
            onValueChange("");
            field.current?.focus();
          }}>
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
