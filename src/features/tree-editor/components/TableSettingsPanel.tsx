"use client";
import { ChevronDown, ChevronUp, Columns3, FilterX, Pin, PinOff, RotateCcw } from "lucide-react";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import { useWorkspace } from "../../../workspace/context";
import { useTableColumns } from "../hooks/useTableColumns";

export default function TableSettingsPanel() {
  const { $tr, tree, user, keys, label, sortActive, searchActive, clearFilters } = useWorkspace();
  const requiredColumns = keys.includes("status") ? ["status"] : [];
  const columns = useTableColumns(keys, (user?.id || "guest") + ":" + (tree?.id || "none"), requiredColumns);
  const pinLabel = (key: string) =>
    $tr(columns.pinned.includes(key) ? messages.unpinColumn : messages.pinColumn) + " " + label(key);
  return <div className="table-settings-panel" role="group" aria-label={$tr(messages.tableSettingsMenu)}>
    <div className="table-settings-actions">
      <ActionButton className="preference-menu-option" disabled={!sortActive && !searchActive}
        onClick={clearFilters}>
        <FilterX size={16} aria-hidden="true" />
        <span>{$tr(messages.clearFiltersAndSorting)}</span>
      </ActionButton>
      <ActionButton className="preference-menu-option" disabled={!columns.hidden.some((key) => keys.includes(key))}
        onClick={columns.showAll}>
        <Columns3 size={16} aria-hidden="true" />
        <span>{$tr(messages.showAllColumns)}</span>
      </ActionButton>
      <ActionButton className="preference-menu-option" disabled={!Object.keys(columns.widths).length}
        onClick={columns.resetWidths}>
        <RotateCcw size={16} aria-hidden="true" />
        <span>{$tr(messages.resetTableColumnWidths)}</span>
      </ActionButton>
    </div>
    {[
      { name: $tr(messages.pinnedColumns), keys: columns.pinned },
      { name: $tr(messages.unpinnedColumns), keys: columns.free },
    ].filter((region) => region.keys.length > 0).map((region) => (
      <section className="column-order-region" key={region.name}>
        <h3>{region.name}</h3>
        {region.keys.map((key, index) => (
          <div className="column-order-row" key={key}>
            <label className="column-visibility-option">
              <input type="checkbox" checked disabled={requiredColumns.includes(key)}
                title={requiredColumns.includes(key) ? $tr(messages.requiredTableColumn) : undefined}
                onChange={() => columns.toggleVisibility(key)} />
              <bdi>{label(key)}</bdi>
            </label>
            <button type="button" className="icon-button"
              aria-label={pinLabel(key)} title={pinLabel(key)} aria-pressed={columns.pinned.includes(key)}
              onClick={() => columns.togglePin(key)}>
              {columns.pinned.includes(key) ? <PinOff size={16} /> : <Pin size={16} />}
            </button>
            <button type="button" className="icon-button" disabled={index === 0}
              aria-label={$tr(messages.moveColumnEarlier) + " " + label(key)}
              title={$tr(messages.moveColumnEarlier)}
              onClick={() => columns.move(key, region.keys[index - 1])}>
              <ChevronUp size={18} />
            </button>
            <button type="button" className="icon-button" disabled={index === region.keys.length - 1}
              aria-label={$tr(messages.moveColumnLater) + " " + label(key)}
              title={$tr(messages.moveColumnLater)}
              onClick={() => columns.move(key, region.keys[index + 1])}>
              <ChevronDown size={18} />
            </button>
          </div>
        ))}
      </section>
    ))}
    {keys.filter((key) => columns.hidden.includes(key)).map((key) => (
      <label className="column-visibility-option" key={key}>
        <input type="checkbox" checked={false} onChange={() => columns.toggleVisibility(key)} />
        <bdi>{label(key)}</bdi>
      </label>
    ))}
  </div>;
}
