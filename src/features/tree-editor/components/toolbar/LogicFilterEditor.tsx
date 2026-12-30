"use client";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Check, Info, Save, Pencil, Trash2 } from "lucide-react";
import {
  compileLogicFilter,
  logicExpressionNameConflict,
  logicExpressionLibraryConflict,
  maxLogicExpressionLength,
  maxLogicExpressions,
  maxLogicNameLength,
  type LogicFilter,
} from "../../../../domain/filtering/advanced-filter";
import { libraryName, type LocalizedLibraryName } from "../../../../domain/library/localized-library-name";
import LabelTranslations from "../../../../shared/ui/LabelTranslations";
import {CompactField} from "../../../../shared/ui/CompactField";
import { messages } from "../../../../shared/i18n/translations";
import ActionButton from "../../../../shared/ui/ActionButton";
import ExpressionInput from "../../../../shared/ui/ExpressionInput";
import { createPortal } from "react-dom";
import Dialog, { suspendCallerDialog } from "../../../../shared/ui/Dialog";
import { groupedPropertyFields } from "../../property-field-tree";
import type { PropertyDefinition } from "../../../../domain/properties/tree-properties";
import { canonicalLogicName } from "../../../../domain/filtering/advanced-filter";
import { activeLogicDraft, dependentExpressions, removeLogicReferences, savedExpressionPreferenceCleanup, savedExpressionKey, richExpressionsUsingSavedLogic } from "../../../../domain/filtering/saved-expressions";
import { AppPromptContext } from "../../../../shared/ui/AppPrompts";
import { useSavedState, useSettings } from "../../../preferences/settings-store";
import { usePreferences } from "../../../preferences/preferences";
import { logicErrorText } from "../../logic-filter-presentation";

type Reference = { key: string; label: string };
function LogicExpressionField({
  label,
  value,
  references, definitions=[], appManaged=false, aliases=[],
  onChange,
}: {
  label: string;
  value: string;
  references: Reference[]; definitions?: readonly PropertyDefinition[]; appManaged?:boolean; aliases?: Reference[];
  onChange: (value: string) => void;
}) {
  const { t,activeLanguage } = usePreferences();
  return <ExpressionInput label={label} value={value} onChange={onChange}
    references={[...references,...aliases]} referenceGroups={[...groupedPropertyFields(references,definitions,t,appManaged,activeLanguage),{id:"saved-expressions",label:t(messages.logicFilterSavedExpressions),fields:aliases.map(field=>({key:field.key,label:field.label,name:field.label,field,children:[]}))}]}
    referenceJoiner=" " rows={2} maxLength={maxLogicExpressionLength} />;
}

export const logicFilterHelpGroups = [
  { label: messages.logicFilterHelpAnd, syntax: "AND / &&" },
  { label: messages.logicFilterHelpOr, syntax: "OR / ||" },
  { label: messages.logicFilterHelpNot, syntax: "NOT / !" },
  { label: messages.logicFilterHelpContains, syntax: "CONTAINS" },
  { label: messages.logicFilterHelpBoolean, syntax: "TRUE / FALSE" },
  { label: messages.logicFilterHelpCompare, syntax: "=  ==  !=  <  >  <=  >=" },
  { label: messages.logicFilterHelpArithmetic, syntax: "+  -  −  *  ×  /  ÷  %  ^" },
  { label: messages.logicFilterHelpReferences, syntax: '( )   {{field}}   "text"' },
] as const;


export default function LogicFilterEditor({
  current,
  fields, definitions=[], appManaged=false, treeId,
  onApply,
}: {
  current?: LogicFilter;
  fields: Reference[]; definitions?: readonly PropertyDefinition[]; appManaged?:boolean; treeId?:string;
  onApply: (value?: LogicFilter) => void;
}) {
  const { t,activeLanguage } = usePreferences();
  const settings=useSettings();
  const prompts=useContext(AppPromptContext);
  const [saved,setSaved]=useSavedState<LogicFilter["expressions"]|null>(savedExpressionKey(treeId),null);
  const expressions=useMemo(()=>{
    const base=saved??[];const names=new Set(base.map(item=>canonicalLogicName(item.name)));
    // Older saved views contain self-contained expressions which may not have
    // been migrated to the library yet. Preserve their unique names.
    return [...base,...(current?.expressions??[]).filter(item=>!names.has(canonicalLogicName(item.name)))];
  },[saved,current?.expressions]);
  const [resultValue,setResultValue]=useState(current?.result??"");
  const skipSync=useRef(false);
  useEffect(()=>{if(skipSync.current){skipSync.current=false;return;}setResultValue(current?.result??"");},[current]);
  const draft=useMemo(()=>({expressions,result:resultValue}),[expressions,resultValue]);
  const [editing,setEditing]=useState<{index:number;name:string;expression:string;localizedName?:LocalizedLibraryName}|null>(null);
  const [editError,setEditError]=useState("");
  const [deleteError,setDeleteError]=useState("");
  const latest=useRef({expressions,values:settings.values,current,resultValue});latest.current={expressions,values:settings.values,current,resultValue};
  const editDialog=useRef<HTMLDialogElement>(null);
  const resumeEdit=useRef<(()=>void)|undefined>(undefined);
  function closeEdit(){editDialog.current?.close();resumeEdit.current?.();resumeEdit.current=undefined;setEditing(null);setEditError("");}
  function openEdit(index:number,doc:Document){resumeEdit.current=suspendCallerDialog(doc);setEditError("");setEditing(index<0?{index,name:"",expression:resultValue}:{index,...expressions[index]});}
  const itemFor=(edit:NonNullable<typeof editing>)=>{
    const name=edit.index>=0?expressions[edit.index]?.name??edit.name.trim():edit.name.trim();
    return {name,expression:edit.expression,localizedName:edit.localizedName?.source===name?edit.localizedName:undefined};
  };
  function editNameError(edit:NonNullable<typeof editing>){
    const conflict=logicExpressionNameConflict(expressions,fields.map(field=>field.key),itemFor(edit),edit.index);
    if(conflict)return conflict==="field"?messages.logicFilterDuplicate:messages.duplicateNamedEntry;
    const item=itemFor(edit);
    if(!item.name)return;
    const next=edit.index<0?[...expressions,item]:expressions.map((expr,i)=>i===edit.index?item:expr);
    if(logicExpressionLibraryConflict(next,saved??[]))return messages.duplicateNamedEntry;
  }
  const nameError=editing?editNameError(editing):undefined;
  const migrationError=logicExpressionLibraryConflict(expressions,saved??[]);
  function saveEdit(){
    if(!editing||!editing.name.trim())return;
    if(nameError){setEditError(t(nameError));return;}
    const item=itemFor(editing);
    const next=editing.index<0?[...expressions,item]:expressions.map((expr,i)=>i===editing.index?item:expr);
    const candidate={expressions:next,result:"TRUE"};const verified=compileLogicFilter(candidate,fields.map(field=>field.key));
    if(verified.error){setEditError(logicErrorText(verified.error,candidate,t));return;}
    setSaved(next);setDeleteError("");closeEdit();
  }
  async function removeExpression(index:number){
    const selected=index>=0?expressions[index]:undefined;
    // A legacy alias may have two records with the same canonical spelling.
    // Removing only one occurrence repairs that list; the surviving alias
    // remains a valid reference, so do not cascade/delete dependent settings.
    if(selected&&expressions.some((item,i)=>i!==index&&canonicalLogicName(item.name)===canonicalLogicName(selected.name))){
      if(JSON.stringify(latest.current.expressions)!==JSON.stringify(expressions)||latest.current.current!==current){
        setDeleteError(t(messages.savedExpressionStateChanged));return;
      }
      const next=expressions.filter((_,i)=>i!==index);
      setSaved(next);setDeleteError("");
      // If the active snapshot contains the same legacy duplicate, repair one
      // matching record there as well while retaining the other alias.
      if(current){
        const alias=canonicalLogicName(selected.name);
        const matches=current.expressions.filter(item=>canonicalLogicName(item.name)===alias);
        const exact=current.expressions.findIndex(item=>JSON.stringify(item)===JSON.stringify(selected));
        if(matches.length>1&&exact>=0){
          skipSync.current=true;
          onApply({...current,expressions:current.expressions.filter((_,i)=>i!==exact)});
        }
      }
      return;
    }
    const names=index<0?expressions.map(item=>item.name):[expressions[index]?.name].filter(Boolean);
    if(!names.length)return;
    const removed=dependentExpressions(expressions,names);
    function blocked(values:Record<string,unknown>){
      const affected=richExpressionsUsingSavedLogic(values,treeId,removed);
      if(!affected.length)return false;
      setDeleteError(t(messages.savedExpressionRichDependencyBlocked)+" "+affected.map(item=>libraryName(item,activeLanguage)).join(", "));
      return true;
    }
    if(blocked(settings.values))return;
    const next=expressions.filter(item=>!removed.has(canonicalLogicName(item.name)));
    const draftPlan=removeLogicReferences(draft,removed),activePlan=removeLogicReferences(current,removed);
    const plan=savedExpressionPreferenceCleanup(settings.values,treeId,removed);
    const faceLabels=(faces:string[]|undefined)=>faces?.map(face=>{if(face==="library")return t(messages.cardFormatExpression);const [view,side]=face.split(":");return t(view==="grid"?messages.grid:messages.slides)+" / "+t(side==="front"?messages.frontFace:messages.backFace);}).join(", ")??"";
    const affected=plan.usages.map(use=>(use.kind==="export"?t(messages.export):use.kind==="card"?faceLabels(use.faces):t(messages.savedViews)+" / "+(use.name??"")+(use.kind==="view-card"?" / "+faceLabels(use.faces):" / "+t(messages.logicFilterTitle)))+(use.names?.length?": "+use.names.map(item=>libraryName(item,activeLanguage)).join(", "):""));
    if(activePlan.reset)affected.push(t(messages.savedExpressionActiveFilter));
    if(draftPlan.reset)affected.push(t(messages.savedExpressionDraft));
    const confirm=index<0||removed.size>1||affected.length>0;
    if(confirm){
      const message=t(messages.savedExpressionDeleteConsequences)+"\n\n"+expressions.filter(item=>removed.has(canonicalLogicName(item.name))).map(item=>"• "+libraryName(item,activeLanguage)).join("\n")+(affected.length?"\n\n"+affected.map(item=>"• "+item).join("\n"):"");
      if(!prompts||!await prompts.confirmAction(message,true,{title:t(index<0?messages.savedExpressionDeleteAll:messages.savedExpressionDeleteTitle),submitLabel:t(index<0?messages.savedExpressionDeleteAll:messages.savedExpressionDeleteTitle)}))return;
      if(blocked(latest.current.values))return;
      if(JSON.stringify(latest.current.expressions)!==JSON.stringify(expressions)||latest.current.resultValue!==resultValue||latest.current.current!==current||JSON.stringify(savedExpressionPreferenceCleanup(latest.current.values,treeId,removed))!==JSON.stringify(plan)){setDeleteError(t(messages.savedExpressionStateChanged));return;}
    }
    // Remove only affected live references. A card with no remaining content
    // returns to its normal selected fields; an empty export uses its name.
    for(const [key,value] of Object.entries(plan.patches))settings.set(key,value);
    setSaved(next);setDeleteError("");
    if(draftPlan.reset)setResultValue("");
    if(activePlan.affected){skipSync.current=true;onApply(activePlan.logic);}
  }


  const [validate, setValidate] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const resumeFilter = useRef<(() => void) | undefined>(undefined);
  function closeHelp() {
    helpDialog.current?.close();
    resumeFilter.current?.();
    resumeFilter.current = undefined;
    setHelpOpen(false);
  }
  const activeDraft=useMemo(()=>activeLogicDraft(draft),[draft]);
  const compiled = useMemo(
    () =>
      compileLogicFilter(
        activeDraft,
        fields.map(({ key }) => key),
      ),
    [activeDraft, fields],
  );
  const expression = t(messages.logicFilterExpression);
  const name = t(messages.logicFilterName);
  const result = t(messages.quizOutcome);
  const references = (count:number)=>expressions.slice(0,count).map(item=>({key:item.name,label:libraryName(item,activeLanguage)}));
  return (
    <section className="logic-filter-editor" aria-label={t(messages.logicFilterTitle)}>
      <div className="logic-filter-heading">
        <h3>{t(messages.logicFilterTitle)}</h3>
        <button type="button" className="icon-button" aria-label={t(messages.logicFilterHelpTitle)}
          title={t(messages.logicFilterHelpTitle)} aria-haspopup="dialog"
          onClick={(event) => {
            resumeFilter.current = suspendCallerDialog(event.currentTarget.ownerDocument);
            setHelpOpen(true);
          }}>
          <Info size={16} aria-hidden="true" />
        </button>
      </div>
      {helpOpen && createPortal(
        <Dialog ref={helpDialog} open className="modal logic-filter-help-dialog"
          title={t(messages.logicFilterHelpTitle)} onCloseRequest={closeHelp}>
          <p>{t(messages.logicFilterHelpGuide)}</p>
          <dl className="logic-filter-keywords">
            {logicFilterHelpGroups.map(({ label, syntax }) => (
              <div key={syntax}>
                <dt>{t(label)}</dt>
                <dd><bdi dir="ltr"><code>{syntax}</code></bdi></dd>
              </div>
            ))}
          </dl>
          <p>{t(messages.logicFilterHelpSyntax)}</p>
          <bdi dir="ltr"><code>{'{{name}} CONTAINS "A" AND NOT ({{name}} = "AB")'}</code></bdi>
        </Dialog>,
        document.body
      )}
      <LogicExpressionField definitions={definitions} appManaged={appManaged}
        label={result} value={resultValue} references={fields} aliases={references(expressions.length)} onChange={setResultValue}/>
      <ActionButton disabled={!resultValue.trim()||expressions.length>=maxLogicExpressions}
        onClick={event=>openEdit(-1,event.currentTarget.ownerDocument)}>
        <Save size={16} aria-hidden="true" />{t(messages.logicFilterSaveCurrent)}
      </ActionButton>
      {!!expressions.length&&<div className="logic-saved-expressions"><strong>{t(messages.logicFilterSavedExpressions)}</strong>
        {expressions.map((item,index)=><div key={JSON.stringify([item.name,index])} className="logic-saved-expression" data-logic-saved-expression={item.name}>
          <bdi>{libraryName(item,activeLanguage)}</bdi>
          <button type="button" className="icon-button" aria-label={t(messages.logicFilterEditSaved)+": "+libraryName(item,activeLanguage)} onClick={event=>openEdit(index,event.currentTarget.ownerDocument)}><Pencil size={16}/></button>
          <button type="button" className="icon-button" aria-label={t(messages.logicFilterRemove)+": "+libraryName(item,activeLanguage)} onClick={()=>removeExpression(index)}><Trash2 size={16}/></button>
        </div>)}
        <ActionButton data-delete-all-expressions="" onClick={()=>void removeExpression(-1)}><Trash2 size={16}/>{t(messages.savedExpressionDeleteAll)}</ActionButton>
      </div>}
      {deleteError&&<p className="form-error" role="alert">{deleteError}</p>}
      {editing&&createPortal(<Dialog ref={editDialog} open allowChild className="modal logic-filter-saved-dialog" title={t(editing.index<0?messages.logicFilterSaveCurrent:messages.logicFilterEditSaved)} onCloseRequest={closeEdit}>
        <LabelTranslations rows={[{id:"expression-name",name:editing.name,localizedName:editing.localizedName}]} label={messages.logicFilterName} limit={maxLogicNameLength}
          validateUpdates={apply=>editNameError({...editing,localizedName:apply("expression-name",editing.name,editing.localizedName)})}
          onChange={apply=>{setEditError("");setEditing(old=>old?{...old,localizedName:apply("expression-name",old.name,old.localizedName)}:old);}}/>
        <CompactField label={name}><input data-logic-expression-name="" value={editing.name} readOnly={editing.index>=0} aria-invalid={!!nameError||undefined} maxLength={maxLogicNameLength} onChange={event=>{setEditError("");setEditing({...editing,name:event.target.value});}}/></CompactField>
        <LogicExpressionField label={expression} value={editing.expression} definitions={definitions} appManaged={appManaged} references={fields} aliases={references(editing.index<0?expressions.length:editing.index)} onChange={value=>{setEditError("");setEditing({...editing,expression:value});}}/>
        {(nameError||editError)&&<p role="alert" className="form-error" data-logic-expression-error="">{nameError?t(nameError):editError}</p>}
        <ActionButton className="button primary" data-save-logic-expression="" disabled={!editing.name.trim()||!!nameError} onClick={saveEdit}><Save size={16}/>{t(messages.save)}</ActionButton>
      </Dialog>,document.body)}
      {migrationError&&<p role="alert" className="form-error">{t(messages.duplicateNamedEntry)}</p>}
      {validate && compiled.error && (
        <p className="form-error" role="alert">
          {logicErrorText(compiled.error, activeDraft, t)}
        </p>
      )}
      <div className="export-actions" role="group" aria-label={result}>
        <ActionButton
          className="button primary"
          disabled={migrationError}
          onClick={() => {
            if(migrationError)return;
            setValidate(true);
            if (!compiled.error) {
              if(expressions.length<=maxLogicExpressions&&expressions.length&&(saved?.length??0)!==expressions.length)setSaved(expressions);
              onApply(activeDraft);
            }
          }}
        >
          <Check size={16} aria-hidden="true" />
          {t(messages.logicFilterApply)}
        </ActionButton>
        {current && (
          <ActionButton onClick={() => onApply(undefined)}>
            {t(messages.logicFilterDisable)}
          </ActionButton>
        )}
      </div>
      {current && (
        <p className="action-hint" role="status">
          {t(messages.logicFilterActive)}
        </p>
      )}
    </section>
  );
}
