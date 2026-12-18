import { propertyApplies } from "../properties/property-applicability";
import { messages } from "../../shared/i18n/translations";
import type { Node } from "./model";
import type { PropertyDefinition, PropertyType } from "../properties/tree-properties";
import { definitionColumns } from "../properties/tree-properties";
import { translatedTreeText } from "./translated-tree-text";
import { findNodeProperty, localizedPropertyValue } from "../properties/localized-tree-properties";
import { nodeAuditLabels } from "./node-audit-columns";
import {
  allowedParentRelationsColumn,
  childRelationsColumn,
  parentRelationColumn,
} from "./node-relations";
import { shortcutOriginalColumn } from "./node-shortcuts";

const relationFieldLabels = {
  [parentRelationColumn]: messages.relationToParent,
  [allowedParentRelationsColumn]: messages.allowedParentRelations,
  [childRelationsColumn]: messages.allowedChildRelations,
};
const shortcutFieldLabels = { [shortcutOriginalColumn]: messages.nodeShortcutTarget };
const cardMetadataLabels = { ...nodeAuditLabels, ...relationFieldLabels, ...shortcutFieldLabels };
export const isCardMetadataField = (key: string) => Object.hasOwn(cardMetadataLabels, key);
export function cardMetadataFields(available: {
  audit: boolean;
  relations: boolean;
  shortcuts: boolean;
}) {
  return Object.entries({
    ...(available.audit && nodeAuditLabels),
    ...(available.relations && relationFieldLabels),
    ...(available.shortcuts && shortcutFieldLabels),
  }).map(([key, name]) => ({ key, name }));
}
export type CardField = { key: string; showName: boolean; expression: string };
export type CardFaces = {
  front: CardField[];
  back: CardField[];
  showBackTitle?: boolean;
};
export const defaultCardFaces: CardFaces = {
  showBackTitle: true,
  front: [{ key: "image", showName: false, expression: "" }],
  back: [{ key: "description", showName: false, expression: "" }],
};
export const cardFacesPreferenceKey = (treeId?: string) =>
  "tree:" + (treeId || "none") + ":cardFaces";
export function cardFields(definitions: PropertyDefinition[], language?: string) {
  return [
    { key: "name", name: messages.name },
    { key: "description", name: messages.description },
    { key: "image", name: messages.nodeAttachment },
    { key: "color", name: messages.color },
    { key: "kind", name: messages.type },
    ...definitionColumns(definitions, "", language).map((c) => ({
      key: c.key,
      name: c.label,
    })),
  ];
}
export function cardValue(
  node: Node,
  key: string,
  language: string,
  propertyTypes?: ReadonlyMap<string, PropertyType>,
  dataDictionary?: Readonly<Record<string, string>>,
  definitions?: ReadonlyMap<string, PropertyDefinition>,
) {
  if (key === "name" || key === "description")
    return translatedTreeText(node, node[key], language, dataDictionary);
  if (!key.startsWith("p:")) return String((node as any)[key] ?? "");
  const id = key.slice(2);
  if (!propertyApplies(definitions?.get(id), node)) return "";
  const p = findNodeProperty(node.props, id);
  return p
    ? localizedPropertyValue(
        node,
        p,
        language,
        propertyTypes?.get(id),
        dataDictionary,
        definitions?.get(id),
      )
    : "";
}
export function cardExpression(
  source: string,
  node: Node,
  language: string,
  propertyTypes?: ReadonlyMap<string, PropertyType>,
  dataDictionary?: Readonly<Record<string, string>>,
  definitions?: ReadonlyMap<string, PropertyDefinition>,
  resolveMetadata?: (key: string) => string,
) {
  return source.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, key: string) =>
    isCardMetadataField(key)
      ? (resolveMetadata?.(key) ?? "")
      : cardValue(node, key, language, propertyTypes, dataDictionary, definitions),
  );
}
