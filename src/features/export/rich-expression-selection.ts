import {savedExpressionAvailable} from "../../domain/filtering/saved-expressions";
import type {SavedExpression} from "../../domain/filtering/advanced-filter";
import {richExpressionAllowsUsage,richExpressionCompatible,type RichExpressionDefinition} from "../../domain/trees/rich-expressions";
import {exportFields} from "./export-data";

/** Text documents resolve ordinary stored node values, not table-only derived
 * cells. Library export cannot borrow a private tree's logic or custom fields. */
export function exportRichFieldKeys(keys:readonly string[],archive=false):string[] {
  const universal=["name","kind","description","color","image","id","parentId","order","depth"];
  return archive?universal:[...new Set([...universal,...keys.filter(key=>exportFields.includes(key)||key.startsWith("p:"))])];
}

export function compatibleExportRichExpressions(
  library:readonly RichExpressionDefinition[],keys:readonly string[],
  saved:readonly SavedExpression[],archive=false,
):RichExpressionDefinition[] {
  const available=exportRichFieldKeys(keys,archive);
  const scope=archive?library.filter(def=>def.scope==="general"&&!def.treeTypeId):library;
  const logicalNames=archive?[]:saved.filter(item=>savedExpressionAvailable(saved,item.name,available)).map(item=>item.name);
  return scope.filter(def=>richExpressionAllowsUsage(def,"export")&&richExpressionCompatible(def,scope,available,logicalNames));
}


/** A new choice replaces only selected compatible definitions that compete for
 * the same level. An all-level fallback can coexist with specific levels. */
export function updateExportRichSelection(
  selected:readonly string[],candidate:RichExpressionDefinition,compatible:readonly RichExpressionDefinition[],checked:boolean,
):string[] {
  if(!checked)return selected.filter(id=>id!==candidate.id);
  const conflicts=new Set(compatible.filter(def=>def.id!==candidate.id&&(
    def.levelIds===undefined?candidate.levelIds===undefined:
    candidate.levelIds!==undefined&&def.levelIds.some(level=>candidate.levelIds!.includes(level))
  )).map(def=>def.id));
  return [...new Set([...selected.filter(id=>!conflicts.has(id)),candidate.id])];
}
