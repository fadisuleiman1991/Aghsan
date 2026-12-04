"use client";
import { Search } from "lucide-react";
import type { FilterRule } from "../../lib/filtering";
import { defaultRule } from "../../lib/filtering";
import { useWorkspace } from "../context";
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
  } = useWorkspace();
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
          label={$tr("بحث في العقد")}
          onChange={change}
        />
      </div>
      <ColumnFilterOptions
        rule={rule}
        {...info}
        label={$tr("البحث")}
        onChange={change}
      >
        <label>
          {$tr("البحث ضمن")}
          <select
            aria-label={$tr("البحث ضمن")}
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
            <option value="all">{$tr("جميع الحقول")}</option>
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
