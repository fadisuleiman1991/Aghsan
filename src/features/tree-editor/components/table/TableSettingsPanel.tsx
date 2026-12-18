"use client";
import { Columns3, FilterX, Pin, PinOff, RotateCcw } from "lucide-react";
import { messages } from "../../../../shared/i18n/translations";
import ListOrderButtons from "../../../../shared/ui/ListOrderButtons";
import ActionButton from "../../../../shared/ui/ActionButton";
import { useWorkspace } from "../../../../workspace/context";

export default function TableSettingsPanel() {
  const {
    $tr,
    keys,
    label,
    sortActive,
    searchActive,
    clearFilters,
    tableColumns: columns,
  } = useWorkspace();
  const pinLabel = (key: string) =>
    $tr(columns.pinned.includes(key) ? messages.unpinColumn : messages.pinColumn) +
    " " +
    label(key);
  return (
    <div className="table-settings-panel" role="group" aria-label={$tr(messages.tableSettingsMenu)}>
      <div className="table-settings-actions">
        <ActionButton
          className="preference-menu-option"
          disabled={!sortActive && !searchActive}
          onClick={clearFilters}
        >
          <FilterX size={16} aria-hidden="true" />
          <span>{$tr(messages.clearFiltersAndSorting)}</span>
        </ActionButton>
        <ActionButton
          className="preference-menu-option"
          disabled={!columns.hidden.some((key) => keys.includes(key))}
          onClick={columns.showAll}
        >
          <Columns3 size={16} aria-hidden="true" />
          <span>{$tr(messages.showAllColumns)}</span>
        </ActionButton>
        <ActionButton
          className="preference-menu-option"
          disabled={!Object.keys(columns.widths).length}
          onClick={columns.resetWidths}
        >
          <RotateCcw size={16} aria-hidden="true" />
          <span>{$tr(messages.resetTableColumnWidths)}</span>
        </ActionButton>
      </div>
      {[
        { name: $tr(messages.pinnedColumns), keys: columns.pinned },
        { name: $tr(messages.unpinnedColumns), keys: columns.free },
      ]
        .filter((region) => region.keys.length > 0)
        .map((region) => (
          <section className="column-order-region" key={region.name}>
            <h3>{region.name}</h3>
            {region.keys.map((key, index) => (
              <div className="column-order-row" key={key}>
                <label className="column-visibility-option">
                  <input
                    type="checkbox"
                    checked
                    disabled={columns.required.includes(key)}
                    title={
                      columns.required.includes(key) ? $tr(messages.requiredTableColumn) : undefined
                    }
                    onChange={() => columns.toggleVisibility(key)}
                  />
                  <bdi>{label(key)}</bdi>
                </label>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={pinLabel(key)}
                  title={pinLabel(key)}
                  aria-pressed={columns.pinned.includes(key)}
                  onClick={() => columns.togglePin(key)}
                >
                  {columns.pinned.includes(key) ? <PinOff size={16} /> : <Pin size={16} />}
                </button>
                <ListOrderButtons
                  index={index}
                  count={region.keys.length}
                  label={label(key)}
                  earlier={$tr(messages.moveColumnEarlier)}
                  later={$tr(messages.moveColumnLater)}
                  onMove={(delta) => columns.move(key, region.keys[index + delta])}
                />
              </div>
            ))}
          </section>
        ))}
      {keys
        .filter((key) => columns.hidden.includes(key))
        .map((key) => (
          <label className="column-visibility-option" key={key}>
            <input type="checkbox" checked={false} onChange={() => columns.toggleVisibility(key)} />
            <bdi>{label(key)}</bdi>
          </label>
        ))}
    </div>
  );
}
