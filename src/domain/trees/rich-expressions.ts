import { messages } from "../../shared/i18n/translations";
import { normalizeLocalizedName } from "../library/localized-library-name";
import { definitionColumns,type PropertyDefinition } from "../properties/tree-properties";
import type { Tree } from "./model";
import { baseTypes } from "./model";
import { defaultNodeLevels,nodeLevelRules,type NodeLevel } from "./node-levels";
import { nodeCountColumnLabels } from "./node-count-columns";
import { quizColumnLabels } from "./quiz-columns";
import { taskAssigneeColumn } from "./tasks";
import { cardFacesPreferenceKey,normalizeSharedCardExpressions,maxCardCustomExpressions,maxCardTemplateLength,type CardCustomExpression,type CardFacesSettings,type RichExpressionUsage } from "./card-faces";
import { newDuplicateLocalizedListName } from "./unique-list-name";
import { normalizeRichText,type RichText,type TextMark } from "./rich-text";
import { projectRichTemplate,richTemplateParts } from "./rich-template";

/** Named presentation templates, distinct from numeric/logical SavedExpression.
 * A general library belongs to one account; it is not publicly shared data. */
export type RichExpressionDefinition=CardCustomExpression & {scope?:"private"|"general";treeTypeId?:string;sourceTreeTypeId?:string};
export type RichExpressionType={id:string;semantics?:string;propertyDefinitions?:PropertyDefinition[];nodeLevels?:NodeLevel[]};
export type RichExpressionFieldContext={
  tree?:Pick<Tree,"id"|"type"|"propertyDefinitions"|"nodeLevels">|null;
  types?:readonly RichExpressionType[];
  fields?:readonly {key:string;label:string}[];
  logicalReferences?:readonly string[];
};
type ScopeDraft=Pick<RichExpressionDefinition,"scope"|"treeTypeId"|"sourceTreeTypeId"|"levelIds"|"usage">&Partial<Pick<RichExpressionDefinition,"id"|"expression">>;
export const generalRichExpressionsKey="account:richExpressions";
export const privateRichExpressionsKey=(treeId?:string)=>"tree:"+(treeId||"none")+":richExpressions";
export const richExpressionReferenceKey=(id:string)=>"rich:"+id;
export const richExpressionReferenceId=(field:string)=>field.startsWith("rich:")?field.slice(5):undefined;
export const validRichExpressionId=(id:unknown):id is string=>typeof id==="string"&&id.length>0&&id.length<=100&&id.trim()===id&&!/[{}\u0000-\u001f\u007f]/.test(id)&&!["__proto__","constructor","prototype"].includes(id);
export const validRichExpressionIds=(ids:unknown):ids is string[]=>Array.isArray(ids)&&ids.length<=maxCardCustomExpressions&&ids.every(validRichExpressionId)&&new Set(ids).size===ids.length;
const validLevelIds=(ids:unknown):ids is string[]=>Array.isArray(ids)&&ids.length<=50&&ids.every(id=>validRichExpressionId(id)&&id.length<=60&&/^[a-zA-Z0-9_-]+$/.test(id))&&new Set(ids).size===ids.length;
const isGeneral=(definition:ScopeDraft)=>definition.scope==="general";
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);
const typeCompatible=(definition:ScopeDraft,typeId?:string)=>{
  const restricted=isGeneral(definition)?definition.treeTypeId:definition.sourceTreeTypeId;
  return !restricted||restricted===typeId;
};
const own=(values:Record<string,unknown>,key:string)=>Object.hasOwn(values,key);
const referenceIds=(expression:string)=>richTemplateParts(expression).flatMap(part=>{
  const id=part.field&&richExpressionReferenceId(part.field);return id?[id]:[];
});
const universalLabels:Record<string,string>={name:messages.name,description:messages.description,image:messages.nodeAttachment,
  color:messages.color,kind:messages.representation,depth:messages.depth,...nodeCountColumnLabels};
const universalKeys=new Set(Object.keys(universalLabels));
function typeFor(context:RichExpressionFieldContext,id?:string):RichExpressionType|undefined{
  return id?(context.types??[]).find(type=>type.id===id)??baseTypes.find(type=>type.id===id):undefined;
}
function relevantType(definition:ScopeDraft,context:RichExpressionFieldContext){
  return isGeneral(definition)?definition.treeTypeId:context.tree?.type;
}
export function richExpressionLevels(definition:ScopeDraft,context:RichExpressionFieldContext):readonly NodeLevel[]{
  if(!isGeneral(definition))return context.tree?.nodeLevels??defaultNodeLevels;
  if(!definition.treeTypeId)return defaultNodeLevels;
  // Type property templates currently don't own custom node levels. If the
  // caller supplies type levels in future, their stable IDs are honored.
  return typeFor(context,definition.treeTypeId)?.nodeLevels??defaultNodeLevels;
}
function selectedLevels(definition:ScopeDraft,context:RichExpressionFieldContext):readonly string[]{
  return definition.levelIds??richExpressionLevels(definition,context).map(level=>level.id);
}
function levelCoverage(required:readonly string[],candidate:readonly string[]|undefined){
  return candidate===undefined||required.every(level=>candidate.includes(level));
}
function scopeAllows(parent:ScopeDraft,child:ScopeDraft,context:RichExpressionFieldContext){
  if(isGeneral(parent))return isGeneral(child)&&(!child.treeTypeId||child.treeTypeId===parent.treeTypeId);
  return typeCompatible(child,context.tree?.type);
}
function fallbackTypeFields(definition:ScopeDraft,context:RichExpressionFieldContext):Record<string,string>{
  const typeId=relevantType(definition,context),type=typeFor(context,typeId),semantics=type?.semantics??typeId;
  if(semantics==="tasks")return {status:messages.taskStatusLabel};
  // General reusable templates intentionally omit answer/grade values that
  // are personal or privilege-sensitive. Private picker uses actual caller keys.
  if(semantics==="quiz")return Object.fromEntries(Object.entries(quizColumnLabels).filter(([key])=>["quizPrompt","quizPoints","quizKind","quizOptions","quizPassMinimum"].includes(key)));
  return {};
}
function semanticLevelAllowed(key:string,levels:readonly string[],available:readonly NodeLevel[]){
  const rules=nodeLevelRules(available);
  if(key==="status"||key===taskAssigneeColumn)return levels.every(level=>rules.role(level)==="item");
  if(key==="quizPassMinimum")return levels.every(level=>rules.role(level)==="category");
  if(key.startsWith("quiz")&&!["quizPoints","quizGrade"].includes(key))return levels.every(level=>rules.role(level)==="item");
  return true;
}
export function richExpressionFields(definition:ScopeDraft,context:RichExpressionFieldContext):{key:string;label:string}[]{
  const general=isGeneral(definition),type=typeFor(context,relevantType(definition,context));
  const defs=general?(definition.treeTypeId?type?.propertyDefinitions??[]:[]):context.tree?.propertyDefinitions??[];
  const levels=selectedLevels(definition,context),availableLevels=richExpressionLevels(definition,context);
  // Only actual value fields (never heading nodes) and inherited scope from
  // parent property categories. An unknown custom key is never fabricated.
  const allowed=new Map<string,string>(Object.entries(universalLabels));
  if(general&&definition.treeTypeId)for(const [key,label] of Object.entries(fallbackTypeFields(definition,context)))
    if(semanticLevelAllowed(key,levels,availableLevels))allowed.set(key,label);
  if(!general){
    // Private callers provide currently authorized built-ins (including audit
    // when the app has granted it), not arbitrary global properties.
    const semantic=fallbackTypeFields(definition,context);
    for(const {key,label} of context.fields??[]){
      if(key.startsWith("p:")||key.startsWith("expr:")||key.startsWith("rich:")||key.startsWith("card-expr:")||key.startsWith("ops:"))continue;
      if(semanticLevelAllowed(key,levels,availableLevels))allowed.set(key,label);
    }
    if(!context.fields)for(const [key,label] of Object.entries(semantic))if(semanticLevelAllowed(key,levels,availableLevels))allowed.set(key,label);
  }
  const supplied=new Map(context.fields?.map(field=>[field.key,field.label])??[]);
  const scopes=new Map<string,readonly string[]|undefined>();
  function visit(properties:readonly PropertyDefinition[],parent?:readonly string[]){
    for(const field of properties){
      const inherited=field.levelIds&&parent?field.levelIds.filter(id=>parent.includes(id)):field.levelIds??parent;
      scopes.set(field.id,inherited);visit(field.children,inherited);
    }
  }
  visit(defs);
  for(const {key,label,definition:field} of definitionColumns(defs)){
    if(levelCoverage(levels,scopes.get(field.id)))allowed.set(key,supplied.get(key)??label);
  }
  return [...allowed].map(([key,label])=>({key,label:supplied.get(key)??label}));
}

/** Read the old tree card library losslessly until an explicit new private
 * array (including []) has been saved. Never resurrect legacy definitions. */
function asPrivate(item:RichExpressionDefinition):RichExpressionDefinition{
  const {treeTypeId,scope:_scope,...rest}=item;
  const sourceTreeTypeId=item.sourceTreeTypeId??(isGeneral(item)?treeTypeId:undefined);
  return {...rest,scope:"private",...(sourceTreeTypeId?{sourceTreeTypeId}:{})};
}
function asGeneral(item:RichExpressionDefinition):RichExpressionDefinition{
  return {...item,scope:"general"};
}
function storedRows(value:unknown,scope:"private"|"general"):RichExpressionDefinition[]{
  if(!Array.isArray(value))return [];
  const output:RichExpressionDefinition[]=[],seen=new Set<string>();
  for(const item of value){
    if(!object(item)||!validRichExpressionId(item.id)||seen.has(item.id)||typeof item.name!=="string"||typeof item.expression!=="string")continue;
    seen.add(item.id);output.push(scope==="private"?asPrivate(item as unknown as RichExpressionDefinition):asGeneral(item as unknown as RichExpressionDefinition));
  }
  return output;
}
export function readGeneralRichExpressions(values:Record<string,unknown>){
  return storedRows(values[generalRichExpressionsKey],"general");
}
export function readPrivateRichExpressions(values:Record<string,unknown>,treeId?:string,legacyFaces?:CardFacesSettings){
  if(!treeId)return [];
  const key=privateRichExpressionsKey(treeId);
  if(own(values,key)&&values[key]!==undefined)return storedRows(values[key],"private");
  const faces=legacyFaces??values[cardFacesPreferenceKey(treeId)] as CardFacesSettings|undefined;
  return faces?storedRows(normalizeSharedCardExpressions(faces).expressionLibrary,"private"):[];
}
export function readRichExpressions(values:Record<string,unknown>,treeId?:string,treeTypeId?:string,legacyFaces?:CardFacesSettings){
  const local=readPrivateRichExpressions(values,treeId,legacyFaces),ids=new Set(local.map(item=>item.id));
  return [...local.filter(item=>typeCompatible(item,treeTypeId)),...readGeneralRichExpressions(values).filter(item=>typeCompatible(item,treeTypeId)&&!ids.has(item.id))];
}
export function richExpressionApplies(definition:ScopeDraft,levelId:string){
  return definition.levelIds===undefined||definition.levelIds.includes(levelId);
}
export const validRichExpressionUsage=(usage:unknown):usage is RichExpressionUsage=>usage==="card"||usage==="export"||usage==="both";
export function richExpressionAllowsUsage(definition:Pick<ScopeDraft,"usage">,usage:"card"|"export"){
  const allowed=definition.usage??"both";
  return allowed==="both"||allowed===usage;
}
export function richExpressionUsageCovers(parent:Pick<ScopeDraft,"usage">,dependency:Pick<ScopeDraft,"usage">){
  return (["card","export"] as const).every(usage=>!richExpressionAllowsUsage(parent,usage)||richExpressionAllowsUsage(dependency,usage));
}
export function selectRichExpressionForLevel(ids:readonly string[]|undefined,library:readonly RichExpressionDefinition[],levelId:string,usage?:"card"|"export"){
  const byId=new Map(library.map(item=>[item.id,item]));
  const selected=(ids??[]).flatMap(id=>{const definition=byId.get(id);return definition&&richExpressionApplies(definition,levelId)&&(!usage||richExpressionAllowsUsage(definition,usage))?[definition]:[];});
  return selected.find(item=>item.levelIds!==undefined)??selected.find(item=>item.levelIds===undefined);
}

/** Scope and selected levels constrain composed definitions, including
 * transitive requirements. A candidate may never reference itself. */
function dependencyCovers(parent:ScopeDraft,child:ScopeDraft,context:RichExpressionFieldContext){
  return scopeAllows(parent,child,context)&&richExpressionUsageCovers(parent,child)&&
    (parent.levelIds===undefined?child.levelIds===undefined:levelCoverage(parent.levelIds,child.levelIds));
}
export function richExpressionDependencies(definition:ScopeDraft,library:readonly RichExpressionDefinition[],context:RichExpressionFieldContext){
  const seen=new Set<string>(),byId=new Map(library.map(item=>[item.id,item]));
  function reachesSelf(id:string):boolean{
    if(id===definition.id)return true;
    if(seen.has(id))return false;
    seen.add(id);const item=byId.get(id);
    return !!item&&referenceIds(item.expression).some(reachesSelf);
  }
  const keys=richExpressionFields(definition,context).map(field=>field.key);
  return library.filter(item=>{
    seen.clear();
    return item.id!==definition.id&&dependencyCovers(definition,item,context)&&!reachesSelf(item.id)&&
      richExpressionCompatible(item,library,keys,context.logicalReferences??[]);
  });
}
export function richExpressionDependents(id:string,library:readonly RichExpressionDefinition[]){
  const dependentIds=new Set([id]);let changed=true;
  while(changed){changed=false;for(const item of library)if(!dependentIds.has(item.id)&&referenceIds(item.expression).some(ref=>dependentIds.has(ref))){dependentIds.add(item.id);changed=true;}}
  return library.filter(item=>item.id!==id&&dependentIds.has(item.id));
}
function logicAvailable(field:string,references:readonly string[]){
  const name=field.slice(5);return references.some(value=>value===name||value===field);
}
export type RichExpressionValidationError="name"|"id"|"scope"|"levels"|"field"|"dependency"|"cycle"|"invalid";
export function validateRichExpression(definition:RichExpressionDefinition,library:readonly RichExpressionDefinition[],context:RichExpressionFieldContext):RichExpressionValidationError|undefined{
  if(!validRichExpressionId(definition.id))return "id";
  if(!definition.name.trim()||definition.name.trim().length>100)return "name";
  if(typeof definition.expression!=="string"||!definition.expression.trim()||definition.expression.length>maxCardTemplateLength)return "invalid";
  if(definition.scope!==undefined&&definition.scope!=="private"&&definition.scope!=="general")return "scope";
  if(isGeneral(definition)?definition.sourceTreeTypeId!==undefined||definition.treeTypeId!==undefined&&!typeFor(context,definition.treeTypeId):
      !context.tree?.id||definition.treeTypeId!==undefined||!typeCompatible(definition,context.tree?.type))return "scope";
  if(definition.usage!==undefined&&!validRichExpressionUsage(definition.usage))return "invalid";
  if(definition.levelIds!==undefined&&(!validLevelIds(definition.levelIds)||definition.levelIds.some(id=>!richExpressionLevels(definition,context).some(level=>level.id===id))))return "levels";
  if(definition.richText!==undefined&&!normalizeRichText(definition.richText,definition.expression))return "invalid";
  const sameScope=(item:RichExpressionDefinition)=>isGeneral(item)===isGeneral(definition)&&(!isGeneral(item)||!item.treeTypeId||!definition.treeTypeId||item.treeTypeId===definition.treeTypeId);
  const old=library.filter(sameScope);
  if(library.filter(item=>item.id===definition.id).length>1||library.some(item=>item.id===definition.id&&isGeneral(item)!==isGeneral(definition)))return "id";
  if(newDuplicateLocalizedListName([...old.filter(item=>item.id!==definition.id),definition],old))return "name";
  const byId=new Map(library.map(item=>[item.id,item]));byId.set(definition.id,definition);
  const visiting=new Set<string>(),done=new Set<string>();
  function check(item:RichExpressionDefinition):RichExpressionValidationError|undefined{
    if(visiting.has(item.id))return "cycle";
    if(done.has(item.id))return;
    visiting.add(item.id);
    const allowed=new Set(richExpressionFields(item,context).map(field=>field.key));
    for(const part of richTemplateParts(item.expression)){
      const field=part.field;if(field===undefined)continue;
      const ref=richExpressionReferenceId(field);
      if(ref!==undefined){
        const dependency=byId.get(ref);if(!dependency)return "dependency";
        if(visiting.has(dependency.id))return "cycle";
        if(!dependencyCovers(item,dependency,context))return "dependency";
        const error=check(dependency);if(error)return error;
      }else if(field.startsWith("expr:")){
        if(isGeneral(item)||!logicAvailable(field,context.logicalReferences??[]))return "field";
      }else if(!allowed.has(field))return "field";
    }
    visiting.delete(item.id);done.add(item.id);
  }
  const error=check(definition);if(error)return error;
  // A changed definition must not make any existing composition referencing it
  // incompatible in the same scope. Cross-tree caller can conservatively block
  // applicability changes when other private libraries have dependents.
  for(const dependent of richExpressionDependents(definition.id,library)){
    if(!referenceIds(dependent.expression).includes(definition.id))continue;
    if(!dependencyCovers(dependent,definition,context))return "dependency";
  }
}
/** Runtime guard with actual authorized keys supplied by each consumer.
 * Schema/template scope alone never grants access to an absent value. */
export function richExpressionCompatible(definition:RichExpressionDefinition,library:readonly RichExpressionDefinition[],allowedKeys:readonly string[],logicalReferences:readonly string[]=[],levelId?:string):boolean{
  const byId=new Map(library.map(item=>[item.id,item]));byId.set(definition.id,definition);
  const allowed=new Set(allowedKeys),visiting=new Set<string>(),done=new Set<string>();
  function accept(parent:RichExpressionDefinition,dependency:RichExpressionDefinition){
    if(!richExpressionUsageCovers(parent,dependency))return false;
    if(isGeneral(parent)&&(!isGeneral(dependency)||dependency.treeTypeId&&dependency.treeTypeId!==parent.treeTypeId))return false;
    if(levelId!==undefined)return richExpressionApplies(dependency,levelId);
    return parent.levelIds===undefined?dependency.levelIds===undefined:levelCoverage(parent.levelIds,dependency.levelIds);
  }
  function visit(item:RichExpressionDefinition):boolean{
    if(visiting.has(item.id)||levelId!==undefined&&!richExpressionApplies(item,levelId))return false;
    if(done.has(item.id))return true;
    visiting.add(item.id);
    for(const part of richTemplateParts(item.expression)){
      const field=part.field;if(field===undefined)continue;
      const ref=richExpressionReferenceId(field);
      if(ref!==undefined){const dependency=byId.get(ref);if(!dependency||!accept(item,dependency)||!visit(dependency))return false;}
      else if(field.startsWith("expr:")){if(isGeneral(item)||!logicAvailable(field,logicalReferences))return false;}
      else if(!allowed.has(field)||isGeneral(item)&&!item.treeTypeId&&!universalKeys.has(field))return false;
    }
    visiting.delete(item.id);done.add(item.id);return true;
  }
  return visit(definition);
}

/** Compose templates as source, not as evaluated text. Existing renderers can
 * still detect image/link/file tokens and use their own authorized resolvers.
 * Child text marks are mapped into the output; parent's marks on a reference
 * overlay them in source precedence order. Limit expansion against malicious
 * recursive or exponential imported preferences. */
const maxExpandedLength=40000,maxExpandedMarks=500,maxExpansionSteps=256,maxExpansionDepth=24;
export function expandRichExpressionSource(definition:RichExpressionDefinition,library:readonly RichExpressionDefinition[],levelId:string):{text:string;richText?:RichText}{
  const byId=new Map(library.map(item=>[item.id,item]));byId.set(definition.id,definition);
  const active=new Set<string>();let steps=0,failed=false;
  function expand(item:RichExpressionDefinition,depth:number):RichText{
    if(active.has(item.id)||++steps>maxExpansionSteps||depth>maxExpansionDepth){failed=true;return {text:"",marks:[]};}
    if(!richExpressionApplies(item,levelId)){if(depth>0)failed=true;return {text:"",marks:[]};}
    active.add(item.id);
    let offset=0;const nested:TextMark[]=[],replacements:RichText[]=[];
    const projected=projectRichTemplate(item.expression,item.richText,(field,token)=>{
      const ref=richExpressionReferenceId(field);
      if(ref===undefined)return token;
      const dependency=byId.get(ref);
      if(!dependency||!richExpressionUsageCovers(item,dependency)||isGeneral(item)&&(!isGeneral(dependency)||dependency.treeTypeId&&dependency.treeTypeId!==item.treeTypeId)){
        failed=true;return "";
      }
      const result=expand(dependency,depth+1);
      // projectRichTemplate does not expose offsets in its resolver; separately
      // retain each replacement by token occurrence and merge below.
      replacements.push(result);return result.text;
    });
    active.delete(item.id);
    if(projected.text.length>maxExpandedLength){failed=true;return {text:"",marks:[]};}
    let replacementIndex=0;
    for(const part of richTemplateParts(item.expression)){
      const ref=part.field===undefined?undefined:richExpressionReferenceId(part.field);
      if(ref===undefined){offset+=part.text.length;continue;}
      const dependency=byId.get(ref);
      if(!dependency||!richExpressionUsageCovers(item,dependency)||isGeneral(item)&&(!isGeneral(dependency)||dependency.treeTypeId&&dependency.treeTypeId!==item.treeTypeId))continue;
      const value=replacements[replacementIndex++];
      if(!value)continue;
      for(const mark of value.marks)nested.push({...mark,start:mark.start+offset,end:mark.end+offset});
      offset+=value.text.length;
    }
    const marks=[...nested,...projected.marks];
    if(marks.length>maxExpandedMarks){failed=true;return {text:"",marks:[]};}
    return {text:projected.text,marks};
  }
  let output:RichText;
  try{output=expand(definition,0);}catch{return {text:""};}
  if(failed)return {text:""};
  const richText=normalizeRichText(output,output.text);
  return {text:output.text,...(richText?{richText}:{})};
}
export function renderRichExpression(definition:RichExpressionDefinition,library:readonly RichExpressionDefinition[],levelId:string,resolveField:(field:string,token:string)=>string):RichText{
  const expanded=expandRichExpressionSource(definition,library,levelId);
  return projectRichTemplate(expanded.text,expanded.richText,resolveField);
}

/** Only explicitly associated expression records and their dependency closure
 * travel with a view. Never include the whole account library. */
export function associatedRichExpressions(ids:readonly string[],library:readonly RichExpressionDefinition[]):RichExpressionDefinition[]{
  const byId=new Map(library.map(item=>[item.id,item])),wanted=new Set<string>();
  const pending=[...new Set(ids)];
  while(pending.length){
    const id=pending.pop()!;if(wanted.has(id))continue;
    const item=byId.get(id);if(!item)continue;wanted.add(id);
    pending.push(...referenceIds(item.expression));
  }
  return library.filter(item=>wanted.has(item.id)).map(item=>structuredClone(item));
}
/** Explicit portable/shared initialization only. Account general definitions
 * belong to this user and are never overwritten/imported into another account
 * from a tree snapshot. Compatible missing backups become local private defs. */
export function mergeRichExpressionFallback(privateLibrary:readonly RichExpressionDefinition[],generalLibrary:readonly RichExpressionDefinition[],incoming:readonly RichExpressionDefinition[],treeTypeId?:string):RichExpressionDefinition[]{
  const merged=[...privateLibrary],ids=new Set([...privateLibrary,...generalLibrary].map(item=>item.id));
  for(const item of incoming){
    if(merged.length>=maxCardCustomExpressions||!validRichExpressionId(item.id)||ids.has(item.id)||(treeTypeId!==undefined&&!typeCompatible(item,treeTypeId)))continue;
    const local=asPrivate(structuredClone(item));
    // Distinct imported IDs retain their names; legacy duplicate display names
    // are rendered with disambiguation. Never discard an associated definition
    // merely because an independently created destination name is identical.
    merged.push(local);ids.add(item.id);
  }
  return merged;
}

/** Preference boundary: canonical storage is an account-private array of
 * bounded typed records. Schema eligibility is additionally checked by the
 * editor and by each renderer's authorized field resolver. */
export function normalizeStoredRichExpressions(value:unknown,scope:"private"|"general"):RichExpressionDefinition[]{
  const invalid=()=>{throw Error(messages.unableToSavePreferences);};
  if(!Array.isArray(value)||value.length>maxCardCustomExpressions)return invalid();
  const ids=new Set<string>(),result:RichExpressionDefinition[]=[];
  const validType=(id:unknown):id is string=>typeof id==="string"&&/^[a-zA-Z0-9_-]{1,140}$/.test(id)&&!["__proto__","constructor","prototype"].includes(id);
  for(const item of value){
    if(!object(item)||!validRichExpressionId(item.id)||ids.has(item.id)||typeof item.name!=="string"||!item.name.trim()||item.name.length>100||
      typeof item.expression!=="string"||item.expression.length>maxCardTemplateLength||item.scope!==undefined&&item.scope!==scope||
      item.levelIds!==undefined&&!validLevelIds(item.levelIds)||item.usage!==undefined&&!validRichExpressionUsage(item.usage))return invalid();
    if(scope==="general"?(item.sourceTreeTypeId!==undefined||item.treeTypeId!==undefined&&!validType(item.treeTypeId)):
      (item.treeTypeId!==undefined||item.sourceTreeTypeId!==undefined&&!validType(item.sourceTreeTypeId)))return invalid();
    const richText=normalizeRichText(item.richText,item.expression);
    if(item.richText!==undefined&&!richText)return invalid();
    const localizedName=normalizeLocalizedName(item.localizedName,item.name,100);
    const definition:RichExpressionDefinition={
      id:item.id,name:item.name,expression:item.expression,scope,
      ...(richText?{richText}:{}),
      ...(localizedName?{localizedName}:{}),
      ...(item.levelIds!==undefined?{levelIds:[...item.levelIds as string[]]}:{}),
      ...(validRichExpressionUsage(item.usage)?{usage:item.usage}:{}),
      ...(typeof item.treeTypeId==="string"?{treeTypeId:item.treeTypeId}:{}),
      ...(typeof item.sourceTreeTypeId==="string"?{sourceTreeTypeId:item.sourceTreeTypeId}:{}),
    };
    ids.add(definition.id);result.push(definition);
  }
  const byId=new Map(result.map(item=>[item.id,item])),active=new Set<string>(),done=new Set<string>();
  function visit(item:RichExpressionDefinition){
    if(active.has(item.id))return invalid();
    if(done.has(item.id))return;
    active.add(item.id);
    for(const part of richTemplateParts(item.expression)){
      const key=part.field;if(key===undefined)continue;
      const ref=richExpressionReferenceId(key);
      if(ref!==undefined){
        if(!validRichExpressionId(ref))return invalid();
        const dependency=byId.get(ref);
        if(dependency){
          if(!richExpressionUsageCovers(item,dependency))return invalid();
          if(scope==="general"&&dependency.treeTypeId&&dependency.treeTypeId!==item.treeTypeId)return invalid();
          if(item.levelIds===undefined?dependency.levelIds!==undefined:!levelCoverage(item.levelIds,dependency.levelIds))return invalid();
          visit(dependency);
        }else if(scope==="general")return invalid();
        // Private records may refer to a general definition in another key.
        // Deleted or missing references fail safely at render, and are kept
        // intact for explicit repair rather than silently deleting content.
      }else if(scope==="general"){
        if(key.startsWith("expr:"))return invalid();
        if(!item.treeTypeId&&!universalKeys.has(key))return invalid();
        if(item.treeTypeId&&!universalKeys.has(key)&&!key.startsWith("p:")&&key!=="status"&&
          !["quizPrompt","quizPoints","quizKind","quizOptions","quizPassMinimum"].includes(key))return invalid();
      }
    }
    active.delete(item.id);done.add(item.id);
  }
  for(const item of result)visit(item);
  return result;
}
