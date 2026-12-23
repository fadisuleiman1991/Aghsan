export function columnSortableDom() {
  const carries = new Set();
  const element = () => {
    const attributes = new Map();
    return {
      style: {},
      hasAttribute: (key) => attributes.has(key),
      setAttribute: (key, value) => attributes.set(key, value),
      removeAttribute: (key) => attributes.delete(key),
      appendChild() {},
      querySelectorAll: () => [],
      remove() { carries.delete(this); },
    };
  };
  const doc = {
    createElement: element,
    documentElement: { dir: "" },
    body: { appendChild: (node) => carries.add(node) },
  };
  return {
    carries,
    slot: (dataset, rect) => ({
      dataset,
      ownerDocument: doc,
      getBoundingClientRect: () => rect,
      cloneNode: element,
      closest: () => null,
    }),
  };
}
