"use client";
import { togglePresenceRule, type FilterRule, type FilterType } from "../../../../domain/filtering/filtering";
import { messages } from "../../../../shared/i18n/translations";
import { usePreferences } from "../../../preferences/preferences";

export const presenceOperators = [
  ["notEmpty", messages.hasAValue, "≠∅"],
  ["empty", messages.filterHasNoValue, "∅"],
] as const;

/** The same plainly labelled value-presence controls are available for all fields. */
export default function FilterPresenceChoices({rule,type,onChange}:{rule:FilterRule;type:FilterType;onChange:(rule:FilterRule)=>void}) {
  const {t}=usePreferences();
  return <div className="dialog-action-group filter-presence-options" data-filter-presence-options="">
    {presenceOperators.map(([operator,label,symbol])=><button key={operator} type="button" className="button filter-presence-button"
      data-filter-presence={operator} aria-pressed={rule.operator===operator&&!rule.exclude}
      onClick={()=>onChange(togglePresenceRule(rule,type,operator))}>
      <span dir="ltr" aria-hidden="true">{symbol}</span><bdi>{t(label)}</bdi>
    </button>)}
  </div>;
}
