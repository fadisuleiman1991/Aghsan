import type { Tree } from "../../domain/trees/model";
import { arrangeOperationNodes, normalizeOperationPositions } from "./operation-layout";
import type { ManagementConfig, ToolbarSize } from "../../shared/preferences/management-config";
import type { Translate } from "../../workspace/contracts";
import {
  createSystemTreeBuilder,
  systemTitles,
  systemTreeOwner,
  type SettingKey,
  type SystemTreeKind,
} from "./system-tree-builder";
import { buildInterfaceTree } from "./system-interface-tree";
import { buildOperationsTree } from "./system-operations-tree";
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
  else buildCodeTree(builder, t);
  const { nodes, entries, propertyDefinitions, sourceReview } = builder.finish();
  const tree: Tree = {
    id: "system-" + kind,
    owner: systemTreeOwner,
    folder: null,
    name: t(systemTitles[kind]),
    type: "content",
    visibility: "private",
    pending: 0,
    version: 0,
    updated: 0,
    nodes:
      kind === "operations"
        ? arrangeOperationNodes(nodes, normalizeOperationPositions(config.operationPositions))
        : nodes,
    propertyDefinitions,
  };
  return { tree, entries, sourceReview };
}
