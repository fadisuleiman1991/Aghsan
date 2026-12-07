export const propertyTypes = ["text", "multiline", "number", "select", "tree"] as const;
export type PropertyType = (typeof propertyTypes)[number];

export function isTextPropertyType(type: unknown): type is "text" | "multiline" {
  return type === "text" || type === "multiline";
}
