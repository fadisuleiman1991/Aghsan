"use client";
import { messages } from "../../../shared/i18n/translations";
import { Search, X } from "lucide-react";
import { useRef } from "react";
import type { FilterRule } from "../../../domain/filtering/filtering";
import { defaultRule } from "../../../domain/filtering/filtering";
import { useWorkspace } from "../../../workspace/context";
import { FilterValueInput } from "./FilterControl";
import ColumnFilterOptions from "./ColumnFilterOptions";
export default function SearchControl() {
  const searchInput = useRef<HTMLInputElement>(null);
  const {
    search,
    setSearch,
    searchOptions,
    setSearchOptions,
    fieldInfo,
    keys,
    label,
    $tr,
  } = useWorkspace();
  const info =
    searchOptions.field === "all"
      ? { type: "text" as const, options: [] }
      : fieldInfo(searchOptions.field);
  const rule = { ...searchOptions, value: search };
  const canClear = info.type !== "select" && search !== "" &&
    rule.operator !== "empty" && rule.operator !== "notEmpty";
  const clearLabel = $tr(messages.clearNodeSearch);
  const change = (v: FilterRule) => {
    setSearch(v.value);
    setSearchOptions({ ...v, field: searchOptions.field });
  };
  return (
    <div className="search-control">
      <div className="content-search workspace-search-field" data-has-value={canClear}>
        <Search className="workspace-search-icon" size={15} aria-hidden="true" />
        <FilterValueInput
          rule={rule}
          {...info}
          label={$tr(messages.searchNodes)}
          onChange={change}
          inputRef={searchInput}
        />
        {canClear && (
          <button
            type="button"
            className="workspace-search-clear"
            title={clearLabel}
            aria-label={clearLabel}
            onClick={() => {
              change({ ...rule, value: "" });
              searchInput.current?.focus();
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </div>
      <ColumnFilterOptions
        rule={rule}
        {...info}
        label={$tr(messages.search)}
        onChange={change}
      >
        <label>
          {$tr(messages.searchIn)}
          <select
            aria-label={$tr(messages.searchIn)}
            value={searchOptions.field}
            onChange={(e) => {
              const field = e.target.value;
              setSearch("");
              setSearchOptions({
                ...defaultRule(
                  field === "all" ? "text" : fieldInfo(field).type,
                ),
                field,
              });
            }}
          >
            <option value="all">{$tr(messages.allFields)}</option>
            {keys.map((k) => (
              <option key={k} value={k}>
                {label(k)}
              </option>
            ))}
          </select>
        </label>
      </ColumnFilterOptions>
    </div>
  );
}
