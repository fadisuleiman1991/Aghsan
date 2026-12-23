"use client";
import { useWorkspace } from "../../../workspace/context";
import {
  cloneSelectedBranches,
  nodeActionTargets,
  selectedBranchRoots,
} from "../../../domain/trees/bulk-branches";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import type { Node } from "../../../domain/trees/model";
import { messages } from "../../../shared/i18n/translations";

export function useNodeClipboardCommands() {
  const {
    tree,
    canEdit,
    busy,
    scope,
    clipboard,
    clipboardIds,
    multiIds,
    copyBranches,
    copyNode,
    pasteBranches,
    commit,
    setMultiIds,
    revealBranchMove,
    setError,
  } = useWorkspace();
  // Both the Edit menu and keyboard target the same branches and apply the same guards.
  return (anchor: Node | undefined) => {
    const targets = () =>
      tree && anchor ? nodeActionTargets(tree.nodes, multiIds, anchor.id) : new Set<string>();
    const copy = (cut: boolean) => {
      if (!tree || busy || (cut && !canEdit)) return;
      // The global Cut command uses the checked rows, even if the inspector
      // is still showing an unchecked row.
      if (cut && multiIds.size) copyBranches(multiIds, true);
      else if (anchor && multiIds.has(anchor.id)) copyBranches(targets(), cut);
      else if (anchor) copyNode(anchor, cut);
    };
    return {
      copy: { disabled: !tree || !anchor || busy, run: () => copy(false) },
      cut: {
        disabled: !tree || (!anchor && !multiIds.size) || !canEdit || busy,
        run: () => copy(true),
      },
      paste: {
        disabled: !tree || !canEdit || !clipboard || busy,
        run: () => {
          if (!tree || !canEdit || !clipboard || busy) return;
          const hidden = clipboard.cut && clipboard.tree === tree.id ? clipboardIds : undefined;
          pasteBranches(
            anchor && !hidden?.has(anchor.id)
              ? [...targets()]
              : [hidden?.has(scope ?? "") ? null : scope],
          );
        },
      },
      duplicate: {
        disabled: !tree || !anchor || !canEdit || busy,
        run: () => {
          if (!tree || !anchor || !canEdit || busy) return;
          try {
            const roots = selectedBranchRoots(tree.nodes, targets());
            const result = cloneSelectedBranches(
              tree.nodes,
              roots,
              tree.nodes,
              (root) => root.parentId,
              isMetaTree(tree),
              true,
            );
            if (result.ids[0] && commit(result.nodes)) {
              if (multiIds.has(anchor.id)) setMultiIds(new Set(result.ids));
              revealBranchMove(result.nodes, result.ids[0], result.ids);
            }
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : messages.anErrorOccurred);
          }
        },
      },
    };
  };
}
