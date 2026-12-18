"use client";
import type { Ref } from "react";
import { messages } from "../../../../shared/i18n/translations";
import MultiSelectFilter, { type ValueOrderControl } from "./MultiSelectFilter";
import type { FilterRule, FilterType } from "../../../../domain/filtering/filtering";
import { usePreferences } from "../../../preferences/preferences";

export function FilterValueInput({
  rule,
  type,
  options,
  optionLabels,
  label,
  onChange,
  swatches,
  inputRef,
  valueOrder,
}: {
  swatches?: boolean;
  valueOrder?: ValueOrderControl;
  inputRef?: Ref<HTMLInputElement>;
  rule: FilterRule;
  type: FilterType;
  options: string[];
  optionLabels?: Record<string, string>;
  label: string;
  onChange: (r: FilterRule) => void;
}) {
  const { t: $tr } = usePreferences();
  const disabled = rule.operator === "empty" || rule.operator === "notEmpty";
  return type === "select" ? (
    <MultiSelectFilter
      rule={rule}
      options={options}
      optionLabels={optionLabels}
      label={label}
      onChange={onChange}
      swatches={swatches}
      valueOrder={valueOrder}
    />
  ) : (
    <input
      ref={inputRef}
      aria-label={label}
      disabled={disabled}
      type={type === "number" ? "number" : "text"}
      step={type === "number" ? "any" : undefined}
      placeholder={$tr(messages.filter2)}
      value={rule.value}
      onChange={(e) => onChange({ ...rule, value: e.target.value })}
    />
  );
}
