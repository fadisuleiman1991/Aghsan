import type { MultiSortOccurrence } from "./multi-sort-occurrences";
import { isChoiceFilter } from "../../domain/filtering/filtering";
import type { NodeAudit } from "../../domain/trees/node-audit";
import {compareNodePositions} from "../../domain/trees/tree-traversal";
import type { Node } from "../../domain/trees/model";
import { shortcutOriginalColumn } from "../../domain/trees/node-shortcuts";
import type { PresentationField } from "../../domain/trees/presentation-columns";
import { fixedValueOrder, type SortColumn, type TreeSort } from "./fixed-value-order";

import { treeSortColumns } from "./sort-priority";

type ComparatorOptions = {
  sort: TreeSort | null;
  groupedShortcutView: boolean;
  language: string;
  fieldInfo: (key: string) => PresentationField;
  cell: (node: Node, key: string) => string;
  filterValue: (node: Node, key: string) => string;
  auditFor: (id: string) => NodeAudit | undefined;
};

/** Shared ordering for display and export. Resolve field metadata once per sort. */
export function createTreeNodeComparator({ sort, ...options }: ComparatorOptions) {
  const columns = treeSortColumns(sort);
  if (!columns.length) return undefined;
  const compareText = new Intl.Collator(options.language, { numeric: true }).compare;
  const comparators = columns.map((column) => columnComparator(column, options, compareText));
  return (a: Node, b: Node, aOccurrence?:MultiSortOccurrence,bOccurrence?:MultiSortOccurrence) => {
    for (const compare of comparators) {
      const result = compare(a, b,aOccurrence,bOccurrence);
      if (result) return result;
    }
    return 0;
  };
}

function columnComparator(
  sort: SortColumn,
  { groupedShortcutView, fieldInfo, cell, filterValue, auditFor }: Omit<ComparatorOptions, "sort">,
  compareText: (x: string, y: string) => number,
) {
  const column = sort.key;
  const dateField =
    column === "nodeCreatedAt" ? "createdAt" : column === "nodeUpdatedAt" ? "updatedAt" : null;
  const field = fieldInfo(column);
  const numeric = !!dateField || field.type === "number";
  const calendar = field.type === "date" && !dateField;
  const order =
    Array.isArray(sort.valueOrder) && isChoiceFilter(field.type)
      ? fixedValueOrder(field.options, sort.valueOrder)
      : [];
  const ranks = new Map(order.map((value, index) => [value, index]));
  // Older saved sorts never contained the empty choice and always put blanks last.
  const ranksEmpty = sort.valueOrder?.includes("") ?? false;
  const dir = sort.dir < 0 ? -1 : 1;

  if (ranks.size) {
    return (a: Node, b: Node,aOccurrence?:MultiSortOccurrence,bOccurrence?:MultiSortOccurrence) => {
      const x = aOccurrence?.key===column?aOccurrence.value:filterValue(a,column);
      const y = bOccurrence?.key===column?bOccurrence.value:filterValue(b,column);
      if (!ranksEmpty && (!x || !y)) return !x ? (!y ? 0 : 1) : -1;
      const left = ranks.get(x);
      const right = ranks.get(y);
      if (left !== undefined && right !== undefined) return dir * (left - right);
      if (left !== undefined || right !== undefined) return left !== undefined ? -1 : 1;
      return dir * compareText(aOccurrence?.key===column?aOccurrence.display:cell(a,column), bOccurrence?.key===column?bOccurrence.display:cell(b,column));
    };
  }

  const value = (node: Node) =>
    column === shortcutOriginalColumn && groupedShortcutView && !node.shortcutTo
      ? cell(node, "name")
      : dateField
        ? String(auditFor(node.id)?.[dateField] ?? "")
        : numeric || calendar
          ? filterValue(node, column)
          : cell(node, column);
  return (a: Node, b: Node,aOccurrence?:MultiSortOccurrence,bOccurrence?:MultiSortOccurrence) => {
    const x = aOccurrence?.key===column?(numeric||calendar?aOccurrence.value:aOccurrence.display):value(a);
    const y = bOccurrence?.key===column?(numeric||calendar?bOccurrence.value:bOccurrence.display):value(b);
    if (calendar) return !x||!y ? (!x?(!y?0:1):-1) : dir*(x<y?-1:x>y?1:0);
    if (column === "nodePosition") return dir * compareNodePositions(x, y);
    if (!numeric) return dir * compareText(x, y);
    if (x.trim() === "" || y.trim() === "") return x.trim() === "" ? (y.trim() === "" ? 0 : 1) : -1;
    return dir * (Number(x) - Number(y));
  };
}
