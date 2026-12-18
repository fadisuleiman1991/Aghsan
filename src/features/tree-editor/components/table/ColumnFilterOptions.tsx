"use client";
import { messages } from "../../../../shared/i18n/translations";
import Dialog, { DialogAdvanced, DialogAdvancedToggle } from "../../../../shared/ui/Dialog";
import { useRef } from "react";
import { Ban, Check } from "lucide-react";
import { allowedOperators, filterActive } from "../../../../domain/filtering/filtering";
import type {
  FilterOperator,
  FilterRule,
  FilterType,
} from "../../../../domain/filtering/filtering";
import { usePreferences } from "../../../preferences/preferences";
import { FilterValueInput } from "../toolbar/FilterControl";

const operators: Record<FilterOperator, [string, string]> = {
  contains: ["∋", messages.contains],
  equals: ["=", messages.equals],
  startsWith: ["^…", messages.startsWith],
  endsWith: ["…$", messages.endsWith],
  wholeWord: ["[w]", messages.wholeWord],
  regex: [".*", messages.regularExpression],
  gt: [">", messages.greaterThan],
  gte: ["≥", messages.greaterThanOrEqualTo],
  lt: ["<", messages.lessThan],
  lte: ["≤", messages.lessThanOrEqualTo],
  empty: ["∅", messages.noValue],
  notEmpty: ["≠∅", messages.hasAValue],
};

export default function ColumnFilterOptions({
  rule,
  type,
  label,
  options,
  optionLabels,
  onChange,
  children,
  focusPartner = false,
  advancedContent,
  advancedActive = false,
}: {
  focusPartner?: boolean;
  advancedContent?: React.ReactNode;
  advancedActive?: boolean;
  children?: React.ReactNode;
  rule: FilterRule;
  type: FilterType;
  label: string;
  options: string[];
  optionLabels?: Record<string, string>;
  onChange: (rule: FilterRule) => void;
}) {
  const { t: $tr } = usePreferences();
  const dialog = useRef<HTMLDialogElement>(null);
  const textType = type !== "number" && type !== "select";
  const modeName = $tr(
    rule.exclude ? messages.excludeMatchingValues : messages.includeMatchingValues,
  );
  const caseName = $tr(messages.caseSensitive);
  const summary = [
    $tr(messages.filterOptions) + " " + label,
    $tr(operators[rule.operator][1]),
    modeName,
    ...(textType ? [rule.caseSensitive ? caseName : $tr(messages.caseInsensitive)] : []),
    ...(advancedActive ? [$tr(messages.logicFilterActive)] : []),
  ].join(" · ");
  const ModeIcon = rule.exclude ? Ban : Check;
  return (
    <>
      <button
        type="button"
        className={
          "column-filter-options" + (filterActive(rule) || advancedActive ? " active" : "")
        }
        data-focus-pair-options={focusPartner ? "" : undefined}
        aria-label={summary}
        title={summary}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <span dir="ltr">{operators[rule.operator][0]}</span>
        <ModeIcon size={13} />
        {textType && <span dir="ltr">{rule.caseSensitive ? "Aa" : "aa"}</span>}
      </button>
      <Dialog
        expandable={!!advancedContent}
        ref={dialog}
        className="bulk-dialog column-filter-dialog"
        aria-label={$tr(messages.filterOptions) + " " + label}
        title={$tr(messages.filterOptions) + " · " + label}
      >
        {children}
        <label>
          {label}
          <FilterValueInput
            rule={rule}
            type={type}
            options={options}
            optionLabels={optionLabels}
            label={$tr(messages.filter) + label}
            onChange={onChange}
          />
        </label>
        {type !== "select" && (
          <fieldset className="filter-symbol-group">
            <legend>{$tr(messages.comparison)}</legend>
            <div className="filter-symbols">
              {allowedOperators(type).map((operator) => (
                <button
                  key={operator}
                  type="button"
                  dir="ltr"
                  aria-label={$tr(operators[operator][1])}
                  title={$tr(operators[operator][1])}
                  aria-pressed={rule.operator === operator}
                  onClick={() => onChange({ ...rule, operator })}
                >
                  {operators[operator][0]}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {type !== "select" && (
          <fieldset className="filter-symbol-group">
            <legend>{$tr(messages.matchMode)}</legend>
            <div className="filter-symbols">
              <button
                type="button"
                aria-label={$tr(messages.includeMatchingValues)}
                title={$tr(messages.includeMatchingValues)}
                aria-pressed={!rule.exclude}
                onClick={() => onChange({ ...rule, exclude: false })}
              >
                <Check size={19} />
              </button>
              <button
                type="button"
                aria-label={$tr(messages.excludeMatchingValues)}
                title={$tr(messages.excludeMatchingValues)}
                aria-pressed={rule.exclude}
                onClick={() => onChange({ ...rule, exclude: true })}
              >
                <Ban size={19} />
              </button>
            </div>
          </fieldset>
        )}
        {type !== "select" && (
          <p className="filter-current-selection">
            {$tr(operators[rule.operator][1])} · {modeName}
            {textType && rule.caseSensitive ? " · " + caseName : ""}
          </p>
        )}
        {rule.operator === "regex" && (
          <p className="action-hint">{$tr(messages.patternExampleJavaPython)}</p>
        )}
        {textType && (
          <fieldset className="filter-symbol-group">
            <legend>{caseName}</legend>
            <div className="filter-symbols">
              <button
                type="button"
                dir="ltr"
                aria-label={$tr(messages.caseInsensitive)}
                title={$tr(messages.caseInsensitive)}
                aria-pressed={!rule.caseSensitive}
                onClick={() => onChange({ ...rule, caseSensitive: false })}
              >
                aa
              </button>
              <button
                type="button"
                dir="ltr"
                aria-label={caseName}
                title={caseName}
                aria-pressed={rule.caseSensitive}
                onClick={() => onChange({ ...rule, caseSensitive: true })}
              >
                Aa
              </button>
            </div>
          </fieldset>
        )}
        {advancedContent && (
          <>
            <DialogAdvancedToggle />
            <DialogAdvanced>{advancedContent}</DialogAdvanced>
          </>
        )}
      </Dialog>
    </>
  );
}
