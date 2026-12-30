"use client";
import { messages } from "../../../../shared/i18n/translations";
import type { FilterRule } from "../../../../domain/filtering/filtering";
import { useWorkspace } from "../../../../workspace/context";

export default function ColumnFilterJoin({ column, firstVisible = false }: { column: string; firstVisible?: boolean }) {
  const { label, filterRule, setFilterRule, tableColumns, keys } = useWorkspace();
  const order = tableColumns?.filterOrder ?? tableColumns?.ordered ?? keys ?? [];
  const first = order.find(key => !keys || keys.includes(key));
  // A hidden column can still have an active filter. Preserve its saved
  // association and keep the settings editor available for subsequent columns.
  return <FilterJoinButton hidden={firstVisible || column === first}
    label={label(column)} rule={filterRule(column)} onChange={rule=>setFilterRule(column,rule)} />;
}

export function FilterJoinButton({label,rule,onChange,hidden=false}:{label:string;rule:FilterRule;onChange:(rule:FilterRule)=>void;hidden?:boolean}) {
  const {$tr}=useWorkspace();
  if (hidden) return null;
  const union = rule.join === "or";
  const description = $tr(
    union ? messages.columnFilterJoinOr : messages.columnFilterJoinAnd,
    label,
  );
  return (
    <button
      type="button"
      className="column-filter-options column-filter-join"
      title={description}
      aria-label={description}
      onClick={() => onChange({ ...rule, join: union ? "and" : "or" })}
    >
      <span className="column-filter-join-label" dir="ltr" aria-hidden="true">
        <span>{union ? "OR" : "AND"}</span>
      </span>
    </button>
  );
}
