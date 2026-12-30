import {propertyLinkDisplay} from "./link-property-value";
import {propertyValues} from "./multiple-property-values";
import {propertyDateValue} from "./typed-property-values";
import type { Node, Property } from "../trees/model";
import { findTranslation } from "../trees/manual-data-translations";
import { isFreeTextPropertyValue, hasPropertyOptions } from "./property-types";
import type { PropertyDefinition, PropertyType } from "./tree-properties";
import { translatedTreeText } from "../trees/translated-tree-text";

/** Only textual fields use the source glossary; typed options and numbers stay canonical. */
function localizedScalarPropertyValue(
  node: Node,
  p: Property,
  language: string,
  type?: PropertyType,
  dataDictionary?: Readonly<Record<string, string>>,
  definition?: PropertyDefinition,
) {
  if(type === "date") return propertyDateValue(p.value,language);
  if(type === "file") return p.value;
  if(type === "link") return propertyLinkDisplay(p.value);
  // A custom pack does not inherit manual text from its base interface locale.
  const manualValue = dataDictionary === undefined ? p.translations?.[language] : undefined;
  const knownOption = hasPropertyOptions(type) && definition?.options.includes(p.value);
  const freeText = isFreeTextPropertyValue({type,options:definition?.options},p.value);
  const constant =
    freeText &&
    definition?.defaultMode === "constant" &&
    definition.defaultValue === p.value;
  const schemaValue =
    knownOption || constant ? findTranslation(definition?.dataTranslations, p.value, language) : "";
  return (
    manualValue ||
    schemaValue ||
    (type === undefined || freeText
      ? translatedTreeText(node, p.value, language, dataDictionary)
      : p.value)
  );
}

export function localizedPropertyValues(
  node:Node,p:Property,language:string,type?:PropertyType,
  dataDictionary?:Readonly<Record<string,string>>,definition?:PropertyDefinition,
):string[] {
  // An intentionally blank canonical field can still have explicit values
  // in other languages (e.g. German vocabulary with Arabic/English meaning).
  // Keep the localized value searchable instead of dropping the scalar.
  if(p.values===undefined&&!p.value) {
    const localized=localizedScalarPropertyValue(node,p,language,type,dataDictionary,definition);
    return localized ? [localized] : [];
  }
  return propertyValues(p).map((value,index)=>localizedScalarPropertyValue(node,{...p,value,translations:index===0?p.translations:undefined},language,type,dataDictionary,definition));
}
export function localizedPropertyValue(
  node:Node,p:Property,language:string,type?:PropertyType,
  dataDictionary?:Readonly<Record<string,string>>,definition?:PropertyDefinition,
):string {
  return p.values===undefined?localizedScalarPropertyValue(node,p,language,type,dataDictionary,definition):
    localizedPropertyValues(node,p,language,type,dataDictionary,definition).join(" · ");
}

export function findNodeProperty(props: readonly Property[], id: string): Property | undefined {
  for (const p of props) {
    if (p.id === id) return p;
    const nested = findNodeProperty(p.children, id);
    if (nested) return nested;
  }
}
