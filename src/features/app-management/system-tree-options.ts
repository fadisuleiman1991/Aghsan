import { CodeXml, FolderTree, PanelsTopLeft, Settings } from "lucide-react";
import { messages as m } from "../../shared/i18n/translations";
import { systemTitles } from "./system-tree-model";

export const systemTreeOptions = [
  { id: "library", label: m.systemLibraryTree, icon: FolderTree },
  { id: "interface", label: systemTitles.interface, icon: PanelsTopLeft },
  { id: "operations", label: systemTitles.operations, icon: Settings },
  { id: "code", label: systemTitles.code, icon: CodeXml },
] as const;
export type SystemTreeDestination = (typeof systemTreeOptions)[number]["id"];
