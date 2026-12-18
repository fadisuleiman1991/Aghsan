/** Stored sorts use raw values, not the current display language. */
export type SortColumn = { key: string; dir: number; valueOrder?: readonly string[] };
export type TreeSort = SortColumn & { pinned?: readonly SortColumn[] };

export function fixedValueOrder(options: readonly string[], saved: unknown): string[] {
  // The same empty string used by the filter represents an unset value.
  const available = new Set([...options.filter(Boolean), ""]);
  const ordered: string[] = [];
  if (Array.isArray(saved)) {
    for (const value of saved)
      if (typeof value === "string" && available.delete(value)) ordered.push(value);
  }
  return [...ordered, ...available];
}

export function moveFixedValue(order: readonly string[], value: string, delta: -1 | 1) {
  const from = order.indexOf(value);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= order.length) return [...order];
  const next = [...order];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Preserve the usual click cycle for both fixed-value and ordinary columns. */
export function cycleTreeSort(
  current: TreeSort | null,
  key: string,
  savedOrder?: unknown,
): TreeSort | null {
  if (current?.key === key && current.dir < 0) return null;
  const order = current?.key === key ? current.valueOrder : savedOrder;
  return {
    key,
    dir: current?.key === key ? -current.dir : 1,
    ...(Array.isArray(order) && order.length ? { valueOrder: order } : {}),
  };
}
