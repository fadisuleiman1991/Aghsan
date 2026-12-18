import { messages } from "../../shared/i18n/translations";
import { validateLibraryMovement } from "../../domain/library/library-movement";
import { children, descendants } from "../../domain/trees/model";
import type { Node } from "../../domain/trees/model";
import { relocate } from "../../domain/trees/node-movement";

export function inspectLibraryRowPlacement(
  nodes: Node[],
  source: string,
  targetId: string,
  fraction: number,
) {
  const target = nodes.find((n) => n.id === targetId);
  if (!target || !Number.isFinite(fraction)) return null;
  // A tree cannot contain another library row. Its entire row reorders,
  // while a folder still has a center drop target for moving into it.
  const zone =
    target.kind === "item"
      ? fraction < 0.5
        ? "before"
        : "after"
      : fraction < 0.25
        ? "before"
        : fraction > 0.75
          ? "after"
          : "inside";
  const marker = { id: targetId, zone } as const;
  if (targetId === source)
    return {
      marker,
      reason:
        target.kind === "category" && zone === "inside"
          ? messages.aFolderCannotBeMovedIntoItself
          : messages.dropSamePosition,
    };
  const parent = zone === "inside" ? targetId : target.parentId;
  if (parent && descendants(nodes, source).has(parent))
    return { marker, reason: messages.aFolderCannotBeMovedIntoItself };
  const siblings = children(nodes, parent).filter((n) => n.id !== source);
  const before =
    zone === "before"
      ? targetId
      : zone === "after"
        ? siblings[siblings.findIndex((n) => n.id === targetId) + 1]?.id
        : undefined;
  try {
    validateLibraryMovement(relocate(nodes, source, parent, before));
    return { parent, before, marker } as const;
  } catch (error) {
    return { marker, reason: error instanceof Error ? error.message : messages.dropActionRejected };
  }
}

export function libraryRowPlacement(
  nodes: Node[],
  source: string,
  targetId: string,
  fraction: number,
) {
  const result = inspectLibraryRowPlacement(nodes, source, targetId, fraction);
  return result && "parent" in result ? result : null;
}
