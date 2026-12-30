export const managedConfigKey = "account:appManagement";
export const desktopGroups = ["views", "selection", "utilities", "search", "edit"] as const;
export type DesktopGroup = (typeof desktopGroups)[number];
export const utilityIds = ["savedViews", "favorites", "translation", "results"] as const;
export type Utility = (typeof utilityIds)[number];
export const utilityShortcutIds = ["favorites", "savedViews", "translation", "results"] as const;
export type UtilityShortcut = (typeof utilityShortcutIds)[number];
export const viewShortcutIds = ["viewTree", "viewGrid", "viewTable", "viewSlides"] as const;
export const controlShortcutIds = [...utilityShortcutIds, ...viewShortcutIds] as const;
export type ControlShortcut = (typeof controlShortcutIds)[number];
export const editableCommands = [
  "add",
  "save",
  "undo",
  "redo",
  "search",
  "duplicate",
  "selectAll",
  "nodeMenu",
  ...controlShortcutIds,
] as const;
export type EditableCommand = (typeof editableCommands)[number];
export type ShortcutChoice = "default" | "off" | `digit${number}`;
export const headerControlIds = ["language", "theme", "help", "promo", "home"] as const;
export type HeaderControl = (typeof headerControlIds)[number];
export const optionalHeaderControls = ["theme", "help", "promo"] as const;
export type OptionalHeaderControl = (typeof optionalHeaderControls)[number];
export const utilityPlacements = ["primary", "secondary"] as const;
export type UtilityPlacement = (typeof utilityPlacements)[number];
export const viewTabIds = ["tree", "table", "grid", "slides"] as const;
const previousDefaultViewTabs = ["tree", "grid", "table", "slides"] as const;
export type ViewTab = (typeof viewTabIds)[number];
export type ToolbarSize = "desktop" | "compact";
export type ManagementConfig = {
  groups: DesktopGroup[];
  headerControls: HeaderControl[];
  hiddenHeader: OptionalHeaderControl[];
  viewTabs: ViewTab[];
  utilities: Record<ToolbarSize, Utility[]>;
  hidden: Record<ToolbarSize, Utility[]>;
  secondaryUtilities: Record<ToolbarSize, Utility[]>;
  operationPositions?: { id: string; parent: string; order: number }[];
  shortcuts: Partial<Record<EditableCommand, ShortcutChoice>>;
};
export const defaultUtilityOrder: Record<ToolbarSize, readonly Utility[]> = {
  desktop: utilityIds,
  compact: utilityIds,
};
export function defaultManagementConfig(): ManagementConfig {
  return {
    groups: [...desktopGroups],
    headerControls: [...headerControlIds],
    hiddenHeader: [],
    viewTabs: [...viewTabIds],
    utilities: { desktop: [...utilityIds], compact: [...defaultUtilityOrder.compact] },
    hidden: { desktop: [], compact: [] },
    secondaryUtilities: { desktop: [], compact: [] },
    shortcuts: {},
  };
}
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
function pick<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  return Array.isArray(value)
    ? [...new Set<T>(value.filter((item): item is T => allowed.includes(item)))]
    : [];
}
function ordered<T extends string>(value: unknown, defaults: readonly T[]): T[] {
  const valid = pick(value, defaults);
  return [...valid, ...defaults.filter((item) => !valid.includes(item))];
}
function utilityOrder(value: unknown, size: ToolbarSize) {
  const priorDefault =
    size === "desktop"
      ? "favorites,savedViews,translation,results"
      : "translation,savedViews,favorites,results";
  return Array.isArray(value) && value.join() === priorDefault
    ? [...defaultUtilityOrder[size]]
    : ordered(value, defaultUtilityOrder[size]);
}
export function normalizeManagementConfig(value: unknown): ManagementConfig {
  const data = object(value),
    utilities = object(data.utilities),
    hidden = object(data.hidden),
    secondary = object(data.secondaryUtilities),
    keys = object(data.shortcuts);
  const shortcuts: ManagementConfig["shortcuts"] = {};
  const claimed = new Set<string>();
  for (const command of editableCommands) {
    const key = keys[command];
    if (key === "off") shortcuts[command] = key;
    else if (typeof key === "string" && /^digit[1-9]$/.test(key) && !claimed.has(key)) {
      claimed.add(key);
      shortcuts[command] = key as ShortcutChoice;
    }
  }
  return {
    groups: ordered(data.groups, desktopGroups),
    headerControls: Array.isArray(data.headerControls) && data.headerControls.join() === "language,theme,help,home"
      ? [...headerControlIds]
      : ordered(data.headerControls, headerControlIds),
    hiddenHeader: pick(data.hiddenHeader, optionalHeaderControls),
    viewTabs:
      Array.isArray(data.viewTabs) && data.viewTabs.join() === previousDefaultViewTabs.join()
        ? [...viewTabIds]
        : ordered(data.viewTabs, viewTabIds),
    utilities: {
      desktop: utilityOrder(utilities.desktop, "desktop"),
      compact: utilityOrder(utilities.compact, "compact"),
    },
    hidden: {
      desktop: pick(hidden.desktop, utilityIds),
      compact: pick(hidden.compact, utilityIds),
    },
    secondaryUtilities: {
      desktop: pick(secondary.desktop, utilityIds),
      compact: pick(secondary.compact, utilityIds),
    },
    ...(Array.isArray(data.operationPositions)
      ? {
          operationPositions: data.operationPositions
            .slice(0, 200)
            .filter(
              (entry): entry is { id: string; parent: string; order: number } =>
                !!entry &&
                typeof entry === "object" &&
                typeof entry.id === "string" &&
                entry.id.length <= 75 &&
                typeof entry.parent === "string" &&
                entry.parent.length <= 75 &&
                Number.isInteger(entry.order) &&
                entry.order >= 0 &&
                entry.order < 200,
            ),
        }
      : {}),
    shortcuts,
  };
}
export function shiftOrder<T>(items: readonly T[], item: T, by: -1 | 1): T[] {
  const list = [...items],
    from = list.indexOf(item),
    to = from + by;
  if (from >= 0 && to >= 0 && to < list.length) [list[from], list[to]] = [list[to], list[from]];
  return list;
}

/** Reset positions only: hidden controls, shortcuts, and unrelated settings stay as they were. */
export function resetInterfacePositions(config: ManagementConfig): ManagementConfig {
  const { groups, headerControls, viewTabs, utilities, secondaryUtilities } =
    defaultManagementConfig();
  return { ...config, groups, headerControls, viewTabs, utilities, secondaryUtilities };
}
export function interfacePositionsMatch(a: ManagementConfig, b: ManagementConfig) {
  return (
    (["groups", "headerControls", "viewTabs"] as const).every(
      (key) => a[key].join() === b[key].join(),
    ) &&
    (["desktop", "compact"] as const).every(
      (key) =>
        a.utilities[key].join() === b.utilities[key].join() &&
        sameSet(a.secondaryUtilities[key], b.secondaryUtilities[key]),
    )
  );
}

function sameSet<T>(a: readonly T[], b: readonly T[]) {
  return a.length === b.length && a.every((value) => b.includes(value));
}
export function interfaceLayoutMatches(a: ManagementConfig, b: ManagementConfig) {
  return (
    interfacePositionsMatch(a, b) &&
    sameSet(a.hiddenHeader, b.hiddenHeader) &&
    sameSet(a.hidden.desktop, b.hidden.desktop) &&
    sameSet(a.hidden.compact, b.hidden.compact)
  );
}
export function resetInterfaceLayout(config: ManagementConfig): ManagementConfig {
  return {
    ...resetInterfacePositions(config),
    hiddenHeader: [],
    hidden: { desktop: [], compact: [] },
  };
}
export function applyInterfaceLayout(current: unknown, layout: ManagementConfig): ManagementConfig {
  const prior = normalizeManagementConfig(current);
  return normalizeManagementConfig({
    ...layout,
    operationPositions: prior.operationPositions,
    shortcuts: prior.shortcuts,
  });
}
