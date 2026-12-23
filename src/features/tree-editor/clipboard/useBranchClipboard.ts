"use client";
import {
  isPropertyTree,
  propertySourceId,
  isProtectedPropertyRow,
} from "../../../domain/properties/property-tree";
import { useMemo, useState } from "react";
import { api } from "../../../infrastructure/browser/workspace-api";
import { messages } from "../../../shared/i18n/translations";
import { mergeRelationTypes, type RelationType } from "../../../domain/trees/node-relations";
import type { Node } from "../../../domain/trees/model";
import type { Run, Refresh } from "../../../workspace/contracts";

import type { OpenTree } from "../../../workspace/contracts";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import {
  cloneSelectedBranches,
  relocateSelectedBranches,
  selectedBranchNodes,
  selectedBranchRoots,
} from "../../../domain/trees/bulk-branches";
import { inferDefinitions, mergePropertySchemas } from "../../../domain/properties/tree-properties";
import type { PropertyDefinition } from "../../../domain/properties/tree-properties";
import type { useDialogNavigation } from "../../../workspace/hooks/useDialogNavigation";
import type { useTreeEditor } from "../hooks/useTreeEditor";
import type { useTreePresentation } from "../hooks/useTreePresentation";

type Dialogs = ReturnType<typeof useDialogNavigation>;
type Editor = ReturnType<typeof useTreeEditor>;
type Presentation = ReturnType<typeof useTreePresentation>;

export function useBranchClipboard({
  tree,
  owned,
  canEdit = owned,
  dirty,
  commit,
  revealBranchMove,
  setOps,
  setSelected,
  setMultiIds,
  workspace,
  openTree,
  run,
  setError,
  setNotice,
}: Pick<Editor, "tree" | "owned" | "canEdit" | "dirty" | "commit"> &
  Pick<Dialogs, "setOps"> &
  Pick<Presentation, "setSelected"> & {
    setMultiIds: (ids: Set<string>) => void;
    revealBranchMove: (nodes: Node[], id: string) => void;
    workspace: Refresh;
    openTree: OpenTree;
    run: Run;
    setError: (message: string) => void;
    setNotice: (message: string) => void;
  }) {
  const [clipboard, setClipboard] = useState<{
    nodes: Node[];
    propertyDefinitions: PropertyDefinition[];
    relationTypes?: RelationType[];
    root: string;
    roots?: string[];
    sourceDirty?: boolean;
    sourceOwned?: boolean;
    cut: boolean;
    tree: string;
    version: number;
  } | null>(null);
  const clipboardIds = useMemo(() => new Set(clipboard?.nodes.map((n) => n.id) || []), [clipboard]);
  function copyBranches(selection: ReadonlySet<string>, cut = false, batch = true) {
    if (!tree) return false;
    if (cut && (!canEdit || (!batch && dirty && !isMetaTree(tree)))) {
      setError(messages.saveTheTreeBeforeCuttingABranch);
      return false;
    }
    const roots = selectedBranchRoots(tree.nodes, selection);
    if (!roots.length) return false;
    if (isPropertyTree(tree) && roots.some(isProtectedPropertyRow)) {
      setError(messages.propertyTreeFixedRows);
      return false;
    }
    if (cut) {
      setMultiIds(new Set());
      setSelected(null, false);
    }
    setClipboard({
      nodes: structuredClone(selectedBranchNodes(tree.nodes, roots)),
      propertyDefinitions: structuredClone(
        tree.propertyDefinitions || inferDefinitions(tree.nodes),
      ),
      relationTypes: structuredClone(tree.relationTypes),
      root: roots[0].id,
      roots: roots.map((node) => node.id),
      sourceOwned: owned,
      sourceDirty: dirty && !isMetaTree(tree),
      cut,
      tree: tree.id,
      version: tree.version,
    });
    setOps(null);
    setNotice(cut ? messages.branchCutChooseADestination : messages.branchCopied);
    return true;
  }
  function copyNode(n: Node, cut = false) {
    return copyBranches(new Set([n.id]), cut, false);
  }
  function pasteBranches(
    parents: readonly (string | null)[],
    report: (message: string, value?: string) => void = (message, value) =>
      setError(value === undefined ? message : message.replace("{0}", value)),
    reveal = revealBranchMove,
  ) {
    if (!tree || !canEdit || !clipboard) return false;
    if (clipboard.tree !== tree.id && (isPropertyTree(tree) || propertySourceId(clipboard.tree))) {
      report(messages.propertyTreeOnlyDefinitions);
      return false;
    }
    const targets = [...new Set(parents)];
    if (!targets.length) return false;
    const rootIds = clipboard.roots ?? [clipboard.root];
    const roots = rootIds
      .map((id) => clipboard.nodes.find((node) => node.id === id))
      .filter((node) => !!node);
    if (!roots.length) return false;
    if (isMetaTree(tree) !== clipboard.tree.startsWith("meta_")) {
      report(messages.copyingAndMovingBetweenAdvancedManagementAnd);
      return false;
    }
    const blockedTargets = targets.flatMap((id) => {
      if (id === null) return [];
      const target = tree.nodes.find((node) => node.id === id);
      return !target ||
        (target.kind === "item" &&
          (isMetaTree(tree) || roots.some((root) => root.kind === "category")))
        ? [target?.name ?? id]
        : [];
    });
    if (blockedTargets.length) {
      // Provide the owner with the exact incompatible targets before making any change.
      report(messages.bulkNoAllowedParents, blockedTargets.join(", "));
      return false;
    }
    if (clipboard.cut && targets.length !== 1) {
      report(messages.bulkCutSingleDestination);
      return false;
    }
    if (clipboard.cut && clipboard.tree !== tree.id) {
      if (!owned || !clipboard.sourceOwned) {
        report(messages.bulkCutSameTree);
        return false;
      }
      if (rootIds.length !== 1) {
        report(messages.bulkCutSameTree);
        return false;
      }
      if (clipboard.sourceDirty) {
        report(messages.saveTheTreeBeforeCuttingABranch);
        return false;
      }
      if (dirty) {
        report(messages.saveTheDestinationTreeBeforeMoving);
        return false;
      }
      const captured = clipboard;
      run(async () => {
        const result = await api(
          "/api/trees",
          {
            id: tree.id,
            version: tree.version,
            action: "transfer",
            sourceId: captured.tree,
            sourceVersion: captured.version,
            nodeId: captured.root,
            parentId: targets[0],
          },
          "PUT",
        );
        setClipboard((current) => (current === captured ? null : current));
        await workspace();
        await openTree(tree.id, true);
        setSelected(result.id);
      });
      return true;
    }
    try {
      if (clipboard.cut) {
        if (rootIds.some((id) => !tree.nodes.some((node) => node.id === id)))
          throw Error(messages.nodeNotFound);
        const next = relocateSelectedBranches(tree.nodes, new Set(rootIds), targets[0]);
        if (next !== tree.nodes && !commit(next)) return false;
        setClipboard(null);
        if (next !== tree.nodes) reveal(next, rootIds[0]);
        return true;
      }
      let next = tree.nodes,
        first = "";
      let definitions = tree.propertyDefinitions || inferDefinitions(tree.nodes);
      for (const target of targets) {
        const result = cloneSelectedBranches(
          clipboard.nodes,
          roots,
          next,
          () => target,
          isMetaTree(tree),
          false,
          undefined,
          clipboard.tree === tree.id,
        );
        const oldIds = new Set(next.map((node) => node.id));
        const additions = result.nodes
          .filter((node) => !oldIds.has(node.id))
          .map((node) => (node.parentId ? node : { ...node, relationTypeId: undefined }));
        const merged = mergePropertySchemas(definitions, clipboard.propertyDefinitions, additions);
        const mergedById = new Map(merged.nodes.map((node) => [node.id, node]));
        definitions = merged.propertyDefinitions;
        next = result.nodes.map((node) => mergedById.get(node.id) ?? node);
        first ||= result.ids[0] ?? "";
      }
      if (
        !commit(next, definitions, mergeRelationTypes(tree.relationTypes, clipboard.relationTypes))
      )
        return false;
      if (first && reveal) reveal(next, first);
      return true;
    } catch (reason) {
      report(reason instanceof Error ? reason.message : messages.anErrorOccurred);
      return false;
    }
  }
  function paste(parent: string | null) {
    return pasteBranches([parent]);
  }

  function cancelCut() {
    setClipboard((current) => (current?.cut ? null : current));
    setNotice("");
  }

  return {
    cancelCut,
    clipboard,
    clipboardIds,
    setClipboard,
    copyNode,
    copyBranches,
    paste,
    pasteBranches,
  };
}
