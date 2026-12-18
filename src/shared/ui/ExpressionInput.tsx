"use client";
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from "react";
import {
  insertSeparatedTemplateToken,
  insertTemplateText,
} from "../../domain/properties/template-fields";
import RequiredMark from "./RequiredMark";
import { messages } from "../i18n/translations";
import { usePreferences } from "../../features/preferences/preferences";

export type ExpressionInputControls = { insert: (text: string, joiner?: string) => void };
type Reference = { key: string; label: string };
type Props = {
  label: string;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  references: Reference[];
  rows?: number;
  maxLength?: number;
  placeholder?: string;
  className?: string;
  fieldKey?: string;
  referenceJoiner?: string;
  adjacentTokenSeparator?: string;
  referenceGroupLabel?: string;
};

const ExpressionInput = forwardRef<ExpressionInputControls, Props>(function ExpressionInput(
  {
    label,
    value,
    onChange,
    references,
    rows = 5,
    maxLength,
    placeholder,
    required = false,
    className = "property-expression-input",
    fieldKey,
    referenceJoiner,
    adjacentTokenSeparator,
    referenceGroupLabel,
  },
  ref,
) {
  const { t } = usePreferences();
  const field = useRef<HTMLTextAreaElement>(null);
  const selection = useRef<{ start: number; end: number } | null>(null);
  const pending = useRef<{ value: string; caret: number } | null>(null);
  useLayoutEffect(() => {
    const result = pending.current;
    if (!result) return;
    pending.current = null;
    if (result.value === value) field.current?.setSelectionRange(result.caret, result.caret);
  }, [value]);
  function insert(text: string, joiner?: string, adjacentSeparator?: string) {
    const { start, end } = selection.current || { start: value.length, end: value.length };
    const prefix =
      joiner && start === end && start > 0 && !/\s/.test(value[start - 1]) ? joiner : "";
    const result = adjacentSeparator
      ? insertSeparatedTemplateToken(value, text, adjacentSeparator, start, end)
      : insertTemplateText(value, prefix + text, start, end);
    if (maxLength !== undefined && result.value.length > maxLength) return;
    selection.current = { start: result.caret, end: result.caret };
    if (result.value === value) {
      field.current?.setSelectionRange(result.caret, result.caret);
    } else {
      pending.current = result;
      onChange(result.value);
    }
  }
  useImperativeHandle(ref, () => ({ insert }));
  function remember(field: HTMLTextAreaElement) {
    selection.current = { start: field.selectionStart, end: field.selectionEnd };
  }
  return (
    <div className="property-expression-field">
      <label>
        {required ? (
          <span>
            {label}
            <RequiredMark />
          </span>
        ) : (
          label
        )}
        <textarea
          ref={field}
          aria-label={label}
          aria-required={required || undefined}
          dir="ltr"
          data-field-key={fieldKey}
          className={className}
          value={value}
          placeholder={placeholder}
          rows={rows}
          maxLength={maxLength}
          onSelect={(e) => remember(e.currentTarget)}
          onChange={(e) => {
            if (Number.isInteger(e.target.selectionStart)) remember(e.target);
            onChange(e.target.value);
          }}
        />
      </label>
      {!!references.length && (
        <div
          className="export-actions"
          role="group"
          aria-label={referenceGroupLabel || t(messages.insertAReferenceIntoTheExpression)}
        >
          {references.map(({ key, label }) => (
            <button
              type="button"
              className="button"
              key={key}
              onPointerDown={(event) => {
                if (
                  event.button !== 0 ||
                  !field.current ||
                  field.current.ownerDocument.activeElement !== field.current
                )
                  return;
                remember(field.current);
                // Keep an already-open keyboard, but never activate it on a button tap.
                event.preventDefault();
              }}
              onClick={() => insert("{{" + key + "}}", referenceJoiner, adjacentTokenSeparator)}
            >
              <bdi>{label}</bdi>
            </button>
          ))}
        </div>
      )}
    </div>
  );
});
export default ExpressionInput;
