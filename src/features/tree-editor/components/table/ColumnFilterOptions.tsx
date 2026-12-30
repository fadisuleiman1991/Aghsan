"use client";
import { ContextHelpButton, DialogHelpContent } from "../../../../workspace/components/DialogHelp";
import type { ObservedFreeChoice } from "../../../../domain/filtering/mixed-choice-values";
import { isChoiceFilter } from "../../../../domain/filtering/filtering";
import { messages } from "../../../../shared/i18n/translations";
import Dialog, { DialogAdvanced, DialogAdvancedToggle, suspendCallerDialog } from "../../../../shared/ui/Dialog";
import { useRef, useState } from "react";
import { Ban, Check, Info } from "lucide-react";
import { allowedOperators, filterActive, isPresenceOperator } from "../../../../domain/filtering/filtering";
import type {
  FilterOperator,
  FilterRule,
  FilterType,
} from "../../../../domain/filtering/filtering";
import { usePreferences } from "../../../preferences/preferences";
import { useDialogChild } from "../../../../shared/ui/hooks/useDialogChild";
import { FilterValueInput } from "../toolbar/FilterControl";
import FilterPresenceChoices from "../toolbar/FilterPresenceChoices";
import RegexFilterGuide from "./RegexFilterGuide";

const operators: Record<FilterOperator, [string, string]> = {
  contains: ["∋", messages.contains],
  equals: ["=", messages.equals],
  startsWith: ["^…", messages.startsWith],
  endsWith: ["…$", messages.endsWith],
  wholeWord: ["[w]", messages.wholeWord],
  regex: [".*", messages.regularExpression],
  range: ["↔", messages.filterRangeInclusive],
  gt: [">", messages.greaterThan],
  gte: ["≥", messages.greaterThanOrEqualTo],
  lt: ["<", messages.lessThan],
  lte: ["≤", messages.lessThanOrEqualTo],
  empty: ["∅", messages.filterHasNoValue],
  notEmpty: ["≠∅", messages.hasAValue],
};

export default function ColumnFilterOptions({
  rule,
  type,
  label,
  options,
  optionLabels,
  freeChoices,
  onChange,
  children,
  focusPartner = false,
  advancedContent,
  advancedActive = false,
  replacementContent,
  modeIndicator,
  searchHelp=false,
}: {
  focusPartner?: boolean;
  modeIndicator?:{label:string;symbol:string};
  searchHelp?:boolean;
  advancedContent?: React.ReactNode;
  advancedActive?: boolean;
  replacementContent?: (close:()=>void)=>React.ReactNode;
  children?: React.ReactNode;
  rule: FilterRule;
  type: FilterType;
  label: string;
  options: string[];
  optionLabels?: Record<string, string>;
  freeChoices?: () => readonly ObservedFreeChoice[];
  onChange: (rule: FilterRule) => void;
}) {
  const { t: $tr } = usePreferences();
  const dialog = useRef<HTMLDialogElement>(null);
  const [childOpen, setChildOpen] = useState(false);
  const child = useDialogChild(childOpen);
  const [helpOpen,setHelpOpen]=useState(false);
  const resumeFilter=useRef<(()=>void)|undefined>(undefined);
  function closeHelp() {
    resumeFilter.current?.();
    resumeFilter.current=undefined;
    setHelpOpen(false);
  }
  const textType = type !== "number" && !isChoiceFilter(type);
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
    ...(modeIndicator?[modeIndicator.label]:[]),
  ].join(" · ");
  const ModeIcon = rule.exclude ? Ban : Check;
  return (
    <>
      <button
        type="button"
        className={
          "column-filter-options" + (filterActive(rule) || advancedActive || modeIndicator ? " active" : "")
        }
        data-focus-pair-options={focusPartner ? "" : undefined}
        aria-label={summary}
        title={summary}
        aria-haspopup="dialog"
        onClick={() => child.nested ? setChildOpen(true) : dialog.current?.showModal()}
      >
        <span dir="ltr">{modeIndicator?.symbol??operators[rule.operator][0]}</span>
        <ModeIcon size={13} />
        {textType && <span dir="ltr">{rule.caseSensitive ? "Aa" : "aa"}</span>}
      </button>
      {child.render(<><Dialog
        open={child.nested ? childOpen && child.active : undefined}
        onCloseRequest={child.nested ? () => setChildOpen(false) : undefined}
        expandable={!!advancedContent}
        ref={dialog}
        className="bulk-dialog column-filter-dialog"
        aria-label={$tr(messages.filterOptions) + " " + label}
        title={$tr(messages.filterOptions) + " · " + label}
        headingActions={rule.operator!=="regex"?<ContextHelpButton topic={searchHelp?"globalSearch":"columnFilter"} title={$tr(messages.filterOptions)+" · "+label}/>:undefined}
      >
        {children}
        <label>
          {label}
          <FilterValueInput
            rule={rule}
            type={type}
            options={options}
            optionLabels={optionLabels}
            freeChoices={freeChoices}
            label={$tr(messages.filter) + label}
            onChange={onChange}
          />
        </label>
        {!isChoiceFilter(type) && (
          <fieldset className="filter-symbol-group">
            <legend>{$tr(messages.comparison)}</legend>
            <div className="filter-symbols">
              {allowedOperators(type).filter(operator=>!isPresenceOperator(operator)).map((operator) => (
                <button
                  key={operator}
                  type="button"
                  dir="ltr"
                  aria-label={$tr(operators[operator][1])}
                  title={$tr(operators[operator][1])}
                  aria-pressed={rule.operator === operator}
                  onClick={() => onChange({
                    ...rule,
                    operator,
                    ...(operator === "range" && (rule.operator === "lt" || rule.operator === "lte")
                      ? { value: "", upperValue: rule.value }
                      : operator !== "range" ? { upperValue: undefined } : {}),
                  })}
                >
                  {operators[operator][0]}
                </button>
              ))}
            </div>
            <div className="filter-comparison-label">
              <small className="filter-comparison-meaning" aria-live="polite">{$tr(operators[rule.operator][1])}</small>
              {rule.operator === "regex" && (
                <button type="button" className="icon-button regex-help-trigger" aria-label={$tr(messages.regexGuideTitle)}
                  title={$tr(messages.regexGuideTitle)} aria-haspopup="dialog" aria-expanded={helpOpen}
                  onClick={event=>{
                    resumeFilter.current=suspendCallerDialog(event.currentTarget.ownerDocument,event.currentTarget);
                    setHelpOpen(true);
                  }}>
                  <Info size={16} aria-hidden="true"/>
                </button>
              )}
            </div>
          </fieldset>
        )}
        <FilterPresenceChoices rule={rule} type={type} onChange={onChange}/>
        {!isChoiceFilter(type) && (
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
        {replacementContent?.(()=>{if(child.nested)setChildOpen(false);else dialog.current?.close();})}
        {advancedContent && (
          <>
            <DialogAdvancedToggle />
            <DialogAdvanced>{advancedContent}</DialogAdvanced>
          </>
        )}
      </Dialog>
      {helpOpen&&<Dialog open title={$tr(messages.regexGuideTitle)} className="modal regex-guide-dialog" onCloseRequest={closeHelp}>
        <DialogHelpContent topic={searchHelp?"globalSearch":"columnFilter"}/>
        <RegexFilterGuide/>
      </Dialog>}</>)}
    </>
  );
}
