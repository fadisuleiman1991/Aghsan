"use client";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useId, useState, type PointerEvent, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import type { PropertyFieldChoice, PropertyFieldNode } from "../../features/tree-editor/property-field-tree";

/** Reusable tree row with independent disclosure and property operations.
 * Controls never sit inside a summary/toggle and stay mounted when folded. */
export function PropertyFieldBranch({ name, label, row, children, defaultOpen = true, depth = 0, onDisclosurePointerDown, kind = "category", menuDisclosure=false }: {
  kind?: "item" | "category"; name: string; label: string; row: ReactNode; children?: ReactNode; defaultOpen?: boolean;
  depth?: number; onDisclosurePointerDown?: (event: PointerEvent<HTMLButtonElement>) => void; menuDisclosure?:boolean;
}) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const panel = useId();
  const hasChildren = children != null;
  const disclosure = <button type="button" className="disclosure property-field-disclosure"
    aria-label={label} title={label} aria-expanded={expanded} aria-controls={panel}
    onPointerDown={onDisclosurePointerDown} onClick={() => setExpanded(open => !open)}>
    {expanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight className="property-field-closed-chevron" size={16} aria-hidden="true" />}
  </button>;
  return <div className="property-field-branch" data-property-field-depth={depth} data-property-field-kind={kind}>
    <div className="property-field-line">
      {hasChildren ? menuDisclosure ? <DropdownMenu.Item asChild onSelect={event=>event.preventDefault()}>{disclosure}</DropdownMenu.Item> : disclosure : <span className="disclosure property-field-leaf" aria-hidden="true" />}
      <div className="property-field-row" data-property-field-name={name}>{row}</div>
    </div>
    {hasChildren && <div id={panel} className="property-field-descendants" hidden={!expanded}>{children}</div>}
  </div>;
}

export function PropertyFieldBranches<T extends PropertyFieldChoice>({ fields, render, disclosureLabel, defaultOpen = true, depth = 0, onDisclosurePointerDown, renderCategory, menuDisclosure=false }: {
  fields: readonly PropertyFieldNode<T>[]; render: (field: T, name: string) => ReactNode;
  renderCategory?: (node: PropertyFieldNode<T>) => ReactNode;
  disclosureLabel: (name: string) => string; defaultOpen?: boolean; depth?: number;
  onDisclosurePointerDown?: (event: PointerEvent<HTMLButtonElement>) => void; menuDisclosure?:boolean;
}) {
  return <>{fields.map(node => <PropertyFieldBranch key={node.key} depth={depth} name={node.name} kind={node.field ? "item" : "category"}
    label={disclosureLabel(node.name)} defaultOpen={defaultOpen} onDisclosurePointerDown={onDisclosurePointerDown} menuDisclosure={menuDisclosure}
    row={node.field ? render(node.field, node.name) : renderCategory ? renderCategory(node) : <strong><bdi>{node.name}</bdi></strong>}>
    {node.children.length ? <PropertyFieldBranches fields={node.children} render={render} renderCategory={renderCategory}
      disclosureLabel={disclosureLabel} defaultOpen={defaultOpen} depth={depth + 1} onDisclosurePointerDown={onDisclosurePointerDown} menuDisclosure={menuDisclosure} /> : undefined}
  </PropertyFieldBranch>)}</>;
}

/** One settings-list scaffold for all property display options, including each
 * card face. The caller supplies only the feature-specific row/action controls. */
export function PropertySettingsGroups<T extends PropertyFieldChoice>({groups,render,renderCategory,disclosureLabel,emptyLabel,groupAttribute}:{
  groups:readonly {id:string;label:string;fields:PropertyFieldNode<T>[]}[];
  render:(field:T,name:string)=>ReactNode;
  renderCategory:(name:string,members:T[])=>ReactNode;
  disclosureLabel:(name:string)=>string;emptyLabel:string;groupAttribute:"data-column-settings-group"|"data-card-field-group";
}) {
  const members=(nodes:readonly PropertyFieldNode<T>[]):T[]=>nodes.flatMap(node=>[...(node.field?[node.field]:[]),...members(node.children)]);
  return <>{groups.map(({id,label,fields})=>{
    const all=members(fields);
    return <section key={id} className="column-order-region" {...{[groupAttribute]:id}}>
      <PropertyFieldBranch depth={0} kind="category" name={label} label={disclosureLabel(label)} row={renderCategory(label,all)}>
        {all.length?<PropertyFieldBranches fields={fields} depth={1} render={render}
          renderCategory={node=>renderCategory(node.name,members(node.children))} disclosureLabel={disclosureLabel}/>:<p className="column-category-empty">{emptyLabel}</p>}
      </PropertyFieldBranch>
    </section>;
  })}</>;
}
