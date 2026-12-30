"use client";
import { isChoiceFilter } from "../../../../domain/filtering/filtering";
import { propertyOperationsKeys, propertyOperationColumnLabel } from "../../property-management/property-operation-columns";
import { filterActive } from "../../../../domain/filtering/filtering";
import { retainSortColumns } from "../../sort-priority";
import {definitionColumns} from "../../../../domain/properties/tree-properties";
import {isInterfaceIconColumn} from "../../../app-management/interface-condition-keys";
import { isPropertyTree } from "../../../../domain/properties/property-tree";
import { FilterX, GripVertical, MoveHorizontal, Pin, PinOff, RotateCcw, PanelTop } from "lucide-react";
import { useRef } from "react";
import { useSortableDrag } from "../../../../shared/ui/hooks/useSortableDrag";
import { messages } from "../../../../shared/i18n/translations";
import ListOrderButtons from "../../../../shared/ui/ListOrderButtons";
import { FilteredHierarchySetting, SortWithinTreeSetting } from "../FilteredHierarchySetting";
import SettingsCheckRow from "../../../../shared/ui/SettingsCheckRow";
import ActionButton from "../../../../shared/ui/ActionButton";
import FieldTextControls from "../FieldTextControls";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";
import { groupedPropertyFields, selectablePropertyFields, type PropertyFieldGroup, type PropertyFieldChoice } from "../../property-field-tree";
import type { useTableColumns } from "../../hooks/useTableColumns";
import { FilterValueInput } from "../toolbar/FilterControl";
import ColumnFilterOptions from "./ColumnFilterOptions";
import ColumnFilterJoin from "./ColumnFilterJoin";
import ColumnSortControl from "./ColumnSortControl";
import { tableValueFormat } from "../../table-columns";
import { useTableSorting } from "../../hooks/useTableSorting";
import { PropertyFieldBranch, PropertyFieldBranches, PropertySettingsGroups } from "../../../../shared/ui/PropertyFieldBranches";

function TableFilterSettings() {
  const { $tr, keys:currentKeys, tableSettingsKeys, tree, definitions, label, sortActive, searchActive, clearFilters, sort:currentSort, tableSettingsSort, setSort, filters,
    filterRule, setFilterRule, fieldInfo } = useWorkspace();
  const keys = tableSettingsKeys ?? currentKeys;
  const sort = retainSortColumns(tableSettingsSort ?? currentSort, key=>keys.includes(key));
  const hasFilters = Object.values(filters ?? {}).some(filterActive);
  const { activeLanguage } = usePreferences();
  const { sortForColumn, pinnedCount } = useTableSorting(tree?.id, sort, setSort);
  const appManaged = (tree?.id?.startsWith("system-") || isPropertyTree(tree)) ?? false;
  function row(key: string, name: string) {
    const field = fieldInfo(key);
    const rule = filterRule(key);
    const columnSort = sortForColumn(key, isChoiceFilter(field.type) && !field.swatches);
    const change = (rule: ReturnType<typeof filterRule>) => setFilterRule(key, rule);
    return (
      <div className="table-filter-settings-row" data-column-filter-key={key}>
        <bdi className="table-filter-settings-name">{name}</bdi>
        <div className="column-filter table-filter-settings-value">
          <FilterValueInput rule={rule} {...field} valueOrder={columnSort.valueOrder}
            label={$tr(messages.filter) + label(key)} onChange={change} />
          {!isChoiceFilter(field.type) && (
            <ColumnFilterOptions rule={rule} {...field} label={label(key)} onChange={change} />
          )}
          <ColumnFilterJoin column={key} />
        </div>
        <div className="table-filter-settings-operations">
          <ColumnSortControl label={label(key)} criterion={columnSort.criterion}
            priority={columnSort.priority} count={pinnedCount}
            onClick={columnSort.cycle} onReorder={columnSort.reorder} onCancel={columnSort.cancel} />
        </div>
      </div>
    );
  }
  return (
    <div className="table-filter-settings">
      <div className="table-settings-actions">
        <ActionButton className="preference-menu-option" disabled={!sort && !sortActive && !searchActive && !hasFilters} onClick={clearFilters}>
          <FilterX size={16} aria-hidden="true" />
          <span>{$tr(messages.clearFiltersAndSorting)}</span>
        </ActionButton>
      </div>
      <SortWithinTreeSetting />
      {groupedPropertyFields(keys.map(key => ({ key, label: label(key) })), tree?.propertyDefinitions ?? definitions ?? [], $tr, appManaged, activeLanguage)
        .map(({ id: group, label: groupName, fields }) => (
          <section className="column-order-region" data-column-filter-group={group} key={group}>
            <PropertyFieldBranch depth={0} name={groupName} kind="category"
              label={$tr(messages.expandOrCollapse) + groupName}
              row={<strong><bdi>{groupName}</bdi></strong>}>
              {selectablePropertyFields(fields).length ? (
                <PropertyFieldBranches fields={fields} depth={1} render={(field, name) => row(field.key, name)}
                  disclosureLabel={name => $tr(messages.expandOrCollapse) + name} />
              ) : <p className="column-category-empty">{$tr(messages.tableColumnsEmptyCategory)}</p>}
            </PropertyFieldBranch>
          </section>
        ))}
    </div>
  );
}

export type TableSettingsMode = "categories" | "order" | "size" | "filter";

/** The same settings surface can edit table presentation or an independent
 * export layout. Export callers explicitly supply available keys and their
 * own state/handlers; never mutate the open table by editing a file export. */
export type ColumnSettingsSurface = {
  keys: string[];
  label: (key:string)=>string;
  columns: ReturnType<typeof useTableColumns>;
  groups?: PropertyFieldGroup<PropertyFieldChoice>[];
  dataOnly?: boolean;
};

export default function TableSettingsPanel({ mode = "categories", surface }: { mode?: TableSettingsMode; surface?:ColumnSettingsSurface } = {}) {
  const {
    $tr,
    keys: currentKeys, tableSettingsKeys,
    tree,
    definitions,
    label: normalLabel,
    tableColumns, propertyOperationsColumns, propertySource, fieldInfo,
  } = useWorkspace();
  const operations = !surface && !!propertySource && !!tableColumns.operationsTable && !!propertyOperationsColumns;
  const columns = surface?.columns ?? (operations ? propertyOperationsColumns : tableColumns);
  const keys = surface?.keys ?? (operations ? propertyOperationsKeys : (tableSettingsKeys ?? currentKeys));
  const label = surface?.label ?? ((key:string)=>operations&&propertyOperationColumnLabel(key)?$tr(propertyOperationColumnLabel(key)!):normalLabel(key));
  const { activeLanguage } = usePreferences();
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
  const fieldTypes=new Map(definitionColumns(definitions??[]).map(({key,definition})=>[key,definition.type]));
  function row(key: string, region?: readonly string[], index = 0, name = label(key)) {
    const { held, edge } = drag.item(key);
    const pinned = columns.pinnedKeys.includes(key);
    const required = columns.required.includes(key);
    return (
      <div
        className={"column-order-row"+(!region?" card-field-visibility-row table-column-visibility-row":"")}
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
        {region ? <bdi className="column-visibility-option">{name}</bdi> : <>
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
        {!surface?.dataOnly && <><div className="card-field-tools" data-column-format-controls={key}>
          <FieldTextControls name={label(key)} value={columns.formats?.[key]}
            defaultAlign={tableValueFormat(undefined,key,fieldTypes.get(key)??fieldInfo?.(key)?.type)?.align??"start"}
            lineSpacingDisabled={["image","color","status","shortcutOriginal"].includes(key)||fieldTypes.get(key)==="file"||isInterfaceIconColumn(tree?.id,key)}
            listDisabled={["name","image","color","status","shortcutOriginal"].includes(key)||fieldTypes.get(key)==="file"||isInterfaceIconColumn(tree?.id,key)}
            disabled={columns.hidden.includes(key)||key.startsWith("ops:")||!columns.setFormat}
            change={format=>columns.setFormat?.(key,format)}/>
        </div>
        <button
          type="button"
          className="icon-button column-settings-pin"
          aria-label={pinLabel(key)}
          title={pinLabel(key)}
          aria-pressed={pinned}
          onClick={() => columns.togglePin(key)}
        >
          {pinned ? <PinOff size={16} /> : <Pin size={16} />}
        </button></>}
        </>}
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
        {!surface?.dataOnly && <button
          type="button"
          className="icon-button column-settings-pin"
          data-column-category-action="pinning"
          aria-label={pinningLabel}
          title={pinningLabel}
          disabled={!members.length}
          onClick={() => columns.setPinningFor(members, !allPinned)}
        >
          {allPinned ? <PinOff size={16} aria-hidden="true" /> : <Pin size={16} aria-hidden="true" />}
        </button>}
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
      data-grouped-selection={surface?.dataOnly?true:undefined}
    >
      {mode === "filter" && !surface ? <TableFilterSettings /> : mode === "size" ? (
      <div className="operation-menu embedded table-format-operations">
        <div className="operation-group" role="group" data-operation-group="">
          <ActionButton
            disabled={!Object.keys(columns.widths).length && !columns.fitContent}
            onClick={columns.resetWidths}
          >
            <RotateCcw aria-hidden="true" />
            <span>{$tr(messages.resetTableColumnWidths)}</span>
          </ActionButton>
          <ActionButton
            disabled={!columns.ordered.length || columns.fitContent}
            onClick={() => columns.setFitContent(true)}
          >
            <MoveHorizontal aria-hidden="true" />
            <span>{$tr(messages.fitTableColumnContents)}</span>
          </ActionButton>
        </div>
        {!surface && <div className="operation-group" role="group" data-operation-group="">
          {!operations && <FilteredHierarchySetting />}
          <SettingsCheckRow checked={!!columns.simpleHeader} onChange={event=>columns.setSimpleHeader(event.target.checked)}><span className="compact-setting-icon"><PanelTop aria-hidden="true"/>{$tr(messages.simpleTableHeader)}</span></SettingsCheckRow>
        </div>}
      </div>
      ) : mode === "categories"
        ? <PropertySettingsGroups groups={surface?.groups ?? groupedPropertyFields(keys.map(key=>({key,label:label(key)})),tree?.propertyDefinitions??definitions??[],$tr,appManaged,activeLanguage)}
            groupAttribute="data-column-settings-group" render={(field,name)=>row(field.key,undefined,0,name)}
            renderCategory={(name,members)=>categoryRow(name,members.map(field=>field.key))}
            disclosureLabel={name=>$tr(messages.expandOrCollapse)+name} emptyLabel={$tr(messages.tableColumnsEmptyCategory)} />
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
