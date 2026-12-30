import { metaTreeId } from "../meta/meta-tree";
import { generatedPropertySourceIds, propertySourceId, typePropertySourceId } from "../properties/property-tree";

export const draftLifecycleLimit = 50;
export type DraftLifecycle = "active" | "archived" | "deleted" | "unavailable";
export type DraftSource = { kind: "tree" | "type" | "virtual"; id: string };
/** Property projections share the lifecycle of the original resource. Treat
 * virtual drafts separately: they do not have a row in the ordinary library. */
export function draftSource(treeId: string, owner: string): DraftSource {
  const projected = propertySourceId(treeId), id = projected ?? treeId;
  if (id === metaTreeId(owner) || (projected !== null && generatedPropertySourceIds.has(id)))
    return { kind: "virtual", id };
  const type = projected === null ? null : typePropertySourceId(id);
  return type !== null ? { kind: "type", id: type } : { kind: "tree", id };
}
