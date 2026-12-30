import { messages } from "../../shared/i18n/translations";
export const propertyTypes = ["heading", "text", "multiline", "number", "date", "select", "selectText", "file", "link"] as const;
export type PropertyType = (typeof propertyTypes)[number];
export const propertyTypeLabels:Record<PropertyType,string> = {
  heading:messages.propertyHeadingOnly,text:messages.text,multiline:messages.multilineTextField,
  number:messages.number,date:messages.datePropertyType,select:messages.allowedValues,
  selectText:messages.allowedValuesAndText,file:messages.nodeAttachment,link:messages.linkPropertyType,
};
export const propertyTypeGroups: readonly { label:string;types:readonly PropertyType[] }[] = [
  {label:messages.propertyKindsStructure,types:["heading"]},
  {label:messages.propertyKindsText,types:["text","multiline"]},
  {label:messages.propertyKindsNumberDate,types:["number","date"]},
  {label:messages.propertyKindsChoices,types:["select","selectText"]},
  {label:messages.propertyKindsAttachments,types:["file","link"]},
];
export function propertyTypeGroupLabels(t:(message:string)=>string) {
  return Object.fromEntries(propertyTypeGroups.flatMap(group=>group.types.map(type=>[type,t(group.label)])));
}
// Older snapshots used tree as a value-bearing field; never discard its value.
export const canonicalPropertyType = (type: unknown): unknown => type === "tree" ? "text" : type === "category" ? "heading" : type;

export function isTextPropertyType(type: unknown): type is "text" | "multiline" {
  return type === "text" || type === "multiline";
}

export function supportsPropertyExpression(type: unknown): boolean {
  return isTextPropertyType(type) || type === "number";
}

/** Both option-bearing kinds share the same schema; only select is strict. */
export function hasPropertyOptions(type: unknown): type is "select" | "selectText" {
  return type === "select" || type === "selectText";
}
/** Free text of the hybrid type is translatable, but option identities remain canonical. */
export function isFreeTextPropertyValue(definition: { type: unknown; options?: readonly string[] }, value: string) {
  return isTextPropertyType(definition.type) ||
    (definition.type === "selectText" && !definition.options?.includes(value));
}

/** Match the persisted option identity: trimmed, nonempty, case-sensitive. Blank
 * lines in a live textarea are not values, so adding a new line is harmless. */
export function duplicateAllowedValue(values: string | readonly string[]): string | undefined {
  const options = typeof values === "string" ? values.split(/\r?\n/) : values;
  const seen = new Set<string>();
  for (const raw of options) {
    const value = raw.trim();
    if (!value) continue;
    if (seen.has(value)) return value;
    seen.add(value);
  }
}
