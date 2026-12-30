"use client";
import { isChoiceFilter } from "../../../../domain/filtering/filtering";
import {CompactField} from "../../../../shared/ui/CompactField";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { messages } from "../../../../shared/i18n/translations";
import { Search, X, Replace, BrainCircuit, CircleAlert } from "lucide-react";
import { useContext,useEffect, useRef, useState } from "react";
import type { FilterRule } from "../../../../domain/filtering/filtering";
import { defaultRule, isPresenceOperator } from "../../../../domain/filtering/filtering";
import { useWorkspace } from "../../../../workspace/context";
import { FilterValueInput } from "./FilterControl";
import LogicFilterEditor from "./LogicFilterEditor";
import ColumnFilterOptions from "../table/ColumnFilterOptions";
import { usePreferences } from "../../../preferences/preferences";
import {AppPromptContext} from "../../../../shared/ui/AppPrompts";
import ActionButton from "../../../../shared/ui/ActionButton";
import {semanticDownloadMB} from "../../../../domain/filtering/semantic-search";
import SettingsCheckRow from "../../../../shared/ui/SettingsCheckRow";
import {smartSearchAvailable,smartSearchEnabled} from "../../../../domain/filtering/smart-search";
import {canReplaceRule} from "../../../../domain/filtering/text-replacement";
import {definitionColumns} from "../../../../domain/properties/tree-properties";
import { groupedPropertyFields, selectablePropertyFields } from "../../property-field-tree";
export default function SearchControl({ focusOnMount = false,onPreviewClose }: { focusOnMount?: boolean;onPreviewClose?:()=>void } = {}) {
  const searchInput = useRef<HTMLInputElement>(null);
  const searchRoot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusOnMount) return;
    let frame = 0;
    const focus = () => {
      const field =
        searchInput.current ||
        searchRoot.current?.querySelector<HTMLElement>("input,button,select");
      field?.focus({ preventScroll: true });
    };
    // Parent modal effects run after this child; wait until the modal is visible.
    const host = searchRoot.current?.closest("dialog");
    if (host && !host.open) frame = requestAnimationFrame(focus);
    else focus();
    return () => {
      if (frame) cancelAnimationFrame(frame);
    };
  }, [focusOnMount]);
  const { search, setSearch, searchOptions, setSearchOptions, fieldInfo, keys, label, $tr, tree, definitions,canTextReplace,previewTextReplacement,busy,error,semanticSearch } =
    useWorkspace();
  const { activeLanguage } = usePreferences();
  const propertyGroups = groupedPropertyFields(keys.map(key=>({key,label:label(key)})),tree?.propertyDefinitions??definitions??[],$tr,!!tree?.id?.startsWith("system-"),activeLanguage);
  const propertyChoices = propertyGroups.flatMap(group=>selectablePropertyFields(group.fields));
  const info =
    searchOptions.field === "all"
      ? { type: "text" as const, options: [] }
      : fieldInfo(searchOptions.field);
  const rule = { ...searchOptions, value: search };
  const [replacement,setReplacement]=useState("");
  const [previewFailed,setPreviewFailed]=useState(false);
  const propertyType=definitionColumns(tree?.propertyDefinitions??definitions??[]).find(c=>c.key===searchOptions.field)?.definition.type;
  const textScope=searchOptions.field==="all"||["name","description","quizPrompt","quizOptions","quizCorrectExplanation","quizWrongExplanation"].includes(searchOptions.field)||searchOptions.field.startsWith("p:")&&info.type==="text"&&propertyType!=="link";
  const knownField=searchOptions.field==="all"||keys.includes(searchOptions.field);
  const smartAvailable=knownField&&smartSearchAvailable(searchOptions,info.type,propertyType);
  const smart=knownField&&smartSearchEnabled(searchOptions,info.type,propertyType);
  const prompts=useContext(AppPromptContext);
  const semanticStage=semanticSearch?.progress.stage??"idle";
  const semanticBusy=["preparing","loading","indexing","searching"].includes(semanticStage);
  const semanticReady=semanticStage==="ready"&&!!semanticSearch?.modelReady;
  const semanticState=semanticSearch?.progress;
  const startMeaningSearch=async()=>{
    if(!semanticSearch?.available||semanticBusy||busy)return;
    if(!semanticSearch.modelReady){
      if(!prompts||!await prompts.confirmAction($tr(messages.semanticDownloadConfirm,semanticDownloadMB),false,{
        title:$tr(messages.semanticSearch),submitLabel:$tr(messages.semanticDownloadAndSearch),
      }))return;
    }
    semanticSearch.start();
  };
  const semanticStatus=semanticStage==="preparing"?$tr(messages.semanticPreparing):
    semanticStage==="loading"?$tr(messages.semanticLoading):
    semanticStage==="indexing"?$tr(messages.semanticIndexing,semanticState?.done??0,semanticState?.total??0):
    semanticStage==="searching"?$tr(messages.semanticSearching):
    semanticReady?$tr(messages.semanticResults,semanticSearch?.hits?.size??0,semanticState?.total??0):
    semanticStage==="ready"?$tr(messages.semanticNoDocuments):
    semanticStage==="error"?$tr(messages.semanticFallbackError):$tr(messages.semanticLexicalFallback);
  const canClear =
    !isChoiceFilter(info.type) &&
    (isPresenceOperator(rule.operator) || search !== "" || (rule.operator === "range" && !!rule.upperValue));
  const clearLabel = $tr(messages.clearNodeSearch);
  const change = (v: FilterRule) => {
    setSearch(v.value);
    setSearchOptions((previous) => ({ ...previous, ...v, field: previous.field }));
  };
  return (
    <div
      className="search-control"
      data-focus-group="view-actions"
      data-focus-pair=""
      onKeyDown={(event) => {
        if (
          event.defaultPrevented ||
          event.nativeEvent.isComposing ||
          event.shiftKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          event.target !== searchInput.current
        )
          return;
        const field = searchInput.current;
        if (!field) return;
        if(event.key==="Enter"&&smart&&semanticSearch?.available&&!semanticBusy&&!busy){
          event.preventDefault();void startMeaningSearch();return;
        }
        const nextArrow = getComputedStyle(field).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
        const atEnd =
          field.selectionStart === field.value.length && field.selectionEnd === field.value.length;
        if (event.key === "Escape" || (event.key === nextArrow && atEnd)) {
          const options = event.currentTarget.querySelector<HTMLElement>(
            "[data-focus-pair-options]:not(:disabled)",
          );
          if (options) {
            event.preventDefault();
            options.focus({ preventScroll: true });
          }
        }
      }}
    >
      <div
        ref={searchRoot}
        className="content-search workspace-search-field"
        data-has-value={canClear}
        data-numeric-range={info.type === "number" && rule.operator === "range" || undefined}
        data-date-filter={info.type === "date" || undefined}
      >
        {smart&&semanticSearch?<ActionButton
          className="workspace-semantic-action"
          data-semantic-main-action=""
          aria-label={semanticBusy?$tr(messages.cancel)+": "+semanticStatus:$tr(semanticSearch.modelReady?messages.semanticSearch:messages.semanticDownloadAndSearch)+" · "+semanticStatus}
          title={semanticBusy?$tr(messages.cancel)+": "+semanticStatus:$tr(semanticSearch.modelReady?messages.semanticSearch:messages.semanticDownloadAndSearch)+" · "+semanticStatus}
          disabled={!semanticBusy&&(!semanticSearch.available||busy)}
          onClick={semanticBusy?semanticSearch.cancel:()=>void startMeaningSearch()}>
          {semanticBusy?<X size={15} aria-hidden="true"/>:semanticStage==="error"?<CircleAlert size={15} aria-hidden="true"/>:<BrainCircuit size={15} aria-hidden="true"/>}
        </ActionButton>:<Search className="workspace-search-icon" size={15} aria-hidden="true" />}
        {smart&&semanticSearch&&<span className="workspace-semantic-status" role="status" aria-live="polite">{semanticStatus}</span>}
        {semanticBusy&&semanticState?.total!==undefined&&semanticState.total>0&&<progress className="workspace-semantic-progress" value={semanticState.done??0} max={semanticState.total} aria-label={semanticStatus}/>}
        <FilterValueInput
          rule={rule}
          {...info}
          label={$tr(messages.searchNodes)}
          onChange={change}
          inputRef={searchInput}
        />
        {canClear && (
          <button
            type="button"
            className="workspace-search-clear"
            title={clearLabel}
            aria-label={clearLabel}
            onClick={() => {
              change(isPresenceOperator(rule.operator)?{...defaultRule(info.type),values:undefined,otherValues:undefined,upperValue:undefined}:{ ...rule, value: "", upperValue: undefined });
              searchInput.current?.focus();
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </div>
      <ColumnFilterOptions
        focusPartner
        searchHelp
        modeIndicator={smart?{label:semanticReady?$tr(messages.semanticSearch):$tr(messages.smartSearch)+" · "+$tr(messages.semanticLexicalFallback),symbol:semanticBusy?"…":semanticStage==="error"?"!":semanticReady?"≋":"≈"}:undefined}
        advancedActive={!!searchOptions.logic}
        replacementContent={!smart&&canTextReplace&&tree&&!tree.id.startsWith("system-")&&textScope?close=><div className="text-replace-options">
          <CompactField label={$tr(messages.textReplaceWith)}>
            <input aria-label={$tr(messages.textReplaceWith)} dir="auto" value={replacement} maxLength={10000} onChange={event=>{setReplacement(event.target.value);setPreviewFailed(false);}}/>
          </CompactField>
          <button type="button" className="button" disabled={busy||!canReplaceRule(rule)}
            onClick={()=>{if(previewTextReplacement(searchOptions.field,rule,replacement)){setPreviewFailed(false);close();onPreviewClose?.();}else setPreviewFailed(true);}}>
            <Replace size={16} aria-hidden="true"/>{$tr(messages.textReplacePreview)}
          </button>
          {previewFailed&&<p className="form-error" role="alert">{$tr(error||messages.textReplaceNoMatches)}</p>}
          {!canReplaceRule(rule)&&rule.value&&<small>{$tr(messages.textReplaceUnsupported)}</small>}
        </div>:undefined}
        advancedContent={
          <LogicFilterEditor
            key={tree?.id??"none"}
            current={searchOptions.logic} treeId={tree?.id}
            fields={keys.map((key) => ({ key, label: label(key) }))}
            definitions={tree?.propertyDefinitions??definitions} appManaged={!!tree?.id?.startsWith("system-")}
            onApply={(logic) => setSearchOptions((previous) => ({ ...previous, logic }))}
          />
        }
        rule={rule}
        {...info}
        label={$tr(messages.search)}
        onChange={change}
      >
        <CompactField label={$tr(messages.searchIn)}>
              <FieldMenu
            aria-label={$tr(messages.searchIn)}
            value={searchOptions.field}
            propertyGroups={propertyGroups}
            onValueChange={(fieldValue) => {
              const field = fieldValue;
              setSearch("");
              setSearchOptions((previous) => ({
                ...defaultRule(field === "all" ? "text" : fieldInfo(field).type),
                field,
                logic: previous.logic,
                smart:previous.smart,
              }));
            }}
          >
            <option value="all">{$tr(messages.allFields)}</option>
            {propertyChoices.map(({key,label}) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </FieldMenu>
        </CompactField>
        <SettingsCheckRow data-smart-search="" checked={smart} disabled={!smartAvailable}
          onChange={event=>setSearchOptions(previous=>({...previous,smart:event.target.checked}))}>{$tr(messages.smartSearch)}</SettingsCheckRow>
        {smart&&semanticSearch&&<div data-semantic-search-controls="">
          <ActionButton data-semantic-search-start="" disabled={!semanticSearch.available||semanticBusy||busy} onClick={()=>void startMeaningSearch()}>
            <BrainCircuit size={16} aria-hidden="true"/>{$tr(semanticSearch.modelReady?messages.semanticSearch:messages.semanticDownloadAndSearch)}
          </ActionButton>
          {semanticBusy&&<ActionButton data-semantic-search-cancel="" onClick={semanticSearch.cancel}>{$tr(messages.cancel)}</ActionButton>}
          <small role={semanticStage==="error"?"alert":"status"} aria-live="polite">{semanticStatus}</small>
          {semanticBusy&&semanticState?.total!==undefined&&semanticState.total>0&&<progress value={semanticState.done??0} max={semanticState.total} aria-label={semanticStatus}/>}
          {semanticState?.truncated&&<small role="status">{$tr(messages.semanticScopeLimited)}</small>}
        </div>}
      </ColumnFilterOptions>
    </div>
  );
}
