import type { NameVariants } from "../../domain/library/localized-library-name";
import type { Node } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import {
  definitionTranslationFields,
  definitionTranslationValue,
  findTranslation,
  nodeTranslationFields,
  updateDefinitionTranslation,
  updateNodeTranslation,
  type TranslationField,
  type SchemaTranslationField,
} from "../../domain/trees/manual-data-translations";
import { messages } from "../../shared/i18n/translations";

type ImportField = TranslationField &
  (
    | { kind: "name" }
    | { kind: "node"; nodeId: string }
    | ({ kind: "definition" } & SchemaTranslationField)
  );

export function importTranslationFields(
  nodes: readonly Node[],
  definitions: PropertyDefinition[],
  name: string,
  label: (value: string) => string,
): ImportField[] {
  return [
    ...(name.trim()
      ? [{ key: "tree", kind: "name" as const, label: messages.treeName, source: name, limit: 200 }]
      : []),
    ...definitionTranslationFields(definitions).map((field) => ({
      ...field,
      kind: "definition" as const,
    })),
    ...nodes.flatMap((node) => {
      const seen = new Set<string>();
      return nodeTranslationFields(node, definitions).flatMap((field) => {
        const source = field.source.trim();
        if (seen.has(source)) return [];
        seen.add(source);
        return [
          {
            ...field,
            key: node.id + "." + field.key,
            label:
              node.name === field.source ? field.label : node.name + " · " + label(field.label),
            kind: "node" as const,
            nodeId: node.id,
          },
        ];
      });
    }),
  ];
}

export const importTranslationKey = (field: ImportField) =>
  JSON.stringify([field.key, field.source.trim()]);

export function readImportTranslation(
  field: ImportField,
  language: string,
  nodes: ReadonlyMap<string, Node>,
  definitions: PropertyDefinition[],
) {
  if (field.kind === "node")
    return findTranslation(nodes.get(field.nodeId)?.dataTranslations, field.source, language);
  if (field.kind === "definition") {
    const source = definitionsForId(definitions, field.definitionId);
    return source
      ? definitionTranslationValue([{ ...source, children: [] }], field.source, language)
      : "";
  }
  return "";
}

function definitionsForId(
  definitions: PropertyDefinition[],
  id: string,
): PropertyDefinition | undefined {
  for (const definition of definitions) {
    if (definition.id === id) return definition;
    const child = definitionsForId(definition.children, id);
    if (child) return child;
  }
}

export function applyImportTranslations(
  nodesById: ReadonlyMap<string, Node>,
  definitions: PropertyDefinition[],
  fields: ImportField[],
  entries: Record<string, NameVariants>,
) {
  const nodes = new Map(nodesById);
  let schema = definitions;
  let nameVariants: NameVariants | undefined;
  for (const field of fields) {
    const variants = entries[importTranslationKey(field)];
    if (!variants) continue;
    if (field.kind === "name") {
      nameVariants = variants;
      continue;
    }
    for (const [language, value] of Object.entries(variants)) {
      if (field.kind === "definition")
        schema = updateDefinitionTranslation(schema, field, language, value);
      else {
        const node = nodes.get(field.nodeId);
        if (node) nodes.set(node.id, updateNodeTranslation(node, field.source, language, value));
      }
    }
  }
  return { nodes: [...nodes.values()], definitions: schema, nameVariants };
}
