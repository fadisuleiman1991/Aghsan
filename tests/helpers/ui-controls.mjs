import React from "react";

// Node's renderer has no DOM; the closed Radix menus only subscribe to keyboard modality.
export function menuDocument(properties = {}) {
  return Object.assign(new EventTarget(), properties);
}
export function mockMenuDocument() {
  globalThis.document ??= menuDocument();
}

export async function makePromptWrapper() {
  const { AppPromptContext } = await import("../../src/shared/ui/AppPrompts.tsx");
  return (child, methods = {}) => React.createElement(AppPromptContext.Provider, {
    value: { confirmAction: async () => false, requestText: async () => null, ...methods },
  }, child);
}

export const optionsOf = menu => React.Children.toArray(menu.props.children).flat(Infinity)
  .filter(node => React.isValidElement(node) && node.type === "option").map(node => node.props.value);
