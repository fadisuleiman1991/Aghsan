"use client";
import { useMemo, useState } from "react";
import { api } from "../../../infrastructure/browser/workspace-api";
import { messages } from "../../../shared/i18n/translations";
import type { Node } from "../../../domain/trees/model";
import type { Run, Refresh } from "../../../workspace/contracts";

import type { OpenTree } from "../../../workspace/contracts";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { children, descendants } from "../../../domain/trees/model";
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
  dirty,
  commit,
  moveNode,
  setOps,
  setSelected,
  workspace,
  openTree,
  run,
  setError,
  setNotice,
}: Pick<Editor, "tree" | "owned" | "dirty" | "commit"> &
  Pick<Dialogs, "setOps"> &
  Pick<Presentation, "setSelected"> & {
    moveNode: (id: string, parent: string | null) => void;
    workspace: Refresh;
    openTree: OpenTree;
    run: Run;
    setError: (message: string) => void;
    setNotice: (message: string) => void;
  }) {
  const [clipboard, setClipboard] = useState<{
    nodes: Node[];
    propertyDefinitions: PropertyDefinition[];
    root: string;
    cut: boolean;
    tree: string;
    version: number;
  } | null>(null);
  const clipboardIds = useMemo(() => new Set(clipboard?.nodes.map((n) => n.id) || []), [clipboard]);
  function copyNode(n: Node, cut = false) {
    if (!tree) return;
    if (cut && dirty && !isMetaTree(tree)) {
      setError(messages.saveTheTreeBeforeCuttingABranch);
      return;
    }
    const ids = descendants(tree.nodes, n.id);
    setClipboard({
      nodes: structuredClone(tree.nodes.filter((x) => ids.has(x.id))),
      propertyDefinitions: structuredClone(tree.propertyDefinitions || inferDefinitions(tree.nodes)),
      root: n.id,
      cut,
      tree: tree.id,
      version: tree.version,
    });
    setOps(null);
    setNotice(cut ? messages.branchCutChooseADestination : messages.branchCopied);
  }
  function paste(parent: string | null) {
    if (!tree || !owned || !clipboard) return;
    if (isMetaTree(tree) !== clipboard.tree.startsWith("meta_")) {
      setError(messages.copyingAndMovingBetweenAdvancedManagementAnd);
      return;
    }
    if (isMetaTree(tree) && parent && tree.nodes.find((n) => n.id === parent)?.kind !== "category") {
      setError(messages.foldersAndTreesCanOnlyBePlaced);
      return;
    }
    if (clipboard.cut && clipboard.tree !== tree.id) {
      if (dirty) {
        setError(messages.saveTheDestinationTreeBeforeMoving);
        return;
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
            parentId: parent,
          },
          "PUT",
        );
        setClipboard(null);
        await workspace();
        await openTree(tree.id, true);
        setSelected(result.id);
        setNotice(messages.theBranchWasMovedBetweenTreesAnd);
      });
      return;
    }
    if (clipboard.cut) {
      moveNode(clipboard.root, parent);
      setClipboard(null);
      return;
    }
    const ids = new Map(clipboard.nodes.map((n) => [n.id, crypto.randomUUID()]));
    const nodes = clipboard.nodes.map((n) => ({
      ...n,
      id: ids.get(n.id)!,
      ...(isMetaTree(tree) ? { metaVisibility: "private", metaPending: false } : {}),
      parentId: n.id === clipboard.root ? parent : ids.get(n.parentId!)!,
      order: n.id === clipboard.root ? children(tree.nodes, parent).length : n.order,
    }));
    try {
      const merged = mergePropertySchemas(
        tree.propertyDefinitions || inferDefinitions(tree.nodes),
        clipboard.propertyDefinitions,
        nodes,
      );
      commit([...tree.nodes, ...merged.nodes], merged.propertyDefinitions);
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.anErrorOccurred);
    }
  }

  return {
    clipboard,
    clipboardIds,
    setClipboard,
    copyNode,
    paste,
  };
}
