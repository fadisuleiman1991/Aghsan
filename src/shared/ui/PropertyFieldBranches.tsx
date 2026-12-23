"use client";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useId, useState, type PointerEvent, type ReactNode } from "react";
import type { PropertyFieldChoice, PropertyFieldNode } from "../../features/tree-editor/property-field-tree";

/** Reusable tree row with independent disclosure and property operations.
 * Controls never sit inside a summary/toggle and stay mounted when folded. */
export function PropertyFieldBranch({ name, label, row, children, defaultOpen = true, depth = 0, onDisclosurePointerDown, kind = "category" }: {
  kind?: "item" | "category"; name: string; label: string; row: ReactNode; children?: ReactNode; defaultOpen?: boolean;
  depth?: number; onDisclosurePointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
}) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const panel = useId();
  const hasChildren = children != null;
  return <div className="property-field-branch" data-property-field-depth={depth} data-property-field-kind={kind}>
    <div className="property-field-line">
      {hasChildren ? <button type="button" className="disclosure property-field-disclosure"
        aria-label={label} title={label} aria-expanded={expanded} aria-controls={panel}
        onPointerDown={onDisclosurePointerDown} onClick={() => setExpanded(open => !open)}>
        {expanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight className="property-field-closed-chevron" size={16} aria-hidden="true" />}
      </button> : <span className="disclosure property-field-leaf" aria-hidden="true"><span /></span>}
      <div className="property-field-row" data-property-field-name={name}>{row}</div>
    </div>
    {hasChildren && <div id={panel} className="property-field-descendants" hidden={!expanded}>{children}</div>}
  </div>;
}

export function PropertyFieldBranches<T extends PropertyFieldChoice>({ fields, render, disclosureLabel, defaultOpen = true, depth = 0, onDisclosurePointerDown, renderCategory }: {
  fields: readonly PropertyFieldNode<T>[]; render: (field: T, name: string) => ReactNode;
  renderCategory?: (node: PropertyFieldNode<T>) => ReactNode;
  disclosureLabel: (name: string) => string; defaultOpen?: boolean; depth?: number;
  onDisclosurePointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
}) {
  return <>{fields.map(node => <PropertyFieldBranch key={node.key} depth={depth} name={node.name} kind={node.field ? "item" : "category"}
    label={disclosureLabel(node.name)} defaultOpen={defaultOpen} onDisclosurePointerDown={onDisclosurePointerDown}
    row={node.field ? render(node.field, node.name) : renderCategory ? renderCategory(node) : <strong><bdi>{node.name}</bdi></strong>}>
    {node.children.length ? <PropertyFieldBranches fields={node.children} render={render} renderCategory={renderCategory}
      disclosureLabel={disclosureLabel} defaultOpen={defaultOpen} depth={depth + 1} onDisclosurePointerDown={onDisclosurePointerDown} /> : undefined}
  </PropertyFieldBranch>)}</>;
}
