"use client";
import type { ObservedFreeChoice } from "../../../../domain/filtering/mixed-choice-values";
import DatePropertyInput from "../../../../shared/ui/DatePropertyInput";
import { isChoiceFilter, isPresenceOperator } from "../../../../domain/filtering/filtering";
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
  freeChoices,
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
  freeChoices?: () => readonly ObservedFreeChoice[];
  label: string;
  onChange: (r: FilterRule) => void;
}) {
  const { t: $tr } = usePreferences();
  const disabled = isPresenceOperator(rule.operator);
  if(disabled&&!isChoiceFilter(type))return <input ref={inputRef} aria-label={label} disabled type="text"
    value={$tr(rule.operator==="empty"?messages.filterHasNoValue:messages.hasAValue)} readOnly/>;
  return type === "date" ? (
    rule.operator==="range"? <div className="date-range-filter" role="group" aria-label={label}>
      <DatePropertyInput compact label={label+" · "+$tr(messages.filterRangeMinimum)} value={rule.value} t={$tr} onValueChange={value=>onChange({...rule,value})}/>
      <span className="date-range-separator">{$tr(messages.filterRangeTo)}</span>
      <DatePropertyInput compact label={label+" · "+$tr(messages.filterRangeMaximum)} value={rule.upperValue??""} t={$tr} onValueChange={upperValue=>onChange({...rule,upperValue})}/>
    </div>:<DatePropertyInput compact label={label} value={rule.value} disabled={disabled} t={$tr} onValueChange={value=>onChange({...rule,value})}/>
  ) : isChoiceFilter(type) ? (
    <MultiSelectFilter
      rule={rule}
      allowOther={type === "selectText"}
      options={options}
      optionLabels={optionLabels}
      freeChoices={freeChoices}
      label={label}
      onChange={onChange}
      swatches={swatches}
      valueOrder={valueOrder}
    />
  ) : type === "number" && rule.operator === "range" ? (
    <div className="numeric-range-filter" role="group" aria-label={label}>
      <input ref={inputRef} aria-label={label + " · " + $tr(messages.filterRangeMinimum)}
        type="number" step="any" value={rule.value}
        onChange={(e) => onChange({ ...rule, value: e.target.value })} />
      <span>{$tr(messages.filterRangeTo)}</span>
      <input aria-label={label + " · " + $tr(messages.filterRangeMaximum)}
        type="number" step="any" value={rule.upperValue ?? ""}
        onChange={(e) => onChange({ ...rule, upperValue: e.target.value })} />
    </div>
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
