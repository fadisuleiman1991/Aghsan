"use client";
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type PointerEvent } from "react";
import { PropertyFieldBranch, PropertyFieldBranches } from "./PropertyFieldBranches";
import type { PropertyFieldNode } from "../../features/tree-editor/property-field-tree";
import {
  insertSeparatedTemplateToken,
  insertTemplateText,
} from "../../domain/properties/template-fields";
import RequiredMark from "./RequiredMark";
import { messages } from "../i18n/translations";
import { usePreferences } from "../../features/preferences/preferences";

export type ExpressionInputControls = { insert: (text: string, joiner?: string) => void; preservePointerFocus: () => boolean };
export type ExpressionReference = { key: string; label: string };
export type ExpressionReferenceGroup = { id: string; label: string; fields: PropertyFieldNode<ExpressionReference>[] };

// One palette for card templates, text import/export, and computed defaults.
// A property with its own value and children has an insertion button and a
// separate disclosure; opening a branch never inserts its token.
export function ExpressionReferenceTree({ references, groups, onInsert, preservePointerFocus, disabled, cardPalette = false }: {
  references: readonly ExpressionReference[];
  groups?: readonly ExpressionReferenceGroup[];
  onInsert: (key: string) => void;
  preservePointerFocus?: () => boolean;
  disabled?: boolean;
  cardPalette?: boolean;
}) {
  const { t } = usePreferences();
  const disclosureLabel = (name: string) => t(messages.expandOrCollapse) + ": " + name;
  const keepFocus = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button === 0 && preservePointerFocus?.()) event.preventDefault();
  };
  const button = ({ key, label }: ExpressionReference, name = label) => (
    <button type="button" className="button expression-reference" key={key}
      data-expression-reference={key} data-card-template-property={cardPalette ? key : undefined}
      title={label} disabled={disabled}
      onPointerDown={keepFocus}
      onClick={() => onInsert(key)}>
      <bdi>{name}</bdi>
    </button>
  );
  return groups ? <>{groups.filter(({ fields }) => fields.length > 0).map(({ id, label, fields }) => (
    <section key={id} data-card-template-group={cardPalette ? id : undefined}>
      <PropertyFieldBranch name={label} label={disclosureLabel(label)}
        row={<bdi className="expression-reference-category">{label}</bdi>} defaultOpen onDisclosurePointerDown={keepFocus}>
        <PropertyFieldBranches fields={fields} render={button} disclosureLabel={disclosureLabel} defaultOpen depth={1} onDisclosurePointerDown={keepFocus} />
      </PropertyFieldBranch>
    </section>
  ))}</> : <>{references.map((reference) => button(reference))}</>;
}
type Props = {
  label: string;
  required?: boolean;
  hideVisibleLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  references: ExpressionReference[];
  referenceGroups?: ExpressionReferenceGroup[];
  rows?: number;
  maxLength?: number;
  placeholder?: string;
  className?: string;
  fieldKey?: string;
  referenceJoiner?: string;
  adjacentTokenSeparator?: string;
  referenceGroupLabel?: string;
  onFocus?: () => void;
  direction?: "auto" | "ltr" | "rtl";
};

const ExpressionInput = forwardRef<ExpressionInputControls, Props>(function ExpressionInput(
  {
    label,
    value,
    onChange,
    references,
    referenceGroups,
    rows = 5,
    maxLength,
    placeholder,
    required = false,
    hideVisibleLabel = false,
    className = "",
    fieldKey,
    referenceJoiner,
    adjacentTokenSeparator,
    referenceGroupLabel,
    onFocus,
    direction = "ltr",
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
  function preservePointerFocus() {
    const input = field.current;
    if (!input || input.ownerDocument?.activeElement !== input) return false;
    remember(input);
    return true;
  }
  useImperativeHandle(ref, () => ({ insert, preservePointerFocus }));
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
          hideVisibleLabel ? null : label
        )}
        <textarea
          ref={field}
          aria-label={label}
          aria-required={required || undefined}
          dir={direction}
          data-field-key={fieldKey}
          className={[...new Set(["property-expression-input", ...className.split(/\s+/).filter(Boolean)])].join(" ")}
          value={value}
          placeholder={placeholder}
          rows={rows}
          maxLength={maxLength}
          onFocus={onFocus}
          onSelect={(e) => remember(e.currentTarget)}
          onChange={(e) => {
            if (Number.isInteger(e.target.selectionStart)) remember(e.target);
            onChange(e.target.value);
          }}
        />
      </label>
      {!!references.length && (
        <div
          className="expression-reference-tree"
          role="group"
          aria-label={referenceGroupLabel || t(messages.insertAReferenceIntoTheExpression)}
        >
          <ExpressionReferenceTree references={references} groups={referenceGroups}
            onInsert={(key) => insert("{{" + key + "}}", referenceJoiner, adjacentTokenSeparator)}
            preservePointerFocus={preservePointerFocus} />
        </div>
      )}
    </div>
  );
});
export default ExpressionInput;
