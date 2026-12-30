import {
  desktopGroups,
  utilityIds,
  optionalHeaderControls,
  viewTabIds,
  type DesktopGroup,
  type HeaderControl,
  type ManagementConfig,
  type OptionalHeaderControl,
  type ToolbarSize,
  type Utility,
  type UtilityPlacement,
  type ViewTab,
} from "../../shared/preferences/management-config";
import type { DropZone } from "../tree-editor/drop-zone";

type LayoutItem =
  | { kind: "group"; id: DesktopGroup }
  | { kind: "header"; id: HeaderControl }
  | { kind: "view"; id: ViewTab }
  | { kind: "utility"; id: Utility };
const headerNodes: Partial<Record<string, HeaderControl>> = {
  "header-locale": "language",
  "header-theme": "theme",
  "header-help": "help",
  "header-promo": "promo",
  "header-home": "home",
};
const groupNodes = new Map(desktopGroups.map((id) => ["group-" + id, id]));
const viewNodes = new Map(viewTabIds.map((id) => ["toolbar-" + id, id]));
const utilityNodes = new Map(utilityIds.map((id) => ["utility-" + id, id]));
export const primaryUtilityNode = "group-utilities";
export const secondaryUtilityNode = "group-secondary-utilities";

export function interfaceItem(nodeId: string): LayoutItem | null {
  const header = Object.hasOwn(headerNodes, nodeId) && headerNodes[nodeId];
  if (header) return { kind: "header", id: header };
  const group = groupNodes.get(nodeId);
  if (group) return { kind: "group", id: group };
  const view = viewNodes.get(nodeId);
  if (view) return { kind: "view", id: view };
  const utility = utilityNodes.get(nodeId);
  return utility ? { kind: "utility", id: utility } : null;
}
function optionalHeader(id: HeaderControl): id is OptionalHeaderControl {
  return (optionalHeaderControls as readonly HeaderControl[]).includes(id);
}
export function canHideInterfaceItem(nodeId: string) {
  const item = interfaceItem(nodeId);
  return !!item && (item.kind === "utility" || (item.kind === "header" && optionalHeader(item.id)));
}
export function interfaceItemHidden(config: ManagementConfig, nodeId: string, size: ToolbarSize) {
  const item = interfaceItem(nodeId);
  if (item?.kind === "header" && optionalHeader(item.id))
    return config.hiddenHeader.includes(item.id);
  if (item?.kind === "utility") return config.hidden[size].includes(item.id);
  return false;
}
export function toggleInterfaceHidden(
  config: ManagementConfig,
  nodeId: string,
  size: ToolbarSize,
): ManagementConfig {
  const item = interfaceItem(nodeId);
  const toggle = <T>(list: T[], id: T) =>
    list.includes(id) ? list.filter((value) => value !== id) : [...list, id];
  if (item?.kind === "header" && optionalHeader(item.id))
    return { ...config, hiddenHeader: toggle(config.hiddenHeader, item.id) };
  if (item?.kind === "utility")
    return {
      ...config,
      hidden: { ...config.hidden, [size]: toggle(config.hidden[size], item.id) },
    };
  return config;
}
export function utilityPlacement(
  config: ManagementConfig,
  id: Utility,
  size: ToolbarSize,
): UtilityPlacement {
  return config.secondaryUtilities[size].includes(id) ? "secondary" : "primary";
}
export function placedUtilities(
  config: ManagementConfig,
  size: ToolbarSize,
  placement: UtilityPlacement,
  visible = false,
) {
  return config.utilities[size].filter(
    (id) =>
      utilityPlacement(config, id, size) === placement &&
      (!visible || !config.hidden[size].includes(id)),
  );
}
function moveBlock<T extends string>(
  original: readonly T[],
  sources: ReadonlySet<string>,
  target: T | undefined,
  zone: DropZone,
): T[] {
  const moving = original.filter((id) => sources.has(id));
  const result = original.filter((id) => !sources.has(id));
  const targetIndex = target === undefined ? -1 : result.indexOf(target);
  const index = targetIndex < 0 ? result.length : targetIndex + (zone === "before" ? 0 : 1);
  result.splice(index, 0, ...moving);
  return result;
}
export function moveInterfaceItems(
  config: ManagementConfig,
  nodeIds: readonly string[],
  targetId: string,
  zone: DropZone,
  size: ToolbarSize,
): ManagementConfig | null {
  if (!nodeIds.length || nodeIds.includes(targetId)) return null;
  const source = nodeIds.map(interfaceItem);
  const anchor = source[0];
  if (!anchor || !source.every((item) => item && item.kind === anchor.kind)) return null;
  const target = interfaceItem(targetId);
  const sources = new Set(source.flatMap((item) => (item ? [item.id] : [])));
  const slot =
    targetId === primaryUtilityNode
      ? "primary"
      : targetId === secondaryUtilityNode
        ? "secondary"
        : null;
  if (zone === "inside" && (!slot || anchor.kind !== "utility")) return null;
  if (anchor.kind === "utility") {
    const placement =
      zone === "inside" && slot
        ? slot
        : target?.kind === "utility"
          ? utilityPlacement(config, target.id, size)
          : null;
    if (!placement) return null;
    const targetUtility = target?.kind === "utility" ? target.id : undefined;
    const ordered = moveBlock(config.utilities[size], sources, targetUtility, zone);
    const secondaryUtilities = ordered.filter((id) =>
      sources.has(id)
        ? placement === "secondary"
        : utilityPlacement(config, id, size) === "secondary",
    );
    return {
      ...config,
      utilities: { ...config.utilities, [size]: ordered },
      secondaryUtilities: { ...config.secondaryUtilities, [size]: secondaryUtilities },
    };
  }
  if (!target || target.kind !== anchor.kind) return null;
  if (anchor.kind === "header" && target.kind === "header")
    return {
      ...config,
      headerControls: moveBlock(config.headerControls, sources, target.id, zone),
    };
  if (anchor.kind === "view" && target.kind === "view")
    return { ...config, viewTabs: moveBlock(config.viewTabs, sources, target.id, zone) };
  if (anchor.kind === "group" && target.kind === "group")
    return { ...config, groups: moveBlock(config.groups, sources, target.id, zone) };
  return null;
}
export function listSiblingInterfaceNodes(
  config: ManagementConfig,
  anchor: string,
  size: ToolbarSize,
): string[] {
  const item = interfaceItem(anchor);
  if (item?.kind === "group") return config.groups.map((id) => "group-" + id);
  if (item?.kind === "view") return config.viewTabs.map((id) => "toolbar-" + id);
  if (item?.kind === "utility")
    return placedUtilities(config, size, utilityPlacement(config, item.id, size)).map(
      (id) => "utility-" + id,
    );
  if (item?.kind === "header")
    return config.headerControls.map(
      (idObject) => Object.keys(headerNodes).find((nodeId) => headerNodes[nodeId] === idObject)!,
    );
  return [];
}
