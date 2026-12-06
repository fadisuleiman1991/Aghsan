"use client";
import { messages } from "../../../shared/i18n/translations";
import { Search } from "lucide-react";
import type { FilterRule } from "../../../domain/filtering/filtering";
import { defaultRule } from "../../../domain/filtering/filtering";
import { useTreePresentationState } from "../../../workspace/context";
import { FilterValueInput } from "./FilterControl";
import ColumnFilterOptions from "./ColumnFilterOptions";
export default function SearchControl() {
  const {
    search,
    setSearch,
    searchOptions,
    setSearchOptions,
    fieldInfo,
    keys,
    label,
    $tr,
  } = useTreePresentationState();
  const info =
    searchOptions.field === "all"
      ? { type: "text" as const, options: [] }
      : fieldInfo(searchOptions.field);
  const rule = { ...searchOptions, value: search };
  const change = (v: FilterRule) => {
    setSearch(v.value);
    setSearchOptions({ ...v, field: searchOptions.field });
  };
  return (
    <div className="search-control">
      <div className="content-search">
        <Search size={16} />
        <FilterValueInput
          rule={rule}
          {...info}
          label={$tr(messages.searchNodes)}
          onChange={change}
        />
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
