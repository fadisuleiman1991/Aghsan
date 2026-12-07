import { validateLibraryMovement } from "../../domain/library/library-movement";
import { children } from "../../domain/trees/model";
import type { Node } from "../../domain/trees/model";
import { relocate } from "../../domain/trees/node-movement";

export function libraryRowPlacement(nodes: Node[], source: string, targetId: string, fraction: number) {
  const target = nodes.find((n) => n.id === targetId);
  if (!target || targetId === source || !Number.isFinite(fraction)) return null;
  // A tree cannot contain another library row. Its entire row reorders,
  // while a folder still has a center drop target for moving into it.
  const zone = target.kind === "item"
    ? (fraction < .5 ? "before" : "after")
    : (fraction < .25 ? "before" : fraction > .75 ? "after" : "inside");
  const parent = zone === "inside" ? targetId : target.parentId;
  const siblings = children(nodes, parent).filter((n) => n.id !== source);
  const before = zone === "before" ? targetId
    : zone === "after" ? siblings[siblings.findIndex((n) => n.id === targetId) + 1]?.id
    : undefined;
  try {
    validateLibraryMovement(relocate(nodes, source, parent, before));
    return { parent, before, marker: { id: targetId, zone } } as const;
  } catch {
    return null;
  }
}
