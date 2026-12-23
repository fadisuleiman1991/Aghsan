import { CodeXml, ListChecks, FolderTree, PanelsTopLeft, Settings, ListTree } from "lucide-react";
import { messages as m } from "../../shared/i18n/translations";
import { systemTitles } from "./system-tree-builder";

export const systemTreeOptions = [
  { id: "library", label: m.systemLibraryTree, icon: FolderTree },
  { id: "interface", label: systemTitles.interface, icon: PanelsTopLeft },
  { id: "operations", label: systemTitles.operations, icon: Settings },
  { id: "code", label: systemTitles.code, icon: CodeXml },
  { id: "tests", label: systemTitles.tests, icon: ListChecks },
  { id: "properties", label: m.systemPropertiesOfProperties, icon: ListTree },
] as const;
export type SystemTreeDestination = (typeof systemTreeOptions)[number]["id"];
