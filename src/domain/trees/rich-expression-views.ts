import {
  cardCustomExpressionKey, cardExpressionLevelIds, normalizeSharedCardExpressions, snapshotCardFaces,
  type CardFaces, type CardFacesSettings, type CardField,
} from "./card-faces";
import { associatedRichExpressions, type RichExpressionDefinition } from "./rich-expressions";

const idOf=(field:CardField)=>field.key.startsWith("card-expr:")?field.key.slice("card-expr:".length):undefined;

/** New libraries own definitions and level scope. A saved view stores layout
 * associations plus only their portable definition closure. The selected
 * field's own formatting/visibility/order still belongs to the layout. */
export function snapshotCardFacesForExpressionLibrary(
  settings:CardFacesSettings, library:readonly RichExpressionDefinition[], shared=false, legacyPrivate=false,
):CardFacesSettings {
  const {expressionLibrary:_old,...layout}=snapshotCardFaces(normalizeSharedCardExpressions(settings));
  const known=new Map(library.map(entry=>[entry.id,entry]));
  const fields=(list:CardField[])=>list.flatMap(field=>{
    const id=idOf(field);
    if(id===undefined)return [field];
    if(shared&&(field.hidden||!known.has(id)))return [];
    const definition=known.get(id);
    if(legacyPrivate&&definition&&definition.scope!=="general"){
      const levels=cardExpressionLevelIds(field,definition);
      return [{...field,expressionLevelIds:levels===undefined?null:[...levels]}];
    }
    const {expressionLevelIds:_scope,...rest}=field;
    return [rest];
  });
  const selected=new Set([layout.front,layout.back,layout.slides?.front??[],layout.slides?.back??[]].flat()
    .filter(field=>!shared||!field.hidden)
    .flatMap(field=>{const id=idOf(field);return id!==undefined&&known.has(id)?[id]:[]}));
  const trim=(face:CardFaces)=>({...face,front:fields(face.front),back:fields(face.back),
    ...(shared&&face.expressionRestore?{expressionRestore:Object.fromEntries(Object.entries(face.expressionRestore)
      .map(([side,restore])=>[side,Object.fromEntries(Object.entries(restore).filter(([id])=>selected.has(id)))]))}:{})});
  const grid=trim(layout),slides=layout.slides?trim(layout.slides):undefined;
  const expressions=associatedRichExpressions([...selected],library).map(entry=>{
    if(legacyPrivate&&entry.scope!=="general"){const {scope:_scope,...legacy}=entry;return structuredClone(legacy);}
    return structuredClone(entry);
  });
  return {...grid,...(slides?{slides}:{}),...(expressions.length||shared?{expressionLibrary:expressions}:{})};
}

/** Ordinary view switching never recreates a deleted definition. Restore
 * the layout while using the currently authoritative libraries. A portable
 * import/shared initialization can explicitly supply isolated fallbacks. */
export function applyCardExpressionLayout(
  current:CardFacesSettings,incoming:CardFacesSettings,library:readonly RichExpressionDefinition[],legacyPrivate=false,
):CardFacesSettings {
  const base=normalizeSharedCardExpressions(current);
  const known=new Map(library.map(entry=>[cardCustomExpressionKey(entry.id),entry]));
  const {expressionLibrary:_fallback,...layout}=normalizeSharedCardExpressions(incoming);
  const fields=(list:CardField[])=>list.map(field=>{
    if(!known.has(field.key)||legacyPrivate&&known.get(field.key)?.scope!=="general")return field;
    const {expressionLevelIds:_scope,...rest}=field;
    return rest;
  });
  const trim=(face:CardFaces)=>({...face,front:fields(face.front),back:fields(face.back)});
  return {...trim(layout),...(layout.slides?{slides:trim(layout.slides)}:{}),...(Object.hasOwn(base,"expressionLibrary")?{expressionLibrary:base.expressionLibrary??[]}:{})};
}
