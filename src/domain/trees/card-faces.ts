import { messages } from "../../shared/i18n/translations";
import type { Node } from "./model";
import type { PropertyDefinition, PropertyType } from "../properties/tree-properties";
import { definitionColumns } from "../properties/tree-properties";
import { translatedTreeText } from "./translated-tree-text";
import { findNodeProperty, localizedPropertyValue } from "../properties/localized-tree-properties";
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
export function cardFields(definitions: PropertyDefinition[]) {
  return [
    { key: "name", name: messages.name },
    { key: "description", name: messages.description },
    { key: "image", name: messages.nodeAttachment },
    { key: "color", name: messages.color },
    { key: "kind", name: messages.type },
    ...definitionColumns(definitions).map((c) => ({
      key: c.key,
      name: c.label,
    })),
  ];
}
export function cardValue(
  node: Node, key: string, language: string, propertyTypes?: ReadonlyMap<string, PropertyType>,
  dataDictionary?: Readonly<Record<string, string>>,
) {
  if (key === "name" || key === "description") return translatedTreeText(node, node[key], language, dataDictionary);
  if (!key.startsWith("p:")) return String((node as any)[key] ?? "");
  const id = key.slice(2);
  const p = findNodeProperty(node.props, id);
  return p ? localizedPropertyValue(node, p, language, propertyTypes?.get(id), dataDictionary) : "";
}
export function cardExpression(
  source: string, node: Node, language: string, propertyTypes?: ReadonlyMap<string, PropertyType>,
  dataDictionary?: Readonly<Record<string, string>>,
) {
  return source.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, key: string) =>
    cardValue(node, key, language, propertyTypes, dataDictionary),
  );
}
