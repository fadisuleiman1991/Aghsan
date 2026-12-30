import { messages } from "../../../shared/i18n/translations";
import { propertyViewMeta as m, propertyViewNames } from "../../../domain/properties/property-tree";
import { propertyFaceVariants } from "./property-view-projection";

export const propertyOperationColumnGroups = [
  { key: "ops:table", label: messages.propertyViewTableGroup, ids: [m.tableVisible, m.tablePinned, m.tableOrder] },
  ...propertyFaceVariants.map(v => ({
    key: "ops:" + v.view + ":" + v.side,
    label: propertyViewNames[v.visible],
    ids: [v.visible, v.name, v.order],
  })),
  { key: "ops:filter", label: messages.propertyViewFilterGroup, ids: [] },
  { key: "ops:sort", label: messages.propertyViewSortGroup, ids: [] },
];
export const propertyOperationColumnKeys = propertyOperationColumnGroups.map(group=>group.key);
export const propertyOperationColumnLabel = (key: string) => propertyOperationColumnGroups.find(g=>g.key === key)?.label;

export const propertyOperationsKeys = ["name", ...propertyOperationColumnKeys];
