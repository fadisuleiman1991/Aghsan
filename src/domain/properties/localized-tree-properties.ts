import type { Node, Property } from "../trees/model";
import { findTranslation } from "../trees/manual-data-translations";
import { isTextPropertyType } from "./property-types";
import type { PropertyDefinition, PropertyType } from "./tree-properties";
import { translatedTreeText } from "../trees/translated-tree-text";

/** Only textual fields use the source glossary; typed options and numbers stay canonical. */
export function localizedPropertyValue(
  node: Node,
  p: Property,
  language: string,
  type?: PropertyType,
  dataDictionary?: Readonly<Record<string, string>>,
  definition?: PropertyDefinition,
) {
  // A custom pack does not inherit manual text from its base interface locale.
  const manualValue = dataDictionary === undefined ? p.translations?.[language] : undefined;
  const knownOption = type === "select" && definition?.options.includes(p.value);
  const constant =
    isTextPropertyType(type) &&
    definition?.defaultMode === "constant" &&
    definition.defaultValue === p.value;
  const schemaValue =
    knownOption || constant ? findTranslation(definition?.dataTranslations, p.value, language) : "";
  return (
    manualValue ||
    schemaValue ||
    (type === undefined || isTextPropertyType(type)
      ? translatedTreeText(node, p.value, language, dataDictionary)
      : p.value)
  );
}

export function findNodeProperty(props: readonly Property[], id: string): Property | undefined {
  for (const p of props) {
    if (p.id === id) return p;
    const nested = findNodeProperty(p.children, id);
    if (nested) return nested;
  }
}
