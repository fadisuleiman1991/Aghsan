import { CodeXml, ListChecks, FolderTree, PanelsTopLeft, Settings, ListTree, Shield, Users } from "lucide-react";
import { messages as m } from "../../shared/i18n/translations";

export const systemTreeOptions = [
  { id: "library", label: m.systemLibraryTree, icon: FolderTree, section: "functional" },
  { id: "permissions", label: m.permissionGroupsTree, icon: Shield, section: "functional" },
  { id: "users", label: m.usersTree, icon: Users, section: "functional" },
  { id: "properties", label: m.systemPropertiesOfProperties, icon: ListTree, section: "functional" },
  { id: "interface", label: m.manageInterface, icon: PanelsTopLeft, section: "technical" },
  { id: "operations", label: m.systemSettingsOperations, icon: Settings, section: "technical" },
  { id: "code", label: m.manageCode, icon: CodeXml, section: "technical" },
  { id: "tests", label: m.manageTests, icon: ListChecks, section: "technical" },
] as const;
export type SystemTreeDestination = (typeof systemTreeOptions)[number]["id"];
export type SystemTreeOption = (typeof systemTreeOptions)[number];
export const systemTreeSections = [
  { id:"functional",label:m.functionalOriginTrees,icon:FolderTree },
  { id:"technical",label:m.technicalOriginTrees,icon:Settings },
] as const;

export function canOpenSystemTree(kind: SystemTreeDestination, canReadSource: boolean, canReadPermissions = true) {
  return kind === "permissions" ? canReadPermissions : kind !== "code" && kind !== "users" || canReadSource;
}
export function visibleSystemTreeOptions(canReadSource: boolean, canReadPermissions = true) {
  return systemTreeOptions.filter(({ id }) => canOpenSystemTree(id, canReadSource, canReadPermissions));
}
export function groupSystemTreeOptions(items: readonly SystemTreeOption[]) {
  return systemTreeSections.map(section=>({...section,items:items.filter(option=>option.section===section.id)})).filter(group=>group.items.length);
}
