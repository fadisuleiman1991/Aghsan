"use client";
import { findNodeProperty } from "../../../../domain/properties/localized-tree-properties";
import type { PropertyDefinition } from "../../../../domain/properties/tree-properties";
import {
  findTranslation,
  nodeTranslationFields,
  type TranslationField,
  updateNodeTranslation,
} from "../../../../domain/trees/manual-data-translations";
import type { Node } from "../../../../domain/trees/model";
import DataTranslationEditor from "../../../../shared/ui/DataTranslationEditor";
import { useWorkspace } from "../../../../workspace/context";

type NodeField = TranslationField & { nodeId: string; propertyId?: string };

export default function BulkTranslations({
  nodes,
  definitions,
  disabled,
  onApplied,
}: {
  nodes: Node[];
  definitions: PropertyDefinition[];
  disabled?: boolean;
  onApplied: () => void;
}) {
  const { tree, commit } = useWorkspace();
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const fields: NodeField[] = nodes.flatMap((node) => {
    const seen = new Set<string>();
    return nodeTranslationFields(node, definitions, true).flatMap((field) => {
      const source = field.source.trim() || "\0" + field.key;
      // Nonblank values share a source translation; blank values are property-specific.
      if (seen.has(source)) return [];
      seen.add(source);
      return [
        {
          ...field,
          nodeId: node.id,
          key: JSON.stringify([node.id, field.key]),
          propertyId: field.key.startsWith("property.") ? field.key.slice(9) : undefined,
          // DataTranslationEditor translates this field's base label separately.
          context: node.name,
        },
      ];
    });
  });
  return (
    <DataTranslationEditor
      fields={fields}
      disabled={disabled}
      read={(field, code) => {
        const node = byId.get(field.nodeId);
        return (
          findTranslation(node?.dataTranslations, field.source, code) ||
          (field.propertyId && node
            ? (findNodeProperty(node.props, field.propertyId)?.translations?.[code] ?? "")
            : "")
        );
      }}
      apply={(edits) => {
        if (!tree || disabled) return;
        const updated = new Map(byId);
        for (const { field, code, value } of edits) {
          const node = updated.get(field.nodeId);
          if (node)
            updated.set(
              node.id,
              updateNodeTranslation(node, field.source, code, value, field.propertyId),
            );
        }
        if (commit(tree.nodes.map((node) => updated.get(node.id) ?? node))) onApplied();
      }}
    >
      {null}
    </DataTranslationEditor>
  );
}
