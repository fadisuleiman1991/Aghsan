import {foldSearchText,stripSearchMarks,accentInsensitiveRegex} from "./search-text";
import {validPropertyDate} from "../properties/typed-property-values";
import { messages } from "../../shared/i18n/translations";
import { RE2JS } from "re2js";
export type FilterOperator =
  | "contains"
  | "equals"
  | "startsWith"
  | "endsWith"
  | "wholeWord"
  | "regex"
  | "range"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "empty"
  | "notEmpty";
export type FilterJoin = "and" | "or";
export type FilterRule = {
  value: string;
  upperValue?: string;
  values?: string[];
  otherValues?: boolean;
  join?: FilterJoin;
  operator: FilterOperator;
  exclude: boolean;
  caseSensitive: boolean;
};
export type FilterType = "text" | "number" | "select" | "selectText" | "tree" | "date";
export const isChoiceFilter = (type: FilterType) => type === "select" || type === "selectText";
export const defaultRule = (type: FilterType = "text"): FilterRule => ({
  value: "",
  operator: type === "number" || type === "date" ? "range" : isChoiceFilter(type) ? "equals" : "contains",
  exclude: false,
  caseSensitive: false,
});
export type PresenceOperator = "empty" | "notEmpty";
export const isPresenceOperator = (operator: FilterOperator): operator is PresenceOperator =>
  operator === "empty" || operator === "notEmpty";
/** Selecting presence replaces comparison criteria; pressing the same option
 * clears the filter. Preserve column AND/OR order. */
export function togglePresenceRule(rule: FilterRule, type: FilterType, operator: PresenceOperator): FilterRule {
  const clean = { ...defaultRule(type), upperValue: undefined, values: undefined, otherValues: undefined, join: rule.join };
  return rule.operator === operator && !rule.exclude ? clean : { ...clean, operator };
}
export const filterActive = (r: FilterRule) =>
  r.operator === "range"
    ? !!(r.value.trim() || r.upperValue?.trim())
    : r.operator === "empty" || r.operator === "notEmpty" || r.value !== "" || !!r.values?.length || r.otherValues === true;
/** Fold active column predicates in display order, with no AND precedence. */
export function matchesColumnFilters<T extends { join?: FilterJoin }>(
  columns: readonly T[],
  matches: (column: T) => boolean,
): boolean {
  if (!columns.length) return true;
  let result = matches(columns[0]);
  for (let index = 1; index < columns.length; index++) {
    const column = columns[index];
    result = column.join === "or" ? result || matches(column) : result && matches(column);
  }
  return result;
}
export const allowedOperators = (type: FilterType): FilterOperator[] =>
  type === "number" || type === "date"
    ? ["range", "equals", "gt", "gte", "lt", "lte", "empty", "notEmpty"]
    : isChoiceFilter(type)
      ? ["equals", "empty", "notEmpty"]
      : ["contains", "equals", "startsWith", "endsWith", "wholeWord", "regex", "empty", "notEmpty"];
export function compileFilter(
  rule: FilterRule,
  type: FilterType = "text",
  options: readonly string[] = [],
): { test: (value: string) => boolean; error: string | null } {
  if (!isPresenceOperator(rule.operator) && isChoiceFilter(type) && (Array.isArray(rule.values) || (type === "selectText" && rule.otherValues))) {
    const values = new Set(rule.values ?? (rule.value ? [rule.value] : []));
    const other = type === "selectText" && rule.otherValues === true;
    const configured = other ? new Set(options) : null;
    return {
      test: values.size || other ? (v: string) => values.has(v) || !!(configured && v !== "" && !configured.has(v)) : () => true,
      error: null,
    };
  }
  if (!filterActive(rule)) return { test: () => true, error: null };
  if ((type === "text" || type === "tree") && !isPresenceOperator(rule.operator) && rule.operator !== "regex" && !stripSearchMarks(rule.value))
    return { test: () => true, error: null };
  if (!allowedOperators(type).includes(rule.operator))
    return { test: () => false, error: messages.thisComparisonIsNotSupportedForThe };
  let match: (v: string) => boolean;
  const query = foldSearchText(rule.value, rule.caseSensitive);
  if (rule.operator === "empty") match = (v) => v.trim() === "";
  else if (rule.operator === "notEmpty") match = (v) => v.trim() !== "";
  else if(type==="date") {
    const target=rule.value,upper=rule.upperValue||"";
    if(!validPropertyDate(target)||!validPropertyDate(upper)) return {test:()=>false,error:messages.invalidDatePropertyValue};
    const lowerBound=(v:string)=>v.length===10?v+"T00:00":v;
    const upperBound=(v:string)=>v.length===10?v+"T23:59":v;
    match=(raw)=>{
      if(!raw||!validPropertyDate(raw))return false;
      const value=lowerBound(raw);
      switch(rule.operator){
        case "range":return (!target||value>=lowerBound(target))&&(!upper||value<=upperBound(upper));
        case "gt":return value>upperBound(target);
        case "gte":return value>=lowerBound(target);
        case "lt":return value<lowerBound(target);
        case "lte":return value<=upperBound(target);
        default:return value>=lowerBound(target)&&value<=upperBound(target);
      }
    };
  }
  else if (type === "number" && rule.operator === "range") {
    const lower = rule.value.trim() ? Number(rule.value) : -Infinity;
    const upper = rule.upperValue?.trim() ? Number(rule.upperValue) : Infinity;
    if ((rule.value.trim() && !Number.isFinite(lower)) ||
        (rule.upperValue?.trim() && !Number.isFinite(upper)))
      return { test: () => false, error: messages.enterAValidNumberForTheFilter };
    match = (v) => {
      const n = Number(v);
      return !!v.trim() && Number.isFinite(n) && n >= lower && n <= upper;
    };
  } else if (type === "number") {
    const target = Number(rule.value);
    if (!rule.value.trim() || !Number.isFinite(target))
      return { test: () => false, error: messages.enterAValidNumberForTheFilter };
    match = (v) => {
      if (!v.trim() || !Number.isFinite(Number(v))) return false;
      const n = Number(v);
      switch (rule.operator) {
        case "gt":
          return n > target;
        case "gte":
          return n >= target;
        case "lt":
          return n < target;
        case "lte":
          return n <= target;
        default:
          return n === target;
      }
    };
  } else if (isChoiceFilter(type)) {
    match = (v) => v === rule.value;
  } else if (rule.operator === "regex") {
    if (rule.value.length > 500)
      return {
        test: () => false,
        error: messages.thePatternIsTooLongMaximum500,
      };
    try {
      const fold=accentInsensitiveRegex(rule.value);
      const pattern=fold?stripSearchMarks(rule.value):rule.value;
      // Do not turn a marks-only pattern into an empty regex that matches everything.
      if(!pattern)return {test:()=>true,error:null};
      const regex = RE2JS.compile(pattern, rule.caseSensitive ? 0 : RE2JS.CASE_INSENSITIVE);
      match = (v) => regex.matcher(fold?stripSearchMarks(v):v).find();
    } catch {
      return {
        test: () => false,
        error: messages.thePatternIsInvalidOrUsesUnsupported,
      };
    }
  } else {
    match = (raw) => {
      if (!query) return true;
      const v = foldSearchText(raw, rule.caseSensitive);
      switch (rule.operator) {
        case "equals":
          return v === query;
        case "startsWith":
          return v.startsWith(query);
        case "endsWith":
          return v.endsWith(query);
        case "wholeWord": {
          let at = v.indexOf(query);
          const word = (s: string) => /[\p{L}\p{M}\p{N}_]/u.test(s);
          while (at >= 0) {
            const before = Array.from(v.slice(0, at)).at(-1) || "",
              after = Array.from(v.slice(at + query.length))[0] || "";
            if (!word(before) && !word(after)) return true;
            at = v.indexOf(query, at + 1);
          }
          return false;
        }
        default:
          return v.includes(query);
      }
    };
  }
  return { test: (v) => (rule.exclude ? !match(v) : match(v)), error: null };
}
