import { catalog, messages as m } from "../../shared/i18n/translations";
import { codePaths } from "./generated-code-tree";
import type { Translate } from "../../workspace/contracts";
import { codeFileRole } from "../../shared/files/code-file-kind";

const curatedCode: Record<string, string> = {
  "app/page.tsx": m.systemDescriptionWorkspace,
  "src/workspace/controller.tsx": m.systemDescriptionWorkspace,
  "src/workspace/components/WorkspaceScreen.tsx": m.systemDescriptionWorkspace,
  "src/workspace/components/WorkspaceToolbar.tsx": m.systemDescriptionToolbar,
  "src/workspace/components/WorkspaceHeader.tsx": m.systemDescriptionHeader,
  "src/workspace/components/DesktopApplicationMenu.tsx": m.desktopMenuDescription,
  "src/features/library/components/LibrarySidebar.tsx": m.systemDescriptionSidebar,
  "src/features/preferences/preferences.tsx": m.systemDescriptionLocale,
  "src/features/tree-editor/editor-shortcuts.ts": m.manageShortcutNote,
  "src/features/tree-editor/components/TreeCanvas.tsx": m.systemDescriptionDisplay,
};
export const fileRoleLabels = {
  infrastructure: catalog.systemFileRoleInfrastructure,
  settings: catalog.systemFileRoleSettings,
  interface: catalog.systemFileRoleInterface,
  shared: catalog.systemFileRoleShared,
  domain: catalog.systemFileRoleDomain,
  server: catalog.systemFileRoleServer,
  database: catalog.systemFileRoleDatabase,
  tests: catalog.systemFileRoleTests,
  docs: catalog.systemFileRoleDocs,
  assets: catalog.systemFileRoleAssets,
  tools: catalog.systemFileRoleTools,
  feature: catalog.systemFileRoleFeature,
  other: catalog.systemFileRoleOther,
} satisfies Record<ReturnType<typeof codeFileRole>, { ar: string; en: string; de: string }>;
export function codeExtension(path: string) {
  const name = path.split("/").at(-1) ?? "";
  const dot = name.lastIndexOf(".");
  return dot > 0 && dot < name.length - 1 ? name.slice(dot).toLowerCase() : "";
}
export const codeExtensions = [...new Set(codePaths.map(codeExtension).filter(Boolean))].sort();
const codeSet = new Set(codePaths);
export function knownSystemCodePath(path: string) {
  return codeSet.has(path);
}
export function explainCodePath(path: string, t: Translate) {
  const title = path.split("/").at(-1) ?? path,
    stem = title.replace(/\.[^.]+$/, "");
  const scope =
    path
      .split("/")
      .filter((_, i, a) => i < a.length - 1)
      .join("/") || "Aghsan";
  const specific = curatedCode[path];
  if (specific) return t(specific);
  if (path.startsWith("tests/")) return t(m.systemCodeTests, stem);
  if (path.startsWith("docs/")) return t(m.systemCodeDocs, stem);
  if (path.startsWith("app/api/")) return t(m.systemCodeApi, scope.replace("app/api/", ""));
  if (/\.s?css$/i.test(path)) return t(m.systemCodeStyle, stem);
  if (/\.sql$/i.test(path)) return t(m.systemCodeSql, stem);
  if (/\/use[A-Z][^/]*\.tsx?$/.test(path)) return t(m.systemCodeHook, stem, scope);
  if (/\/components?\/(?:[^/]+\/)*[^/]+\.tsx$/.test(path))
    return t(m.systemCodeComponent, stem, scope);
  return t(m.systemCodeModule, stem, scope);
}
