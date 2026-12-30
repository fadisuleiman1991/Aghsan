"use client";
import { PropertySettingsGroups } from "./PropertyFieldBranches";

export type SelectionGroup = { id: string; label: string; fields: { key: string; label: string }[] };
/** Same collapsible property-tree scaffold used by table column visibility. */
export default function GroupedSelection({ groups, selected, onChange, disclosureLabel, emptyLabel }: {
  groups: SelectionGroup[]; selected: readonly string[];
  onChange: (selection: string[]) => void;
  disclosureLabel: (name: string) => string; emptyLabel: string;
}) {
  const keys = new Set(selected);
  const toggle = (members: string[], checked: boolean) => {
    const next = new Set(keys);
    for (const key of members) checked ? next.add(key) : next.delete(key);
    onChange([...next]);
  };
  return <div className="table-settings-panel" data-grouped-selection="">
    <PropertySettingsGroups groups={groups.map(group => ({...group, fields: group.fields.map(field => ({
      ...field, name: field.label, field, children: [],
    }))}))}
      groupAttribute="data-column-settings-group"
      disclosureLabel={disclosureLabel} emptyLabel={emptyLabel}
      render={(field,name)=><div className="column-order-row"><label className="column-visibility-option">
        <input type="checkbox" checked={keys.has(field.key)} onChange={event=>toggle([field.key],event.target.checked)}/>
        <bdi>{name}</bdi>
      </label></div>}
      renderCategory={(name,members)=>{
        const ids=members.map(member=>member.key);
        const all=ids.length>0&&ids.every(key=>keys.has(key)), partial=!all&&ids.some(key=>keys.has(key));
        return <div className="column-category-header"><h3><label className="column-visibility-option column-category-visibility">
          <input type="checkbox" checked={all} aria-checked={partial?"mixed":all} ref={element=>{if(element)element.indeterminate=partial;}}
            disabled={!ids.length} onChange={()=>toggle(ids,!all)} />
          <bdi>{name}</bdi>
        </label></h3></div>;
      }}/>
  </div>;
}
