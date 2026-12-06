import type { Node, Property } from "../trees/model";
import type { PropertyType } from "./tree-properties";
import { translatedTreeText } from "../trees/translated-tree-text";

/** Only textual fields use the source glossary; typed options and numbers stay canonical. */
export function localizedPropertyValue(
  node: Node, p: Property, language: string, type?: PropertyType,
  dataDictionary?: Readonly<Record<string, string>>,
) {
  // A custom pack does not inherit manual text from its base interface locale.
  const manualValue = dataDictionary === undefined ? p.translations?.[language] : undefined;
  return manualValue || (
    type === undefined || type === "text"
      ? translatedTreeText(node, p.value, language, dataDictionary) : p.value
  );
}

export function findNodeProperty(props: readonly Property[], id: string): Property | undefined {
  for (const p of props) {
    if (p.id === id) return p;
    const nested = findNodeProperty(p.children, id);
    if (nested) return nested;
  }
}
