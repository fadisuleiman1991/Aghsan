"use client";
import { isPropertyTree } from "../../../../domain/properties/property-tree";
import { FilterX, GripVertical, Pin, PinOff, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { useSortableDrag } from "../../../../shared/ui/hooks/useSortableDrag";
import { messages } from "../../../../shared/i18n/translations";
import ListOrderButtons from "../../../../shared/ui/ListOrderButtons";
import ActionButton from "../../../../shared/ui/ActionButton";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";
import { groupedPropertyFields, selectablePropertyFields } from "../../property-field-tree";
import { PropertyFieldBranch, PropertyFieldBranches } from "../../../../shared/ui/PropertyFieldBranches";

export default function TableSettingsPanel() {
  const {
    $tr,
    keys,
    tree,
    definitions,
    label,
    sortActive,
    searchActive,
    clearFilters,
    tableColumns: columns,
  } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const [mode, setMode] = useState<"categories" | "order">("categories");
  const panel = useRef<HTMLDivElement>(null);
  const drag = useSortableDrag({
    axis: "y",
    slots(key) {
      const keys = new Set(columns.pinned.includes(key) ? columns.pinned : columns.free);
      const rows = panel.current?.querySelectorAll<HTMLDivElement>("[data-column-settings-key]");
      return Array.from(rows ?? []).flatMap((element) => {
        const row = element.dataset.columnSettingsKey;
        return row && keys.has(row) ? [{ key: row, element }] : [];
      });
    },
    scrollContainer: () => panel.current?.closest<HTMLElement>(".dialog-body") ?? null,
    move: columns.move,
  });
  const pinLabel = (key: string) =>
    $tr(columns.pinnedKeys.includes(key) ? messages.unpinColumn : messages.pinColumn) +
    " " +
    label(key);
  const appManaged = (tree?.id?.startsWith("system-") || isPropertyTree(tree)) ?? false;
  function row(key: string, region?: readonly string[], index = 0, name = label(key)) {
    const { held, edge } = drag.item(key);
    const pinned = columns.pinnedKeys.includes(key);
    const required = columns.required.includes(key);
    return (
      <div
        className="column-order-row"
        key={key}
        data-column-settings-key={region ? key : undefined}
        data-column-category-key={region ? undefined : key}
        data-column-settings-target={edge}
        data-column-settings-held={held || undefined}
      >
        {region && (
          <span
            className="column-grip column-settings-drag"
            aria-hidden="true"
            title={$tr(messages.dragColumnHeader, label(key))}
            {...(region.length > 1 ? drag.grip(key) : {})}
          >
            <GripVertical size={16} />
          </span>
        )}
        <label className="column-visibility-option">
          <input
            type="checkbox"
            checked={!columns.hidden.includes(key)}
            disabled={required}
            title={required ? $tr(messages.requiredTableColumn) : undefined}
            onChange={() => columns.toggleVisibility(key)}
          />
          <bdi>{name}</bdi>
        </label>
        <button
          type="button"
          className="icon-button column-settings-pin"
          aria-label={pinLabel(key)}
          title={pinLabel(key)}
          aria-pressed={pinned}
          onClick={() => columns.togglePin(key)}
        >
          {pinned ? <PinOff size={16} /> : <Pin size={16} />}
        </button>
        {region && (
          <ListOrderButtons
            index={index}
            count={region.length}
            label={label(key)}
            earlier={$tr(messages.moveColumnEarlier)}
            later={$tr(messages.moveColumnLater)}
            onMove={(delta) => columns.move(key, region[index + delta])}
          />
        )}
      </div>
    );
  }
  function categoryRow(groupName: string, members: readonly string[]) {
    const optionalMembers = members.filter((key) => !columns.required.includes(key));
    const visibleCount = optionalMembers.filter((key) => !columns.hidden.includes(key)).length;
    const allVisible = optionalMembers.length > 0 && visibleCount === optionalMembers.length;
    const partlyVisible = visibleCount > 0 && !allVisible;
    const allPinned = members.length > 0 && members.every((key) => columns.pinnedKeys.includes(key));
    const visibilityLabel = $tr(
      allVisible ? messages.columnGroupBulkHide : messages.columnGroupBulkShow,
      groupName,
    );
    const pinningLabel = $tr(
      allPinned ? messages.columnGroupBulkUnpin : messages.columnGroupBulkPin,
      groupName,
    );
    return (
      <div className="column-category-header">
        <h3>
          <label className="column-visibility-option column-category-visibility">
            <input
              type="checkbox"
              ref={(element) => { if (element) element.indeterminate = partlyVisible; }}
              data-column-category-action="visibility"
              checked={allVisible}
              aria-checked={partlyVisible ? "mixed" : allVisible}
              aria-label={visibilityLabel}
              title={visibilityLabel}
              disabled={!optionalMembers.length}
              onChange={() => columns.setVisibilityFor(optionalMembers, !allVisible)}
            />
            <bdi>{groupName}</bdi>
          </label>
        </h3>
        <button
          type="button"
          className="icon-button column-settings-pin"
          data-column-category-action="pinning"
          aria-label={pinningLabel}
          title={pinningLabel}
          disabled={!members.length}
          onClick={() => columns.setPinningFor(members, !allPinned)}
        >
          {allPinned ? <PinOff size={16} aria-hidden="true" /> : <Pin size={16} aria-hidden="true" />}
        </button>
      </div>
    );
  }
  return (
    <div
      ref={panel}
      className="table-settings-panel"
      role="group"
      aria-label={$tr(messages.tableSettingsMenu)}
      data-column-settings-preview={drag.previewing || undefined}
    >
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
          disabled={!Object.keys(columns.widths).length && !columns.fitContent}
          onClick={columns.resetWidths}
        >
          <RotateCcw size={16} aria-hidden="true" />
          <span>{$tr(messages.resetTableColumnWidths)}</span>
        </ActionButton>
      </div>
      <div className="table-settings-options">
        <label className="check-label">
          <input type="checkbox" checked={!!columns.fitContent} onChange={event => columns.setFitContent(event.target.checked)} />
          <bdi>{$tr(messages.fitTableColumnContents)}</bdi>
        </label>
        <label className="check-label">
          <input type="checkbox" checked={!!columns.simpleHeader} onChange={event => columns.setSimpleHeader(event.target.checked)} />
          <bdi>{$tr(messages.simpleTableHeader)}</bdi>
        </label>
      </div>
      <div
        className="column-settings-modes"
        role="group"
        aria-label={$tr(messages.tableSettingsMenu)}
      >
        <ActionButton
          className="button"
          aria-pressed={mode === "categories"}
          onClick={() => setMode("categories")}
        >
          {$tr(messages.tableColumnsCategories)}
        </ActionButton>
        <ActionButton
          className="button"
          aria-pressed={mode === "order"}
          onClick={() => setMode("order")}
        >
          {$tr(messages.tableColumnsDisplayOrder)}
        </ActionButton>
      </div>
      {mode === "categories"
        ? groupedPropertyFields(keys.map(key => ({ key, label: label(key) })), tree?.propertyDefinitions ?? definitions ?? [], $tr, appManaged, activeLanguage).map(({ id: group, label: groupName, fields }) => {
            const members = selectablePropertyFields(fields).map(field => field.key);
            return (
              <section className="column-order-region" data-column-settings-group={group} key={group}>
                <PropertyFieldBranch depth={0} name={groupName} kind="category" label={$tr(messages.expandOrCollapse) + groupName}
                  row={categoryRow(groupName, members)}>
                {members.length ? (
                  <PropertyFieldBranches fields={fields} depth={1} render={(field, name) => row(field.key, undefined, 0, name)}
                    renderCategory={node => categoryRow(node.name, selectablePropertyFields(node.children).map(field => field.key))}
                    disclosureLabel={name => $tr(messages.expandOrCollapse) + name} />
                ) : (
                  <p className="column-category-empty">{$tr(messages.tableColumnsEmptyCategory)}</p>
                )}
                </PropertyFieldBranch>
              </section>
            );
          })
        : [
            { id: "pinned", name: $tr(messages.pinnedColumns), keys: columns.pinned },
            { id: "free", name: $tr(messages.unpinnedColumns), keys: columns.free },
          ]
            .filter((region) => region.keys.length > 0)
            .map((region) => (
              <section className="column-order-region" key={region.id}>
                <h3>{region.name}</h3>
                {region.keys.map((key, index) => row(key, region.keys, index))}
              </section>
            ))}
    </div>
  );
}
