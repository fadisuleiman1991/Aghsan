import { messages as m } from "../../shared/i18n/translations";
import type { SystemTreeBuilder } from "./system-tree-builder";
import type { Translate } from "../../workspace/contracts";
import { codePaths } from "./generated-code-tree";
import { explainCodePath } from "./system-code-catalog";

const codeLabels: Record<string, string> = {
  app: m.aghsan,
  "app/api": m.systemCodeApi,
  src: m.manageCode,
  "src/workspace": m.workspace,
  "src/features": m.advancedManagementTrees,
  "src/features/tree-editor": m.systemDescriptionDisplay,
  "src/features/library": m.mainLibrary,
  "src/features/training": m.trainingTour,
  "src/features/app-management": m.appManagement,
  "src/features/preferences": m.workspaceSettings,
  "src/shared": m.aghsan,
};

export function buildCodeTree({ category, put }: SystemTreeBuilder, t: Translate) {
  const root = category("system-source", null, m.manageCode, m.systemCodeCatalog, "CodeXml");
  const seen = new Set<string>();
  for (const path of codePaths) {
    const parts = path.split("/");
    let parent = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const folder = parts.slice(0, i + 1).join("/");
      const id = "dir-" + folder;
      if (!seen.has(id)) {
        seen.add(id);
        put(
          id,
          parent,
          true,
          parts[i],
          t(m.systemCodeFolder, codeLabels[folder] ? t(codeLabels[folder]) : folder),
          "Folder",
        );
      }
      parent = id;
    }
    put("file-" + path, parent, false, parts.at(-1)!, explainCodePath(path, t), "FileCode2", {
      path,
    });
  }
}
