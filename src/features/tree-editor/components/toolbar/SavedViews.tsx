"use client";
import { ContextHelpButton } from "../../../../workspace/components/DialogHelp";
import { newDuplicateLocalizedListName } from "../../../../domain/trees/unique-list-name";
import {validatePreferenceValue} from "../../../../shared/preferences/preference-keys";
import { useManagementConfig } from "../../../app-management/useManagementConfig";
import { shortcutControlProps } from "../../editor-shortcuts";
import { messages } from "../../../../shared/i18n/translations";
import { usePreferences } from "../../../preferences/preferences";
import LabelTranslations from "../../../../shared/ui/LabelTranslations";
import {
  libraryName,
  type LocalizedLibraryName,
} from "../../../../domain/library/localized-library-name";
import RequiredMark from "../../../../shared/ui/RequiredMark";
import React, { useState } from "react";
import { Bookmark, Star, Trash2 } from "lucide-react";
import { useSettings, useSavedState } from "../../../preferences/settings-store";
import { useWorkspace } from "../../../../workspace/context";
import type { TableColumns } from "../../table-columns";
import { defaultRule } from "../../../../domain/filtering/filtering";
import { defaultOutline, defaultSlides } from "../../hooks/useViewFormatting";
import { logicExpressionLibraryConflict } from "../../../../domain/filtering/advanced-filter";
import {
  normalizeSharedCardExpressions, applyCardLayoutWithSharedLibrary,
  cardFacesPreferenceKey,
  defaultCardFaces, defaultCardFacesForTree,
  type CardFacesSettings,
} from "../../../../domain/trees/card-faces";
import { readRichExpressions, privateRichExpressionsKey, type RichExpressionDefinition } from "../../../../domain/trees/rich-expressions";
import { snapshotCardFacesForExpressionLibrary, applyCardExpressionLayout } from "../../../../domain/trees/rich-expression-views";
import Dialog from "../../../../shared/ui/Dialog";
import ActionButton from "../../../../shared/ui/ActionButton";
import { propertyPresentationPreference } from "../../../../domain/properties/property-tree";
import { api } from "../../../../infrastructure/browser/workspace-api";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import { defaultSavedViewId, replaceDefaultSavedView, type SavedView, type SavedViewFormats } from "../../../../shared/preferences/shared-default-view";
export default function SavedViews({
  labeled = false,
  onClose,
}: { labeled?: boolean; onClose?: () => void } = {}) {
  const {
    config: { shortcuts },
  } = useManagementConfig();
  const w = useWorkspace(),
    settings = useSettings();
  const key = "tree:" + (w.tree?.id || "none");
  const [views, setViews] = useSavedState<SavedView[]>(key + ":views", []);
  const [open, setOpen] = useState(false),
    [name, setName] = useState("");
  const { activeLanguage } = usePreferences();
  const [localizedName, setLocalizedName] = useState<LocalizedLibraryName>();
  const [applyError,setApplyError]=useState(false);
  const [savingDefault, setSavingDefault] = useState(false);
  const [saveError, setSaveError] = useState("");
  const canShareDefault = !settings.isolated && !w.propertySource && !isMetaTree(w.tree) && !!settings.owner && w.tree?.owner === settings.owner;
  const savedDefault=views.find(view=>view.id===defaultSavedViewId);
  // A fixed baseline exists on every tree, including read-only / management
  // trees. The owner's old shared snapshot remains available without renaming
  // or removing any of their ordinary named views.
  const defaultView:SavedView=savedDefault??w.tree?.sharedDefaultView??{
    id:defaultSavedViewId,name:messages.sharedDefaultView,view:"tree",search:"",
    searchOptions:{...defaultRule(),field:"all"},filters:{},sort:null,columns:null,
    ...(w.propertySource?{operationsColumns:null}:{}),
    formats:{outline:defaultOutline,slides:defaultSlides,gridColumns:0,taskBoardLayout:"auto",
      cardFaces:defaultCardFacesForTree((w.activeType?.semantics??w.tree?.type)==="quiz",isMetaTree(w.tree)),gridFlipOnClick:false,slideFlipOnClick:false},
  };
  const namedViews=views.filter(view=>view.id!==defaultSavedViewId);
  const close = onClose ?? (() => setOpen(false));
  const cardKey = cardFacesPreferenceKey(w.tree?.id);
  const legacyExpressions = !Object.hasOwn(settings.values,privateRichExpressionsKey(w.tree?.id));
  function captureFormats(shared = false): SavedViewFormats {
    const faces = (settings.values[cardKey] as CardFacesSettings | undefined) ?? defaultCardFacesForTree((w.activeType?.semantics??w.tree?.type)==="quiz",isMetaTree(w.tree));
    return structuredClone({
      outline: w.outlineFormat,
      slides: w.slideFormat,
      gridColumns: w.gridColumns ?? 0,
      taskBoardLayout: w.taskBoardLayout ?? "auto",
      cardFaces: snapshotCardFacesForExpressionLibrary(faces,readRichExpressions(settings.values,w.tree?.id,w.tree?.type,faces),shared,legacyExpressions),
      gridFlipOnClick: settings.values[key + ":gridFlipOnClick"] === true,
      slideFlipOnClick: settings.values[key + ":slideFlipOnClick"] === true,
    });
  }
  function captureSnapshot(id:string, name:string, shared=false):SavedView {
    const formats=captureFormats(shared);
    return structuredClone({
      id,name,view:w.view,search:w.search,searchOptions:w.searchOptions,filters:w.filters,sort:w.sort,
      taskBoardLayout:formats.taskBoardLayout,formats,
      columns:(settings.values[key+":columns"] as TableColumns|undefined)??null,
      ...(w.propertySource?{operationsColumns:(propertyPresentationPreference(settings.values,key+":operationsColumns") as TableColumns|undefined)??null}:{}),
    });
  }
  async function saveDefault(){
    if(!w.tree||!settings.ready||savingDefault)return;
    const snapshot=captureSnapshot(defaultSavedViewId,messages.sharedDefaultView);
    try {validatePreferenceValue(replaceDefaultSavedView(views,snapshot),key+":views");}
    catch {setSaveError(messages.unableToSavePreferences);return;}
    setSaveError("");setSavingDefault(true);
    try{
      // Only a tree owner may change the shared default. The other accounts
      // store their own default in their existing account preference instead.
      if(canShareDefault)await api("/api/tree-default-view",{treeId:w.tree.id,view:captureSnapshot(defaultSavedViewId,messages.sharedDefaultView,true)});
      setViews(old=>replaceDefaultSavedView(old,snapshot));
      w.setNotice?.(messages.defaultViewSaved);
    }catch(error){setSaveError(error instanceof Error?error.message:messages.unableToSavePreferences);}
    finally{setSavingDefault(false);}
  }
  function apply(v: SavedView) {
    // Older layouts may still embed custom expressions. Test the complete
    // prospective merge before changing any part of the current view.
    const currentFaces=normalizeSharedCardExpressions((settings.values[cardKey] as CardFacesSettings|undefined)??defaultCardFaces);
    const incoming=v.formats?.cardFaces;
    // Only records from the pre-library format may be recovered on a local
    // view switch. New snapshots are portable fallbacks, not an authority
    // that can silently restore removed personal/general expressions.
    const normalizedIncoming=incoming&&normalizeSharedCardExpressions(incoming);
    const recoverable=legacyExpressions&&normalizedIncoming
      ? (normalizedIncoming.expressionLibrary??[]).filter(entry=>!(entry as RichExpressionDefinition).scope)
      : [];
    const legacyFallback=recoverable.length
      ? applyCardLayoutWithSharedLibrary(currentFaces,{...normalizedIncoming!,expressionLibrary:recoverable})
      : currentFaces;
    const library=readRichExpressions(settings.values,w.tree?.id,w.tree?.type,legacyFallback);
    const nextFaces=incoming?applyCardExpressionLayout(legacyFallback,incoming,library,legacyExpressions):undefined;
    if((nextFaces&&newDuplicateLocalizedListName(nextFaces.expressionLibrary??[],currentFaces.expressionLibrary??[]))||
      logicExpressionLibraryConflict(v.searchOptions?.logic?.expressions??[],w.searchOptions?.logic?.expressions??[])){
      setApplyError(true);return;
    }
    setApplyError(false);
    if (w.setView(v.view) === false) return;
    w.setSearch(v.search);
    w.setSearchOptions(v.searchOptions);
    w.setFilters(v.filters);
    w.setSort(v.sort);
    if (v.columns !== undefined) settings.set(key + ":columns", v.columns);
    if (v.operationsColumns !== undefined) settings.set(key + ":operationsColumns", v.operationsColumns);
    const format = v.formats;
    if (format) {
      w.setOutlineFormat(format.outline);
      w.setSlideFormat(format.slides);
      w.setGridColumns(format.gridColumns);
      w.setTaskBoardLayout(format.taskBoardLayout);
      settings.set(cardKey,nextFaces);
      settings.set(key + ":gridFlipOnClick", format.gridFlipOnClick);
      settings.set(key + ":slideFlipOnClick", format.slideFlipOnClick);
    } else if (v.taskBoardLayout) {
      // Old snapshots only stored the board layout (and occasionally omitted it).
      w.setTaskBoardLayout(v.taskBoardLayout);
    }
    close();
  }
  return (
    <>
      {!onClose && (
        <button
          type="button"
          className="icon-button"
          {...shortcutControlProps(w.$tr(messages.savedViews), "savedViews", shortcuts)}
          aria-label={w.$tr(messages.savedViews)}
          onClick={() => setOpen(true)}
        >
          <Bookmark size={17} />
          {labeled && <span className="workspace-action-label">{w.$tr(messages.savedViews)}</span>}
        </button>
      )}
      {(open || onClose) && (
        <Dialog
          open
          className="saved-views-dialog list-only-scroll-dialog"
          title={w.$tr(messages.savedViews)}
          headingActions={<ContextHelpButton topic="savedViews" />}
          onCloseRequest={close}
        >
          <LabelTranslations
            rows={[{ id: "name", name, localizedName }]}
            label={messages.viewName}
            limit={100}
            onChange={(apply) => setLocalizedName((local) => apply("name", name, local))}
          />
          <div
            className="dialog-item-list saved-view-list"
            role="region"
            aria-label={w.$tr(messages.savedViews)}
            tabIndex={0}
          >
            <div className="inline" data-saved-view-default="">
              <ActionButton className="button" disabled={!settings.ready||savingDefault}
                onClick={()=>apply(defaultView)} aria-label={w.$tr(messages.sharedDefaultView)}>
                <Star aria-hidden="true" className="saved-view-default-icon" size={16} fill="currentColor"/>
                {w.$tr(messages.sharedDefaultView)}
              </ActionButton>
              <ActionButton className="button" disabled={!w.tree||!settings.ready||savingDefault} onClick={saveDefault}>
                <Star size={16} aria-hidden="true"/>{w.$tr(messages.makeSharedDefaultView)}
              </ActionButton>
            </div>
            {namedViews.map((v) => {
              const viewName = libraryName(v, activeLanguage);
              return <div className="inline" key={v.id}>
                <ActionButton className="button" disabled={!settings.ready||savingDefault} onClick={() => apply(v)}>
                  {viewName}
                </ActionButton>
                <button className="icon-button" disabled={savingDefault} aria-label={w.$tr(messages.deleteSavedView)}
                  onClick={() => setViews(old=>old.filter(x=>x.id!==v.id||x.id===defaultSavedViewId))}>
                  <Trash2 size={16} />
                </button>
              </div>;
            })}
          </div>
          {applyError&&<p className="form-error" role="alert">{w.$tr(messages.duplicateNamedEntry)}</p>}
          <form
            className="saved-view-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim() || !settings.ready || savingDefault) return;
              const snapshot:SavedView={
                ...captureSnapshot(crypto.randomUUID(),name.trim()),
                localizedName:localizedName?.source===name.trim()?localizedName:undefined,
              };
              if(newDuplicateLocalizedListName([...views,snapshot],views)||
                [w.$tr(messages.sharedDefaultView),messages.sharedDefaultView].some(label=>label.trim().toLocaleLowerCase()===snapshot.name.toLocaleLowerCase())) {
                setSaveError(messages.duplicateNamedEntry);return;
              }
              try {validatePreferenceValue([...views,snapshot],key+":views");}
              catch {setSaveError(messages.unableToSavePreferences);return;}
              setSaveError("");
              setViews((old) => [...old,snapshot]);
              setName("");
              setLocalizedName(undefined);
            }}
          >
            <label>
              <span>
                {w.$tr(messages.viewName)}
                <RequiredMark />
              </span>
              <input
                aria-required="true"
                value={name}
                maxLength={100}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {saveError && <p className="form-error" role="alert">{w.$tr(saveError)}</p>}
            <button className="button" type="submit" disabled={!name.trim() || !settings.ready || savingDefault}>
              {w.$tr(messages.saveCurrentView)}
            </button>
          </form>
        </Dialog>
      )}
    </>
  );
}
