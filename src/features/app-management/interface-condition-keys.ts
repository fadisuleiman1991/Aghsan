/** Virtual interface occurrence metadata, never a persisted content property. */
// Reuse the pre-existing layout-visibility column: five columns, not six.
export const interfaceVisibilityProperty = "sys-visibility";
export const visibilityKindProperty = "sys-condition-visibility-kind";
export const visibilityDescriptionProperty = "sys-condition-visibility-description";
export const activationKindProperty = "sys-condition-activation-kind";
export const activationDescriptionProperty = "sys-condition-activation-description";
export const interfaceConditionProperties = [
  interfaceVisibilityProperty, visibilityKindProperty, visibilityDescriptionProperty,
  activationKindProperty, activationDescriptionProperty,
] as const;
export type InterfaceConditionProperty = typeof interfaceConditionProperties[number];
export const retiredInterfaceConditionColumns = [
  "p:sys-visibility-condition", "p:sys-activation-condition",
  "p:sys-condition-effect", "p:sys-condition-kind", "p:sys-condition-text",
] as const;
export function isInterfaceConditionColumn(treeId: string | undefined, key: string) {
  return treeId === "system-interface" && interfaceConditionProperties.some(id => key === "p:"+id);
}
export function isRetiredInterfaceConditionColumn(key: string) {
  return retiredInterfaceConditionColumns.some(id=>id===key);
}

// The icon belongs to each interface occurrence, not its shortcut target.
export const interfaceIconProperty = "sys-icon";
export function isInterfaceIconColumn(treeId: string | undefined, key: string) {
  return treeId === "system-interface" && key === "p:" + interfaceIconProperty;
}
export function isInterfaceOccurrenceColumn(treeId: string | undefined, key: string) {
  return isInterfaceConditionColumn(treeId, key) || isInterfaceIconColumn(treeId, key);
}
