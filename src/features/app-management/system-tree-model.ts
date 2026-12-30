import { catalog, messages } from "../../shared/i18n/translations";
import type { Tree } from "../../domain/trees/model";
import { arrangeOperationNodes, normalizeOperationPositions } from "./operation-layout";
import type { ManagementConfig, ToolbarSize } from "../../shared/preferences/management-config";
import type { Translate } from "../../workspace/contracts";
import {
  createSystemTreeBuilder,
  interfaceLevelLabels,
  systemTitles,
  systemTreeOwner,
  type SettingKey,
  type SystemTreeKind,
} from "./system-tree-builder";
import { addInterfaceConditions } from "./interface-conditions";
import { buildInterfaceTree } from "./system-interface-tree";
import { buildOperationsTree } from "./system-operations-tree";
import { buildTestTree } from "./system-test-tree";
import { projectPermissionAssetTree } from "../collaboration/permission-asset-tree";
import { projectAdminUsersTree } from "./system-users-tree";
import { buildCodeTree } from "./system-code-tree";

export { knownSystemCodePath } from "./system-code-catalog";
export { systemTitles, systemTreeOwner } from "./system-tree-builder";
export type { Binding, SettingKey, SystemEntry, SystemTreeKind } from "./system-tree-builder";

export function makeSystemTree(
  kind: SystemTreeKind,
  t: Translate,
  config: ManagementConfig,
  currentValues: Partial<Record<SettingKey, string>> = {},
  canReadSource = false,
  layoutSize: ToolbarSize = "desktop",
  displayLanguage?: string,
) {
  if ((kind === "code" || kind === "users") && !canReadSource) throw Error(messages.administratorsOnly);
  if(kind==="users") return projectAdminUsersTree([],t,displayLanguage??"ar");
  if(kind==="permissions") return projectPermissionAssetTree({folders:[],groups:[]},[],t);
  const builder = createSystemTreeBuilder(
    kind,
    t,
    config,
    currentValues,
    canReadSource,
    layoutSize,
    displayLanguage,
  );
  if (kind === "interface") buildInterfaceTree(builder, t, config);
  else if (kind === "operations") buildOperationsTree(builder);
  else if (kind === "tests") buildTestTree(builder, t, displayLanguage);
  else buildCodeTree(builder, t);
  const { nodes: allNodes, entries, propertyDefinitions, sourceReview } = builder.finish();
  // Interface documentation also contains shortcuts to the restricted workspace.
  // Remove those occurrences from non-admin projections, including their descendants.
  const hidden = new Set<string>();
  if (kind === "interface" && !canReadSource) {
    for (const id of ["system-picker-code", "menu-tools-system-code", "sidebar-origin-code", "type-origin-schema-code", "system-picker-users", "menu-tools-system-users", "sidebar-origin-users", "type-origin-schema-users"]) hidden.add(id);
    let changed = true;
    while (changed) {
      changed = false;
      for (const node of allNodes) {
        if (!hidden.has(node.id) && ((node.parentId && hidden.has(node.parentId)) || (node.shortcutTo && hidden.has(node.shortcutTo)))) {
          hidden.add(node.id);
          changed = true;
        }
      }
    }
    for (const id of hidden) entries.delete(id);
  }
  const nodes = allNodes.filter(node => !hidden.has(node.id));
  const tree: Tree = {
    id: "system-" + kind,
    owner: systemTreeOwner,
    folder: null,
    name: t(systemTitles[kind]),
    type: "stem",
    visibility: "private",
    pending: 0,
    version: 0,
    updated: 0,
    nodes:
      kind === "operations"
        ? arrangeOperationNodes(nodes, normalizeOperationPositions(config.operationPositions))
        : nodes,
    propertyDefinitions,
    // A generated interface is not editable content: semantic representation
    // and structural kind are independent. Ordinary ranked trees are unchanged.
    ...(kind === "interface" ? {
      nodeLevels: Object.entries(interfaceLevelLabels).map(([id, key]) => {
        const labels = catalog[key];
        const label = t(labels.ar);
        return { id, label, localizedName: { source: label, variants: { ...labels } } };
      }),
    } : {}),
  };
  return { tree: addInterfaceConditions(tree,t), entries, sourceReview };
}
