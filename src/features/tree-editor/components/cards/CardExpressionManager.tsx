"use client";
import { useContext, useState } from "react";
import { Plus, Pencil, Save, Trash2 } from "lucide-react";
import { ContextHelpButton } from "../../../../workspace/components/DialogHelp";
import { nodeLevelLabel, type NodeLevel } from "../../../../domain/trees/node-levels";
import { normalizeRichText } from "../../../../domain/trees/rich-text";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import { definitionColumns } from "../../../../domain/properties/tree-properties";
import { isPropertyTree } from "../../../../domain/properties/property-tree";
import { selectableTreeTypes } from "../../../../domain/trees/model";
import { canonicalListName } from "../../../../domain/trees/unique-list-name";
import { libraryName } from "../../../../domain/library/localized-library-name";
import { AppPromptContext } from "../../../../shared/ui/AppPrompts";
import LabelTranslations from "../../../../shared/ui/LabelTranslations";
import ActionButton from "../../../../shared/ui/ActionButton";
import { savedExpressionAvailable, savedExpressionKey } from "../../../../domain/filtering/saved-expressions";
import type { SavedExpression } from "../../../../domain/filtering/advanced-filter";
import { CompactField } from "../../../../shared/ui/CompactField";
import { messages } from "../../../../shared/i18n/translations";
import Dialog from "../../../../shared/ui/Dialog";
import { useDialogChild } from "../../../../shared/ui/hooks/useDialogChild";
import ExpressionInput from "../../../../shared/ui/ExpressionInput";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { cardFacesPreferenceKey, cardFields, cardExpressionNameConflict, defaultCardFacesForTree,
  maxCardTemplateLength, maxCardCustomExpressions, type CardFacesSettings } from "../../../../domain/trees/card-faces";
import {
  generalRichExpressionsKey, privateRichExpressionsKey, readGeneralRichExpressions, readPrivateRichExpressions, readRichExpressions,
  richExpressionFields, richExpressionUsageCovers, richExpressionDependencies, richExpressionReferenceKey, validateRichExpression, richExpressionDependents, richExpressionCompatible, richExpressionLevels,
  type RichExpressionDefinition,
} from "../../../../domain/trees/rich-expressions";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";
import { useSavedState, useSettings } from "../../../preferences/settings-store";
import { groupedPropertyFields } from "../../property-field-tree";

const representationName=(level:NodeLevel,language:string,t:(value:string)=>string)=>nodeLevelLabel(level,language)||t(level.id==="category"?messages.category:messages.item);
type Draft=Omit<RichExpressionDefinition,"id">&{id?:string};

function expressionLabel(item:RichExpressionDefinition,library:readonly RichExpressionDefinition[],language:string){
  const name=libraryName(item,language);
  const same=library.filter(e=>canonicalListName(libraryName(e,language))===canonicalListName(name));
  return same.length>1?name+" ("+(same.findIndex(e=>e.id===item.id)+1)+")":name;
}

/** One shared definition-management form for the account and per-tree libraries.
 * Display placement belongs to consumers, never to this list. */
export function CardExpressionManager({scope="tree"}:{scope?:"tree"|"general"}={}){
  const {$tr,tree,types=[],typeName,definitions,cardColumnKeys:columnKeys,label,builtInCardFields,busy}=useWorkspace();
  const {activeLanguage}=usePreferences();
  const prompts=useContext(AppPromptContext);
  const general=scope==="general";
  const [logicalLibrary]=useSavedState<SavedExpression[]|null>(savedExpressionKey(general?undefined:tree?.id),null);
  const [legacyFaces]=useSavedState<CardFacesSettings>(cardFacesPreferenceKey(tree?.id),defaultCardFacesForTree(false,isMetaTree(tree)));
  const settings=useSettings();
  const items=general?readGeneralRichExpressions(settings.values):readPrivateRichExpressions(settings.values,tree?.id,legacyFaces);
  const available=general?items:readRichExpressions(settings.values,tree?.id,tree?.type,legacyFaces);
  const appManaged=!!(tree?.id?.startsWith("system-")||isPropertyTree(tree));
  const names=new Map([...cardFields(tree?.propertyDefinitions??definitions??[],activeLanguage),...(builtInCardFields??[])].map(({key,name})=>[key,key.startsWith("p:")?name:$tr(name)]));
  for(const key of columnKeys??[])if(!names.has(key))names.set(key,label(key));
  const privateFields=[...names].map(([key,label])=>({key,label}));
  const fresh=():Draft=>({name:"",expression:"",scope:general?"general":"private",usage:"both"});
  const [draft,setDraft]=useState<Draft>(fresh);
  const [editing,setEditing]=useState(false);
  const child=useDialogChild(editing);
  const [error,setError]=useState("");
  const disabled=!!busy||(!general&&!tree);
  const reset=()=>{setEditing(false);setDraft(fresh());setError("");};
  function begin(item?:RichExpressionDefinition){
    if(editing||disabled||(!item&&items.length>=maxCardCustomExpressions))return;
    setDraft(item?structuredClone(item):fresh());setError("");setEditing(true);
  }
  const nameConflict=cardExpressionNameConflict(items,draft);
  const noLevels=draft.levelIds?.length===0;
  const selectedType=types.find(type=>type.id===draft.treeTypeId);
  const schema=general?(selectedType?.propertyDefinitions??[]):tree?.propertyDefinitions??definitions??[];
  const context={tree:general?null:tree,types,fields:general?undefined:privateFields,
    logicalReferences:(general?[]:logicalLibrary??[]).map(item=>item.name)};
  const candidate:RichExpressionDefinition={...draft,id:draft.id??"new-expression"};
  const levels=richExpressionLevels(candidate,context);
  const eligible=richExpressionFields(candidate,context);
  const schemaNames=new Map(definitionColumns(schema,"",activeLanguage).map(field=>[field.key,field.label]));
  const fields=eligible.map(field=>({key:field.key,label:field.key.startsWith("p:")?(schemaNames.get(field.key)??field.label):names.has(field.key)&&!general?names.get(field.key)!:$tr(field.label)}));
  const keys=fields.map(f=>f.key);
  const logicalRefs=(general?[]:logicalLibrary??[]).filter(item=>savedExpressionAvailable(logicalLibrary??[],item.name,keys)).map(item=>item.name);
  const validationContext={...context,logicalReferences:logicalRefs};
  const deps=richExpressionDependencies(candidate,available,validationContext).filter(item=>
    richExpressionCompatible(item,available,keys,logicalRefs));
  const dependencyGroups=(["general","private"] as const).map(kind=>({
    id:"rich-expressions-"+kind,label:$tr(kind==="general"?messages.generalRichExpressions:messages.treeRichExpressions),
    fields:deps.filter(item=>(item.scope??"private")===kind).map(item=>{
      const key=richExpressionReferenceKey(item.id),label=libraryName(item,activeLanguage);
      return {key,label,name:label,field:{key,label},children:[]};
    }),
  }));
  const referenceGroups=[...groupedPropertyFields(fields,schema,$tr,appManaged,activeLanguage),...dependencyGroups];
  function allDefinitions(){
    const all=[...readGeneralRichExpressions(settings.values)];
    const ids=new Set(Object.keys(settings.values).map(key=>/^tree:(.+):(?:richExpressions|cardFaces)$/.exec(key)?.[1]).filter((id):id is string=>!!id));
    if(tree?.id)ids.add(tree.id);
    for(const id of ids)all.push(...readPrivateRichExpressions(settings.values,id,settings.values[cardFacesPreferenceKey(id)] as CardFacesSettings|undefined));
    return all;
  }
  const update=(patch:Partial<Draft>)=>{setError("");setDraft(old=>({...old,...patch}));};
  function save(){
    if(!editing||disabled)return;
    const previous=items.find(item=>item.id===draft.id),name=previous?.name===draft.name?draft.name:draft.name.trim();
    if(draft.id&&!previous)return;
    if(!name||!draft.expression.trim()&&!previous||noLevels)return;
    if(nameConflict){setError($tr(messages.duplicateNamedEntry));return;}
    if(!previous&&items.length>=maxCardCustomExpressions)return;
    const richText=normalizeRichText(draft.richText,draft.expression);
    const item:RichExpressionDefinition={...candidate,id:previous?.id??crypto.randomUUID(),name,scope:general?"general":"private",
      richText,localizedName:draft.localizedName?.source===name?draft.localizedName:undefined};
    const invalid=validateRichExpression(item,available,validationContext);
    const narrowsScope=previous&&(
      !!item.treeTypeId&&item.treeTypeId!==previous.treeTypeId ||
      !!item.levelIds&&(!previous.levelIds||previous.levelIds.some(level=>!item.levelIds!.includes(level)))
    );
    if(general&&richExpressionDependents(item.id,allDefinitions()).some(dep=>dep.scope!=="general"&&(narrowsScope||!richExpressionUsageCovers(dep,item)))){
      setError($tr(messages.richExpressionScopeUsed));return;
    }
    const candidateLibrary=[...available.filter(definition=>definition.id!==item.id),item];
    // A type template may define a property that an older tree does not yet
    // have. Do not allow compositions with inaccessible references.
    if(invalid||!richExpressionCompatible(item,candidateLibrary,keys,logicalRefs)){setError($tr(messages.richExpressionIncompatible));return;}
    try {
      settings.set(general?generalRichExpressionsKey:privateRichExpressionsKey(tree?.id),
        previous?items.map(e=>e.id===item.id?item:e):[...items,item]);
    } catch {setError($tr(messages.cardCustomExpressionInvalid));return;}
    reset();
  }
  async function remove(item:RichExpressionDefinition){
    if(editing||disabled)return;
    if(richExpressionDependents(item.id,allDefinitions()).length){setError($tr(messages.richExpressionUsed));return;}
    if(!prompts||!await prompts.confirmAction($tr(messages.richExpressionDeleteConfirm)+"\n"+expressionLabel(item,items,activeLanguage),true))return;
    settings.set(general?generalRichExpressionsKey:privateRichExpressionsKey(tree?.id),items.filter(e=>e.id!==item.id));
    setError("");
  }
  return <section className="single-card-expression" data-card-expression-manager="" data-rich-expression-scope={scope}>
    <fieldset className="card-template-editor" disabled={disabled} data-focus-group="card-templates">
      <div className="logic-saved-expressions" data-card-expression-list="">
        {items.map(item=><div key={item.id} className="logic-saved-expression" data-card-expression-id={item.id}>
          <div className="card-expression-summary"><bdi>{expressionLabel(item,items,activeLanguage)}</bdi></div>
          <button type="button" className="icon-button" aria-label={$tr(messages.contentTemplateEdit)+": "+expressionLabel(item,items,activeLanguage)} aria-haspopup="dialog" data-edit-card-expression={item.id} onClick={()=>begin(item)}><Pencil size={16}/></button>
          <button type="button" className="icon-button" aria-label={$tr(messages.contentTemplateRemove)+": "+expressionLabel(item,items,activeLanguage)} onClick={()=>void remove(item)}><Trash2 size={16}/></button>
        </div>)}
      </div>
      {!editing&&error&&<p className="form-error" role="alert">{error}</p>}
      <ActionButton data-add-card-expression="" aria-haspopup="dialog" disabled={disabled||items.length>=maxCardCustomExpressions} onClick={()=>begin()}><Plus size={16} aria-hidden="true"/>{$tr(messages.contentTemplateAdd)}</ActionButton>
    </fieldset>
    {editing&&child.render(<Dialog open={child.active} allowChild dismissOnBackdrop={false}
      className="modal card-expression-edit-dialog" data-card-expression-editor=""
      title={$tr(draft.id?messages.contentTemplateEdit:messages.cardCustomExpressionAdd)} onCloseRequest={reset} headingActions={<ContextHelpButton topic="cardExpressionEdit" title={$tr(draft.id?messages.contentTemplateEdit:messages.cardCustomExpressionAdd)} disabled={disabled}/> }
      footer={<><button type="button" className="button" data-cancel-card-expression="" onClick={reset}>{$tr(messages.cancel)}</button>
        <ActionButton className="button primary" data-save-card-expression="" disabled={disabled||nameConflict||noLevels||!draft.name.trim()||(!draft.expression.trim()&&!draft.id)||(!draft.id&&items.length>=maxCardCustomExpressions)||!!draft.id&&!items.some(item=>item.id===draft.id)} onClick={save}><Save size={16}/>{$tr(messages.save)}</ActionButton></>}>
      <fieldset className="card-template-editor" disabled={disabled}>
      <LabelTranslations rows={[{id:"expression-name",name:draft.name,localizedName:draft.localizedName}]} label={messages.contentTemplateName} limit={100} disabled={disabled}
        validateUpdates={apply=>cardExpressionNameConflict(items,{...draft,localizedName:apply("expression-name",draft.name,draft.localizedName)})?messages.duplicateNamedEntry:undefined}
        onChange={apply=>update({localizedName:apply("expression-name",draft.name,draft.localizedName)})}/>
      <CompactField label={$tr(messages.contentTemplateName)}><input data-card-expression-name="" value={draft.name} maxLength={100} aria-invalid={nameConflict||undefined} onChange={event=>update({name:event.target.value})}/></CompactField>
      {general&&<CompactField label={$tr(messages.treeType)}><FieldMenu data-rich-expression-type="" value={draft.treeTypeId??""} onValueChange={choice=>update({treeTypeId:choice||undefined,levelIds:undefined})}>
        <option value="">{$tr(messages.richExpressionAllTypes)}</option>
        {selectableTreeTypes(types,draft.treeTypeId).map(type=><option key={type.id} value={type.id}>{type.icon} {typeName(type)}</option>)}
      </FieldMenu></CompactField>}
      <CompactField label={$tr(messages.richExpressionUsage)}><FieldMenu data-rich-expression-usage="" value={draft.usage??"both"} onValueChange={choice=>update({usage:choice as RichExpressionDefinition["usage"]})}>
        <option value="both">{$tr(messages.richExpressionUsageBoth)}</option><option value="card">{$tr(messages.richExpressionUsageCard)}</option><option value="export">{$tr(messages.richExpressionUsageExport)}</option>
      </FieldMenu></CompactField>
      <CompactField label={$tr(messages.richExpressionLevels)}><FieldMenu value={draft.levelIds?"selected":"all"} onValueChange={choice=>update({levelIds:choice==="selected"?levels.map(l=>l.id):undefined})}>
        <option value="all">{$tr(messages.propertyAllLevels)}</option><option value="selected">{$tr(messages.propertySelectedLevels)}</option>
      </FieldMenu></CompactField>
      {draft.levelIds&&<fieldset className="inline"><legend>{$tr(messages.nodeLevels)}</legend>{levels.map(l=><label key={l.id} className="check-label"><input type="checkbox" checked={draft.levelIds!.includes(l.id)} onChange={event=>update({levelIds:event.target.checked?[...(draft.levelIds??[]),l.id]:(draft.levelIds??[]).filter(id=>id!==l.id)})}/><bdi>{representationName(l,activeLanguage,$tr)}</bdi></label>)}</fieldset>}
      <ExpressionInput hideVisibleLabel label={$tr(messages.contentTemplateText)}
        savedUse={general?undefined:{treeId:tree?.id,mode:"card",keys}} fieldKey="card-expression" direction="auto" rows={3} maxLength={maxCardTemplateLength}
        value={draft.expression} references={[...fields,...dependencyGroups.flatMap(group=>group.fields.map(node=>node.field))]} referenceGroups={referenceGroups}
        onChange={expression=>update({expression})} richText={{doc:draft.richText,onChange:(expression,richText)=>update({expression,richText})}}/>
      {(nameConflict||noLevels||error)&&<p className="form-error" role="alert" data-card-expression-error="">{nameConflict?$tr(messages.duplicateNamedEntry):noLevels?$tr(messages.richExpressionSelectLevel):error}</p>}
      </fieldset>
    </Dialog>)}
  </section>;
}
