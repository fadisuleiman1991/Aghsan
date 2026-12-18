import { cycleTreeSort, type SortColumn, type TreeSort } from "./fixed-value-order";

export function pinnedSortColumns(sort: TreeSort | null): readonly SortColumn[] {
  return sort?.pinned ?? [];
}

function temporaryColumn(sort: TreeSort | null): SortColumn | undefined {
  if (!sort || pinnedSortColumns(sort).some(({ key }) => key === sort.key)) return undefined;
  const { pinned: _pinned, ...column } = sort;
  return column;
}

function withPriorities(pinned: readonly SortColumn[], temporary?: SortColumn): TreeSort | null {
  const active = temporary ?? pinned[0];
  return active ? { ...active, ...(pinned.length ? { pinned } : {}) } : null;
}

export function treeSortColumns(sort: TreeSort | null): readonly SortColumn[] {
  const pinned = pinnedSortColumns(sort);
  const temporary = temporaryColumn(sort);
  return temporary ? [...pinned, temporary] : pinned;
}

export function toggleSortPin(sort: TreeSort | null, key: string, valueOrder?: readonly string[]) {
  const pinned = pinnedSortColumns(sort);
  const temporary = temporaryColumn(sort);
  if (pinned.some((column) => column.key === key))
    return withPriorities(
      pinned.filter((column) => column.key !== key),
      temporary,
    );
  const column =
    temporary?.key === key
      ? temporary
      : {
          key,
          dir: 1,
          ...(valueOrder?.length ? { valueOrder } : {}),
        };
  return withPriorities([...pinned, column], temporary?.key === key ? undefined : temporary);
}

export function moveSortPriority(sort: TreeSort | null, key: string, to: number) {
  const pinned = [...pinnedSortColumns(sort)];
  const from = pinned.findIndex((column) => column.key === key);
  if (from < 0 || !Number.isInteger(to) || to < 0 || to >= pinned.length || to === from)
    return sort;
  pinned.splice(to, 0, pinned.splice(from, 1)[0]);
  return withPriorities(pinned, temporaryColumn(sort));
}

export function cycleColumnSort(sort: TreeSort | null, key: string, order?: readonly string[]) {
  const pinned = pinnedSortColumns(sort);
  const temporary = temporaryColumn(sort);
  if (pinned.some((column) => column.key === key))
    return withPriorities(
      pinned.map((column) =>
        column.key === key ? { ...column, dir: column.dir < 0 ? 1 : -1 } : column,
      ),
      temporary,
    );
  return withPriorities(pinned, cycleTreeSort(temporary ?? null, key, order) ?? undefined);
}

export function setColumnValueOrder(
  sort: TreeSort | null,
  key: string,
  valueOrder?: readonly string[],
) {
  const pinned = pinnedSortColumns(sort);
  const temporary = temporaryColumn(sort);
  const update = (column: SortColumn): SortColumn =>
    valueOrder?.length ? { key, dir: 1, valueOrder } : { key, dir: column.dir };
  if (pinned.some((column) => column.key === key))
    return withPriorities(
      pinned.map((column) => (column.key === key ? update(column) : column)),
      temporary,
    );
  if (!valueOrder?.length && temporary?.key !== key) return sort;
  return withPriorities(pinned, update(temporary?.key === key ? temporary : { key, dir: 1 }));
}

export function retainSortColumns(sort: TreeSort | null, allowed: (key: string) => boolean) {
  const pinned = pinnedSortColumns(sort);
  const temporary = temporaryColumn(sort);
  const kept = pinned.filter(({ key }) => allowed(key));
  const next = temporary && allowed(temporary.key) ? temporary : undefined;
  if (pinned.length === kept.length && temporary === next) return sort;
  return withPriorities(kept, next);
}
