import { canonicalPropertySource, makePropertyTree } from "../../domain/properties/property-tree";
import { metaTreeId } from "../../domain/meta/meta-tree";
import { flatten, type Tree } from "../../domain/trees/model";
import type { ManagementConfig, ToolbarSize } from "../../shared/preferences/management-config";
import type { Translate } from "../../workspace/contracts";
import { makeSystemTree } from "./system-tree-model";
import { visibleSystemTreeOptions } from "./system-tree-options";

/** The six origin trees use their actual schema projection, not a second list
 * of fields. The library projection needs no personal library records. */
export function originPropertyDetails(t: Translate, config: ManagementConfig, canReadSource: boolean,
  layout: ToolbarSize, language: string) {
  return visibleSystemTreeOptions(canReadSource).map(option=>{
    const source: Tree = option.id === "library" ? {
      id:metaTreeId("schema"),owner:"aghsan-system",name:t(option.label),folder:null,type:"content",
      visibility:"private",pending:0,version:0,updated:0,nodes:[],propertyDefinitions:[],
    } : option.id === "properties" ? canonicalPropertySource() :
      makeSystemTree(option.id,t,config,{},canReadSource,layout,language).tree;
    const projected=makePropertyTree(source,"content",false,t);
    const group=projected.nodes.find(node=>node.metaSource==="property-group:treeType");
    return {...option, rows:group?flatten(projected.nodes,group.id):[]};
  });
}
