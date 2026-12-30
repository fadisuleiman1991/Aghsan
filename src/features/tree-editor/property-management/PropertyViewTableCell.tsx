"use client";
import { useWorkspace } from "../../../workspace/context";
import { propertyRowKey, propertyViewNames, propertyViewMeta } from "../../../domain/properties/property-tree";
import type { Node } from "../../../domain/trees/model";
import PropertyViewToggle from "./PropertyViewToggle";
import { propertyPresentationFieldDisabled, updatePropertyPresentationField } from "./property-view-projection";

export default function PropertyViewTableCell({ node, column, editing, onUpdate }: {
  node: Node; column: string; editing?: boolean; onUpdate?: (id: string, value: string) => void;
}) {
  const { tree, propertySource, canEdit, busy, commit, preferences, types, $tr } = useWorkspace();
  if (!tree || !propertySource || !propertyRowKey(node)) return <span aria-hidden="true">—</span>;
  const id = column.slice(2);
  const label = propertyViewNames[id];
  if (!label) return null;
  const value = node.props.find(p => p.id === id)?.value;
  const active = value === "yes" || (!value && id === propertyViewMeta.tableVisible);
  const quiz = types.find(t => t.id === propertySource.type)?.semantics === "quiz";
  const disabled = !canEdit || busy || editing || propertyPresentationFieldDisabled(propertySource, node, preferences.values, quiz, id);
  return <PropertyViewToggle id={id} active={active} disabled={disabled} label={$tr(label)}
    onToggle={() => {
      if (disabled) return;
      const next = active ? "no" : "yes";
      if (onUpdate) onUpdate(id,next);
      else commit(tree.nodes.map(row => row.id === node.id ? updatePropertyPresentationField(row, id, next) : row));
    }} />;
}
