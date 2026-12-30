import { createSelectedBranchDropPlanner } from "../../../domain/trees/bulk-branches";
import { children, nodeIndex, validateNodes, type Node, type Tree } from "../../../domain/trees/model";
import { validateNodeParent } from "../../../domain/trees/tree-validation";
import { isMetaTree, validateMetaNodes } from "../../../domain/meta/meta-tree";
import { nodeLevelRules, validateRankedNodeParent, validateRankedTree } from "../../../domain/trees/node-levels";
import { validateNodeRelation, validateNodeRelations } from "../../../domain/trees/node-relations";
import { messages } from "../../../shared/i18n/translations";
import type { DropZone } from "../drop-zone";

function validateDropTree(tree: Tree, next: Node[]) {
  if (isMetaTree(tree)) validateMetaNodes(next);
  else {
    if (tree.nodeLevels) validateRankedTree(next, tree.nodeLevels);
    if (tree.relationTypes?.length) validateNodeRelations(next, tree.relationTypes);
  }
}

/** Cache whether the immutable source was completely validated. If not, do
 * exactly the original full-plan validation (a move might repair the source). */
export function createBranchDropPlan(tree: Tree, selected: ReadonlySet<string>) {
  const { nodes } = tree;
  const planner = createSelectedBranchDropPlanner(nodes, selected);
  const rootIds = new Set(planner.roots.map(node => node.id));
  const rootsInValidationOrder = nodes.filter(node => rootIds.has(node.id));
  const index = nodeIndex(nodes).byId;
  const rankedRules = tree.nodeLevels ? nodeLevelRules(tree.nodeLevels) : undefined;
  const relationIds = new Set(tree.relationTypes?.map(type => type.id));
  let fast: boolean | undefined;
  function canPreviewEdges() {
    if (fast === undefined) {
      fast = false;
      if (!isMetaTree(tree)) {
        try {
          validateDropTree(tree, validateNodes(nodes));
          // A no-op returns the original array instead of a normalized clone.
          // Validate its schema as well before treating unchanged edges as safe.
          validateDropTree(tree, nodes);
          fast = true;
        } catch { /* The full candidate may still be a valid repair. */ }
      }
    }
    return fast;
  }
  function checkExactSiblingOrder(target: Node | null, zone: DropZone, siblings: Node[]) {
    if (!target || zone === "inside") return;
    const roots = planner.roots;
    const offset = siblings.findIndex(node => node.id === target.id) +
      (zone === "before" ? -roots.length : 1);
    if (!roots.every((node, i) => siblings[offset + i]?.id === node.id))
      throw Error(messages.dropCategoryOrder);
  }
  function apply(target: Node | null, zone: DropZone) {
    const next = planner.plan(target, zone).apply();
    validateDropTree(tree, next);
    if (target && zone !== "inside") checkExactSiblingOrder(target, zone, children(next, target.parentId));
    return next;
  }
  return {
    /** Pointer movement checks only the edges changed by the same relocation
     * used for commit. Full record, schema, cycle and relation validation still
     * runs on the immutable baseline and again on the actual candidate at drop. */
    preview(target: Node | null, zone: DropZone) {
      const plan = planner.plan(target, zone);
      if (!canPreviewEdges()) return apply(target, zone) !== nodes;
      if (plan.changed) {
        const parent = plan.parent ? index.get(plan.parent) : undefined;
        for (const root of rootsInValidationOrder)
          validateNodeParent({ ...root, parentId: plan.parent }, parent);
        if (rankedRules) for (const root of rootsInValidationOrder)
          validateRankedNodeParent(rankedRules, { ...root, parentId: plan.parent }, parent);
        if (tree.relationTypes?.length) for (const root of rootsInValidationOrder)
          validateNodeRelation({ ...root, parentId: plan.parent }, parent, relationIds);
      }
      checkExactSiblingOrder(target, zone, plan.siblings);
      return plan.changed;
    },
    /** Always construct and fully validate the current authoritative candidate
     * on drop; never commit a hover snapshot or trusting a cached marker. */
    apply,
  };
}
