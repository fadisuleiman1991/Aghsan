import type { Tree } from "../../domain/trees/model";
import type { PortableSettings } from "../../shared/preferences/portable-settings";
import { inferDefinitions } from "../../domain/properties/tree-properties";
import { imageUrl } from "./export-data";

/** Always retain IDs, schema and hierarchy for portable view references.
 * Do not include owner, account, visibility, audit or collaboration state. */
export function treeWithSettingsObject(tree: Tree, settings: PortableSettings, origin: string) {
  return {
    format:"aghsan-v1",
    name:tree.name,
    type:tree.type,
    color:tree.color,
    propertyDefinitions:tree.propertyDefinitions ?? inferDefinitions(tree.nodes),
    nodes:tree.nodes.map(n => ({...n,image:imageUrl(n.image,origin)})),
    taskStages:tree.taskStages,
    examPlan:tree.examPlan,
    nodeLevels:tree.nodeLevels,
    relationTypes:tree.relationTypes,
    settings,
  };
}
