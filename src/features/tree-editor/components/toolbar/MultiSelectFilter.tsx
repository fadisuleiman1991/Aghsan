"use client";
import { ContextHelpButton } from "../../../../workspace/components/DialogHelp";
import {foldSearchText} from "../../../../domain/filtering/search-text";
import { isPresenceOperator } from "../../../../domain/filtering/filtering";
import FilterPresenceChoices from "./FilterPresenceChoices";
import { messages } from "../../../../shared/i18n/translations";
import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { ObservedFreeChoice } from "../../../../domain/filtering/mixed-choice-values";
import type { FilterRule } from "../../../../domain/filtering/filtering";
import { usePreferences } from "../../../preferences/preferences";
import ListOrderButtons from "../../../../shared/ui/ListOrderButtons";
import SearchField from "../../../../shared/ui/SearchField";
import { fixedValueOrder, moveFixedValue } from "../../fixed-value-order";
import Dialog from "../../../../shared/ui/Dialog";
import { useDialogChild } from "../../../../shared/ui/hooks/useDialogChild";
export type ValueOrderControl = {
  values: unknown;
  active: boolean;
  onApply: (values: string[]) => void;
  onReset: () => void;
};

export default function MultiSelectFilter({
  rule,
  options,
  optionLabels,
  freeChoices,
  label,
  onChange,
  swatches = false,
  valueOrder,
  allowOther = false,
}: {
  rule: FilterRule;
  options: string[];
  optionLabels?: Record<string, string>;
  freeChoices?: () => readonly ObservedFreeChoice[];
  label: string;
  onChange: (rule: FilterRule) => void;
  swatches?: boolean;
  valueOrder?: ValueOrderControl;
  allowOther?: boolean;
}) {
  const { t } = usePreferences();
  const [childOpen, setChildOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [freeLoaded,setFreeLoaded]=useState(false);
  const [freeLimit,setFreeLimit]=useState(200);
  const child = useDialogChild(childOpen);
  const values =
    rule.values ??
    (rule.operator === "empty"
      ? [""]
      : rule.operator === "notEmpty"
        ? options.filter(Boolean)
        : rule.value
          ? [rule.value]
          : []);
  const otherSelected = allowOther && (rule.otherValues === true || (!rule.values && rule.operator === "notEmpty"));
  const ordered = valueOrder ? fixedValueOrder(options, valueOrder.values) : undefined;
  const ranks = new Map(ordered?.map((value, index) => [value, index]));
  const canOrder = !!ordered && ordered.length > 1;
  const configured = new Set(options);
  const freeSelected = allowOther ? values.filter(value => value!==""&&!configured.has(value)) : [];
  // The dialog may live in a hidden table header. Load actual texts only
  // when opened (or a restored selection needs its localized caption).
  const needsFree=allowOther&&(freeLoaded||freeSelected.length>0);
  const observed=useMemo(()=>needsFree?freeChoices?.()??[]:[],[needsFree,freeChoices]);
  const freeMap=useMemo(()=>new Map(observed.map(item=>[item.value,item])),[observed]);
  const choices = [...new Set([...(ordered ?? options), ...values.filter(value=>!allowOther||value===""||configured.has(value)), ...(swatches ? [] : [""])])];
  const text = (value: string) => {
    if(value==="")return t(messages.noValue);
    const fixed=optionLabels&&Object.hasOwn(optionLabels,value)?optionLabels[value]:undefined;
    const caption=fixed||freeMap.get(value)?.label||value;
    // Keep an actual stored whitespace-only text visible, distinct from "".
    return caption.trim()?caption:JSON.stringify(value);
  };
  const lower=(value:string)=>foldSearchText(value.normalize("NFC"));
  const search = lower(query.trim());
  const matches = (...labels: string[]) => !search || labels.some(label=>lower(label).includes(search));
  const shown = choices.filter(value=>matches(text(value),value));
  const showOther = allowOther && matches(t(messages.filterOtherValues));
  const freeMatches=[...new Set([...freeMap.keys(),...freeSelected])]
    .filter(value=>value!==""&&!configured.has(value)&&matches(text(value),value,...(freeMap.get(value)?.searchLabels??[])));
  const selectedFreeSet=new Set(freeSelected);
  const shownFree=freeMatches.filter((value,index)=>index<freeLimit||selectedFreeSet.has(value));
  const selectedLabels = isPresenceOperator(rule.operator)?[t(rule.operator==="empty"?messages.filterHasNoValue:messages.hasAValue)]:[...values.map(text), ...(otherSelected ? [t(messages.filterOtherValues)] : [])];
  const change = (next: string[], other = otherSelected) => {
    const { otherValues: _oldOther, ...rest } = rule;
    onChange({
      ...rest,
      value: "",
      values: next,
      ...(allowOther ? { otherValues: other } : {}),
      operator: "equals",
      exclude: false,
      caseSensitive: true,
    });
  };
  return (
    <>
      <button
        type="button"
        className="multi-filter-button"
        aria-label={label}
        aria-haspopup="dialog"
        title={selectedLabels.length ? selectedLabels.join("، ") : t(messages.allValues)}
        onClick={() => {setQuery("");setFreeLimit(200);setFreeLoaded(true); setChildOpen(true);}}
      >
        <span>{selectedLabels.length ? selectedLabels.join("، ") : t(messages.allValues)}</span>
        <ChevronDown size={13} />
      </button>
      {child.render(<Dialog open={childOpen && child.active}
        onCloseRequest={() => setChildOpen(false)}
        onClick={event => {
          if (event.target !== event.currentTarget) return;
          // The table/options field may wrap the picker in a native label.
          // After backdrop close, the label's default action can click the
          // picker button again. Cancel that action before Dialog dismisses.
          event.preventDefault();
          event.stopPropagation();
        }}
        title={label} aria-label={label} headingActions={<ContextHelpButton topic="choiceFilter" title={label}/>} className="multi-filter-dialog">
        <div className="multi-filter-actions">
          <button type="button" className="text-button" onClick={() => change([],false)}>
            {t(messages.allValues)}
          </button>
          {valueOrder && canOrder && (
            <>
              <button
                type="button"
                className="text-button"
                aria-pressed={valueOrder.active}
                onClick={() => valueOrder.onApply(ordered)}
              >
                {t(messages.sortInValueOrder)}
              </button>
              {(valueOrder.active || Array.isArray(valueOrder.values)) && (
                <button type="button" className="text-button" onClick={valueOrder.onReset}>
                  {t(messages.resetValueOrder)}
                </button>
              )}
            </>
          )}
        </div>
        <FilterPresenceChoices rule={rule} type={allowOther?"selectText":"select"} onChange={onChange}/>
        <div className="multi-filter-search">
          <SearchField value={query} label={t(messages.filterSearchValues)} clearLabel={t(messages.clearSearchField)} direction="auto"
            type="search" preventSubmit onValueChange={value=>{setQuery(value);setFreeLimit(200);}} />
        </div>
        <div className="multi-filter-list">
          {shown.map((value) => {
            const index = ranks.get(value);
            return (
              <div key={value} className="column-order-row multi-filter-row" data-filter-choice-value={value}>
                <label className="check-label multi-filter-option">
                  <input
                    type="checkbox"
                    checked={values.includes(value)}
                    onChange={() =>
                      change(
                        values.includes(value)
                          ? values.filter((v) => v !== value)
                          : [...values, value],
                      )
                    }
                  />
                  {swatches && /^#[a-f0-9]{6}$/i.test(value) && (
                    <i className="filter-color-swatch" style={{ background: value }} />
                  )}
                  <bdi>{text(value)}</bdi>
                </label>
                {valueOrder && canOrder && index !== undefined && (
                  <ListOrderButtons
                    index={index}
                    count={ordered.length}
                    label={text(value)}
                    earlier={t(messages.moveValueEarlier)}
                    later={t(messages.moveValueLater)}
                    onMove={(delta) => valueOrder.onApply(moveFixedValue(ordered, value, delta))}
                  />
                )}
              </div>
            );
          })}
          {showOther && <div className="column-order-row multi-filter-row"><label className="check-label multi-filter-option" title={t(messages.filterAllOtherValuesHint)}>
            <input type="checkbox" checked={otherSelected} onChange={()=>change(values,!otherSelected)} />
            <bdi>{t(messages.filterOtherValues)}</bdi>
          </label></div>}
          {!!shownFree.length && <div role="group" aria-label={t(messages.filterEnteredTextValues)}>
            <strong className="muted">{t(messages.filterEnteredTextValues)}</strong>
            {shownFree.map(value=><div key={value} className="column-order-row multi-filter-row" data-filter-choice-value={value} data-filter-free-choice="">
              <label className="check-label multi-filter-option">
                <input type="checkbox" checked={values.includes(value)}
                  onChange={()=>change(values.includes(value)?values.filter(v=>v!==value):[...values,value])}/>
                <bdi>{text(value)}</bdi>
              </label>
            </div>)}
            {shownFree.length<freeMatches.length&&<button type="button" className="text-button"
              onClick={()=>setFreeLimit(limit=>limit+200)}>{t(messages.showMore)} ({freeMatches.length-shownFree.length})</button>}
          </div>}
          {!shown.length && !showOther && !shownFree.length && <p className="muted">{t(messages.filterNoMatchingValues)}</p>}
        </div>
      </Dialog>)}
    </>
  );
}
