export const propertyTypes = ["text", "multiline", "number", "select", "heading"] as const;
export type PropertyType = (typeof propertyTypes)[number];
// Older snapshots used tree as a value-bearing field; never discard its value.
export const canonicalPropertyType = (type: unknown): unknown => type === "tree" ? "text" : type === "category" ? "heading" : type;

export function isTextPropertyType(type: unknown): type is "text" | "multiline" {
  return type === "text" || type === "multiline";
}

export function supportsPropertyExpression(type: unknown): boolean {
  return isTextPropertyType(type) || type === "number";
}
