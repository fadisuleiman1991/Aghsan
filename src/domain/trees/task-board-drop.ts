import { dropSelectedBranches } from "./bulk-branches";
import { descendants, nodeIndex, type Node } from "./model";
import { currentTaskStage, moveTasksToStage, type TaskStage } from "./task-stages";

type CardDropZone = "before" | "inside" | "after";
export type TaskBoardDrop =
  | { stageId: string; cardId?: undefined; zone?: undefined }
  | { stageId: string; cardId: string; zone: CardDropZone };

/** A selected branch and all of its descendants are invalid card destinations. */
export function taskBoardBlockedTargets(nodes: Node[], selected: ReadonlySet<string>) {
  const blocked = new Set<string>();
  for (const id of selected) {
    if (!blocked.has(id)) for (const branchId of descendants(nodes, id)) blocked.add(branchId);
  }
  return blocked;
}

/** One atomic edit: a stage-only drop preserves structure; a card drop also moves the selected branches. */
export function dropBoardTasks(
  nodes: Node[],
  selected: ReadonlySet<string>,
  stages: TaskStage[],
  drop: TaskBoardDrop,
): Node[] {
  const stage = stages.find((row) => row.id === drop.stageId);
  if (!stage) return nodes;
  const { byId } = nodeIndex(nodes);
  const items = new Set([...selected].filter((id) => byId.get(id)?.kind === "item"));
  if (!items.size) return nodes;
  let next = nodes;
  if (drop.cardId) {
    const target = byId.get(drop.cardId);
    if (
      !target ||
      target.kind !== "item" ||
      currentTaskStage(target, stages).id !== stage.id ||
      taskBoardBlockedTargets(nodes, items).has(target.id)
    )
      return nodes;
    next = dropSelectedBranches(nodes, items, target, drop.zone);
  }
  const changed = moveTasksToStage(next, items, stage, stages);
  return next === nodes && !changed.some((row, i) => row !== nodes[i]) ? nodes : changed;
}
