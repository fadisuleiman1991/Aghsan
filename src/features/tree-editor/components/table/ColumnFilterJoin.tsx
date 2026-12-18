"use client";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";

export default function ColumnFilterJoin({ column }: { column: string }) {
  const { $tr, label, filterRule, setFilterRule } = useWorkspace();
  const rule = filterRule(column);
  const union = rule.join === "or";
  const description = $tr(
    union ? messages.columnFilterJoinOr : messages.columnFilterJoinAnd,
    label(column),
  );
  return (
    <button
      type="button"
      className="column-filter-options column-filter-join"
      title={description}
      aria-label={description}
      onClick={() => setFilterRule(column, { ...rule, join: union ? "and" : "or" })}
    >
      <span dir="ltr" aria-hidden="true">
        {union ? "OR" : "AND"}
      </span>
    </button>
  );
}
