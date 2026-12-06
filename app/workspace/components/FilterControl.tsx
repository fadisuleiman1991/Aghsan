"use client";
import { messages } from "../../translations";
import MultiSelectFilter from "./MultiSelectFilter";
import type { FilterRule, FilterType } from "../../lib/filtering";
import { usePreferences } from "../../preferences";

export function FilterValueInput({
  rule,
  type,
  options,
  optionLabels,
  label,
  onChange,
  swatches,
}: {
  swatches?: boolean;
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
    />
  ) : (
    <input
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
