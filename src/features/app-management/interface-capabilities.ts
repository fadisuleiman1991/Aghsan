import { messages as m } from "../../shared/i18n/translations";
import { canHideInterfaceItem, interfaceItem } from "./interface-layout";
import type { SystemEntry } from "./system-tree-model";
import { defaultRule, type FilterRule } from "../../domain/filtering/filtering";

const capabilityLabels = {
  hide: m.systemCapabilityHide,
  shortcut: m.systemCapabilityShortcut,
  move: m.systemCapabilityMove,
  edit: m.systemCapabilityEdit,
  file: m.systemCapabilityFile,
};

export const interfaceCapabilities = (
  Object.keys(capabilityLabels) as (keyof typeof capabilityLabels)[]
).map((id) => ({
  id,
  label: capabilityLabels[id],
}));
export type InterfaceCapability = (typeof interfaceCapabilities)[number]["id"];
export const capabilityProperty = "sys-capabilities";
export const capabilityColumn = "p:" + capabilityProperty;
const known = new Set<string>(interfaceCapabilities.map(({ id }) => id));
export const capabilityValues = (value: string): InterfaceCapability[] => [
  ...new Set(value.split(",").filter((id): id is InterfaceCapability => known.has(id))),
];

export function interfaceCapabilityValues(
  id: string,
  entry: SystemEntry,
  canReadSource: boolean,
): Record<InterfaceCapability, boolean> {
  return {
    hide: canHideInterfaceItem(id),
    shortcut: !!entry.shortcutCommand,
    move: !!interfaceItem(id),
    edit: entry.binding?.kind === "setting",
    file: canReadSource && !!entry.path,
  };
}

export const isCapabilityColumn = (column: string) => column === capabilityColumn;
const oldColumn = (id: InterfaceCapability) => "p:sys-capability-" + id;

export function selectedCapabilities(filters: Record<string, FilterRule>): InterfaceCapability[] {
  const rule = filters[capabilityColumn];
  if (rule && rule.operator === "equals" && !rule.exclude)
    return capabilityValues(rule.values?.join(",") || rule.value);
  if (rule) return [];
  return interfaceCapabilities.flatMap(({ id }) => {
    const f = filters[oldColumn(id)];
    return f?.operator === "equals" &&
      !f.exclude &&
      f.values?.length === 1 &&
      f.values[0] === "available"
      ? [id]
      : [];
  });
}

export function assignCapabilityFilters(
  filters: Record<string, FilterRule>,
  selected: readonly InterfaceCapability[],
) {
  const next = { ...filters };
  delete next[capabilityColumn];
  for (const { id } of interfaceCapabilities) delete next[oldColumn(id)];
  if (selected.length) next[capabilityColumn] = { ...defaultRule("select"), values: [...selected] };
  return next;
}

export function migrateCapabilityFilters(filters: Record<string, FilterRule>) {
  return interfaceCapabilities.some(({ id }) => Object.hasOwn(filters, oldColumn(id))) &&
    !filters[capabilityColumn]
    ? assignCapabilityFilters(filters, selectedCapabilities(filters))
    : filters;
}

export function compileCapabilityFilter(rule: FilterRule) {
  const selected = capabilityValues(rule.values?.join(",") || rule.value);
  return {
    error: null,
    test: (value: string) => {
      const actual = capabilityValues(value);
      const matches =
        rule.operator === "empty"
          ? actual.length === 0
          : rule.operator === "notEmpty"
            ? actual.length > 0
            : selected.every((id) => actual.includes(id));
      return rule.exclude ? !matches : matches;
    },
  };
}
