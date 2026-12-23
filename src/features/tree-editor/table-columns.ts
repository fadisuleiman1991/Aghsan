export type TableColumns = {
  // null preserves the responsive default until pinning is explicitly changed.
  pinned: string[] | null;
  hidden: string[];
  pinnedOrder: string[];
  freeOrder: string[];
  quizVisibilityVersion?: 1;
  auditVisibilityVersion?: 1;
  widths?: Record<string, number>;
  simpleHeader?: boolean;
  fitContent?: boolean;
};
// Narrow columns use a name-only header; the full controls need more room.
export const minColumnWidth = 48;
export const fullColumnHeaderMinWidth = 144;
export const maxColumnWidth = 1000;
const minStoredWidth = minColumnWidth;
export function clampColumnWidth(width: number, minimum = minColumnWidth) {
  return Math.round(Math.max(minimum, Math.min(maxColumnWidth, width)));
}
export function columnResizeWidth(initial: number, deltaX: number, direction: "ltr" | "rtl") {
  return clampColumnWidth(
    initial + (direction === "rtl" ? -deltaX : deltaX),
    Math.min(initial, minColumnWidth),
  );
}
export function normalizeColumnWidths(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key, width]) => key.length <= 500 && typeof width === "number" && Number.isFinite(width),
      )
      .map(([key, width]) => [key, clampColumnWidth(width, minStoredWidth)]),
  );
}
export function contentColumnWidths<T>(keys: readonly string[], rows: readonly T[],
  value: (row: T, key: string) => { text: string; extra: number },
  measure: (text: string) => number,
): Record<string, number> {
  return Object.fromEntries(keys.map(key => {
    let widest = minColumnWidth;
    for (const row of rows) {
      const { text, extra } = value(row, key);
      for (const line of text.split(/\r?\n/)) {
        widest = Math.max(widest, measure(line) + extra);
        if (widest >= maxColumnWidth) break;
      }
      if (widest >= maxColumnWidth) break;
    }
    return [key, clampColumnWidth(Math.ceil(widest))];
  }));
}
const unique = (values: string[]) => [...new Set(values)];
export function normalizeColumns(
  value: unknown,
  keys: string[],
  auditKeys: string[] = [],
  defaultHidden: string[] = [],
): TableColumns {
  const record = value && typeof value === "object" ? (value as Partial<TableColumns>) : {};
  const strings = (v: unknown) =>
    Array.isArray(v)
      ? unique(v.filter((key): key is string => typeof key === "string" && key.length <= 500))
      : [];
  const widths = normalizeColumnWidths(record.widths);
  const previousKeys = new Set([...strings(record.freeOrder), ...strings(record.pinnedOrder)]);
  const defaults = defaultHidden.filter((key) => keys.includes(key) && !previousKeys.has(key));
  return {
    ...(Object.keys(widths).length ? { widths } : {}),
    ...(record.simpleHeader === true ? { simpleHeader: true } : {}),
    ...(record.fitContent === true ? { fitContent: true } : {}),
    pinned: Array.isArray(record.pinned) ? strings(record.pinned) : null,
    hidden:
      record.auditVisibilityVersion === 1
        ? unique([...strings(record.hidden), ...defaults])
        : unique([...strings(record.hidden), ...auditKeys, ...defaults]),
    ...(record.auditVisibilityVersion === 1 || auditKeys.length > 0
      ? { auditVisibilityVersion: 1 as const }
      : {}),
    ...(record.quizVisibilityVersion === 1 ? { quizVisibilityVersion: 1 as const } : {}),
    // Keep absent definitions too, so restoring a property restores its position.
    pinnedOrder: unique([...strings(record.pinnedOrder), ...keys]),
    freeOrder: unique([...strings(record.freeOrder), ...keys]),
  };
}
export function columnRegions(state: TableColumns, keys: string[], mobile: boolean) {
  const pinnedSet = new Set(state.pinned ?? (mobile ? [] : ["name"]));
  const available = new Set(keys.filter((key) => !state.hidden.includes(key)));
  return {
    pinned: state.pinnedOrder.filter((key) => available.has(key) && pinnedSet.has(key)),
    free: state.freeOrder.filter((key) => available.has(key) && !pinnedSet.has(key)),
  };
}
export function toggleColumn(
  state: TableColumns,
  key: string,
  keys: string[],
  mobile: boolean,
): TableColumns {
  const pinned = new Set(state.pinned ?? (mobile ? [] : ["name"]));
  if (!keys.includes(key)) return state;
  pinned.has(key) ? pinned.delete(key) : pinned.add(key);
  return { ...state, pinned: [...pinned] };
}
export function bulkColumnVisibility(
  state: TableColumns, keys: readonly string[], required: readonly string[], visible: boolean,
): TableColumns {
  const hidden = state.hidden.filter((key) => !keys.includes(key));
  return { ...state, hidden: visible ? hidden : [...hidden, ...keys.filter((key) => !required.includes(key))] };
}

export function bulkColumnPinning(
  state: TableColumns, keys: readonly string[], mobile: boolean, pinned: boolean,
): TableColumns {
  const previous = state.pinned ?? (mobile ? [] : ["name"]);
  const other = previous.filter((key) => !keys.includes(key));
  return { ...state, pinned: pinned ? [...other, ...keys] : other };
}

export function moveColumn(
  state: TableColumns,
  source: string,
  target: string,
  keys: string[],
  mobile: boolean,
): TableColumns {
  if (source === target) return state;
  const regions = columnRegions(state, keys, mobile);
  const region = regions.pinned.includes(source) ? "pinned" : "free";
  const visible = regions[region];
  if (!visible.includes(source) || !visible.includes(target)) return state;
  const next = [...visible];
  next.splice(next.indexOf(source), 1);
  next.splice(visible.indexOf(target), 0, source);
  const active = new Set(visible);
  let index = 0;
  const orderKey = region === "pinned" ? "pinnedOrder" : "freeOrder";
  // Reorder only active slots. Inactive columns keep their remembered ranks.
  return {
    ...state,
    [orderKey]: state[orderKey].map((key) => (active.has(key) ? next[index++] : key)),
  };
}
