import { cycleTreeSort, type SortColumn, type TreeSort } from "./fixed-value-order";

export function treeSortColumns(sort: TreeSort | null): readonly SortColumn[] {
  if (!sort) return [];
  const { pinned = [], ...column } = sort;
  // Older settings split explicit priorities and a trailing temporary sort.
  return pinned.some(({ key }) => key === column.key) ? pinned : [...pinned, column];
}

function withPriorities(columns: readonly SortColumn[]): TreeSort | null {
  return columns.length ? { ...columns[0], pinned: columns } : null;
}

export function moveSortPriority(sort: TreeSort | null, key: string, to: number) {
  const columns = [...treeSortColumns(sort)];
  const from = columns.findIndex((column) => column.key === key);
  if (from < 0 || !Number.isInteger(to) || to < 0 || to >= columns.length || to === from)
    return sort;
  columns.splice(to, 0, columns.splice(from, 1)[0]);
  return withPriorities(columns);
}

export function cycleColumnSort(sort: TreeSort | null, key: string, order?: readonly string[]) {
  const columns = treeSortColumns(sort);
  const prior = columns.find((column) => column.key === key);
  const next = cycleTreeSort(prior ?? null, key, order);
  if (!prior) return withPriorities(next ? [...columns, next] : columns);
  return withPriorities(
    columns.flatMap((column) => (column.key === key ? (next ? [next] : []) : [column])),
  );
}

export function setColumnValueOrder(
  sort: TreeSort | null,
  key: string,
  valueOrder?: readonly string[],
) {
  const columns = treeSortColumns(sort);
  const prior = columns.find((column) => column.key === key);
  if (!prior && !valueOrder?.length) return sort;
  const next: SortColumn = valueOrder?.length
    ? { key, dir: 1, valueOrder }
    : { key, dir: prior?.dir ?? 1 };
  return withPriorities(
    prior ? columns.map((column) => (column.key === key ? next : column)) : [...columns, next],
  );
}

export function retainSortColumns(sort: TreeSort | null, allowed: (key: string) => boolean) {
  const columns = treeSortColumns(sort);
  const kept = columns.filter(({ key }) => allowed(key));
  return columns.length === kept.length ? sort : withPriorities(kept);
}

/** In the name-only header, a click selects just that column and alternates direction. */
export function toggleSimpleColumnSort(sort: TreeSort | null, key: string): TreeSort {
  const primary = treeSortColumns(sort)[0];
  return { key, dir: primary?.key === key && primary.dir === 1 ? -1 : 1 };
}
