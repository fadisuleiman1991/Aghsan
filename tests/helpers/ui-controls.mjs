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

export const optionsOf = menu => {
 const collect=children=>React.Children.toArray(children).flatMap(node=>React.isValidElement(node)?node.type==="option"?[node.props.value]:collect(node.props.children):[]);
 return collect(menu.props.children);
};

// Open nonmodal Radix popovers in the renderer; no synthetic layout claims.
export function mockOpenPopoverDocument() {
  const priorDocument=globalThis.document, priorWindow=globalThis.window;
  const body={
    firstElementChild:null,lastElementChild:null,
    insertAdjacentElement(position,element){if(position==="afterbegin")this.firstElementChild=element;else this.lastElementChild=element;},
  };
  globalThis.document=Object.assign(new EventTarget(),priorDocument??{},{
    body,
    createElement(){return {style:{},setAttribute(){},remove(){}};},
    getElementById(){return null;},
  });
  globalThis.window=priorWindow??Object.assign(new EventTarget(),{setTimeout,clearTimeout,requestAnimationFrame:globalThis.requestAnimationFrame});
  return ()=>{if(priorDocument)globalThis.document=priorDocument;else delete globalThis.document;
    if(priorWindow)globalThis.window=priorWindow;else delete globalThis.window;};
}
