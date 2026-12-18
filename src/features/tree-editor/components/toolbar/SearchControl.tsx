"use client";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { messages } from "../../../../shared/i18n/translations";
import { Search, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { FilterRule } from "../../../../domain/filtering/filtering";
import { defaultRule } from "../../../../domain/filtering/filtering";
import { useWorkspace } from "../../../../workspace/context";
import { FilterValueInput } from "./FilterControl";
import LogicFilterEditor from "./LogicFilterEditor";
import ColumnFilterOptions from "../table/ColumnFilterOptions";
export default function SearchControl({ focusOnMount = false }: { focusOnMount?: boolean } = {}) {
  const searchInput = useRef<HTMLInputElement>(null);
  const searchRoot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusOnMount) return;
    let frame = 0;
    const focus = () => {
      const field =
        searchInput.current ||
        searchRoot.current?.querySelector<HTMLElement>("input,button,select");
      field?.focus({ preventScroll: true });
    };
    // Parent modal effects run after this child; wait until the modal is visible.
    const host = searchRoot.current?.closest("dialog");
    if (host && !host.open) frame = requestAnimationFrame(focus);
    else focus();
    return () => {
      if (frame) cancelAnimationFrame(frame);
    };
  }, [focusOnMount]);
  const { search, setSearch, searchOptions, setSearchOptions, fieldInfo, keys, label, $tr } =
    useWorkspace();
  const info =
    searchOptions.field === "all"
      ? { type: "text" as const, options: [] }
      : fieldInfo(searchOptions.field);
  const rule = { ...searchOptions, value: search };
  const canClear =
    info.type !== "select" &&
    search !== "" &&
    rule.operator !== "empty" &&
    rule.operator !== "notEmpty";
  const clearLabel = $tr(messages.clearNodeSearch);
  const change = (v: FilterRule) => {
    setSearch(v.value);
    setSearchOptions((previous) => ({ ...previous, ...v, field: previous.field }));
  };
  return (
    <div
      className="search-control"
      data-focus-group="view-actions"
      data-focus-pair=""
      onKeyDown={(event) => {
        if (
          event.defaultPrevented ||
          event.nativeEvent.isComposing ||
          event.shiftKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          event.target !== searchInput.current
        )
          return;
        const field = searchInput.current;
        if (!field) return;
        const nextArrow = getComputedStyle(field).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
        const atEnd =
          field.selectionStart === field.value.length && field.selectionEnd === field.value.length;
        if (event.key === "Escape" || (event.key === nextArrow && atEnd)) {
          const options = event.currentTarget.querySelector<HTMLElement>(
            "[data-focus-pair-options]:not(:disabled)",
          );
          if (options) {
            event.preventDefault();
            options.focus({ preventScroll: true });
          }
        }
      }}
    >
      <div
        ref={searchRoot}
        className="content-search workspace-search-field"
        data-has-value={canClear}
      >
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
        focusPartner
        advancedActive={!!searchOptions.logic}
        advancedContent={
          <LogicFilterEditor
            key={JSON.stringify(searchOptions.logic ?? null)}
            current={searchOptions.logic}
            fields={keys.map((key) => ({ key, label: label(key) }))}
            onApply={(logic) => setSearchOptions((previous) => ({ ...previous, logic }))}
          />
        }
        rule={rule}
        {...info}
        label={$tr(messages.search)}
        onChange={change}
      >
        <label>
          {$tr(messages.searchIn)}
          <FieldMenu
            aria-label={$tr(messages.searchIn)}
            value={searchOptions.field}
            onValueChange={(fieldValue) => {
              const field = fieldValue;
              setSearch("");
              setSearchOptions((previous) => ({
                ...defaultRule(field === "all" ? "text" : fieldInfo(field).type),
                field,
                logic: previous.logic,
              }));
            }}
          >
            <option value="all">{$tr(messages.allFields)}</option>
            {keys.map((k) => (
              <option key={k} value={k}>
                {label(k)}
              </option>
            ))}
          </FieldMenu>
        </label>
      </ColumnFilterOptions>
    </div>
  );
}
