import { messages } from "../../shared/i18n/translations";
import { RE2JS } from "re2js";
export type FilterOperator =
  | "contains"
  | "equals"
  | "startsWith"
  | "endsWith"
  | "wholeWord"
  | "regex"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "empty"
  | "notEmpty";
export type FilterJoin = "and" | "or";
export type FilterRule = {
  value: string;
  values?: string[];
  join?: FilterJoin;
  operator: FilterOperator;
  exclude: boolean;
  caseSensitive: boolean;
};
export type FilterType = "text" | "number" | "select" | "tree";
export const defaultRule = (type: FilterType = "text"): FilterRule => ({
  value: "",
  operator: type === "number" || type === "select" ? "equals" : "contains",
  exclude: false,
  caseSensitive: false,
});
export const filterActive = (r: FilterRule) =>
  r.operator === "empty" || r.operator === "notEmpty" || r.value !== "" || !!r.values?.length;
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
  type === "number"
    ? ["equals", "gt", "gte", "lt", "lte", "empty", "notEmpty"]
    : type === "select"
      ? ["equals", "empty", "notEmpty"]
      : ["contains", "equals", "startsWith", "endsWith", "wholeWord", "regex", "empty", "notEmpty"];
export function compileFilter(
  rule: FilterRule,
  type: FilterType = "text",
): { test: (value: string) => boolean; error: string | null } {
  if (type === "select" && Array.isArray(rule.values)) {
    const values = new Set(rule.values);
    return {
      test: values.size ? (v: string) => values.has(v) : () => true,
      error: null,
    };
  }
  if (!filterActive(rule)) return { test: () => true, error: null };
  if (!allowedOperators(type).includes(rule.operator))
    return { test: () => false, error: messages.thisComparisonIsNotSupportedForThe };
  let match: (v: string) => boolean;
  const query = rule.caseSensitive ? rule.value : rule.value.toLocaleLowerCase();
  if (rule.operator === "empty") match = (v) => v.trim() === "";
  else if (rule.operator === "notEmpty") match = (v) => v.trim() !== "";
  else if (type === "number") {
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
  } else if (type === "select") {
    match = (v) => v === rule.value;
  } else if (rule.operator === "regex") {
    if (rule.value.length > 500)
      return {
        test: () => false,
        error: messages.thePatternIsTooLongMaximum500,
      };
    try {
      const regex = RE2JS.compile(rule.value, rule.caseSensitive ? 0 : RE2JS.CASE_INSENSITIVE);
      match = (v) => regex.matcher(v).find();
    } catch {
      return {
        test: () => false,
        error: messages.thePatternIsInvalidOrUsesUnsupported,
      };
    }
  } else {
    match = (raw) => {
      const v = rule.caseSensitive ? raw : raw.toLocaleLowerCase();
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
