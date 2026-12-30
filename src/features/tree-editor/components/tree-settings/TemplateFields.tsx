"use client";
import {defaultNodeLevels,nodeLevelLabel} from "../../../../domain/trees/node-levels";
import {libraryName} from "../../../../domain/library/localized-library-name";
import {readRichExpressions,type RichExpressionDefinition} from "../../../../domain/trees/rich-expressions";
import {cardFacesPreferenceKey,defaultCardFacesForTree,type CardFacesSettings} from "../../../../domain/trees/card-faces";
import {savedExpressionKey} from "../../../../domain/filtering/saved-expressions";
import type {SavedExpression} from "../../../../domain/filtering/advanced-filter";
import {isMetaTree} from "../../../../domain/meta/meta-tree";
import {messages} from "../../../../shared/i18n/translations";
import SettingsCheckRow from "../../../../shared/ui/SettingsCheckRow";
import {useWorkspace} from "../../../../workspace/context";
import {usePreferences} from "../../../preferences/preferences";
import {useSavedState,useSettings} from "../../../preferences/settings-store";
import {libraryArchiveMode} from "../../../library/archive-dialog-mode";
import {compatibleExportRichExpressions,updateExportRichSelection} from "../../../export/rich-expression-selection";
import RichTextValue from "../../../../shared/ui/RichTextValue";

/** Document consumers select saved definitions. The expression editor lives in
 * tree/general settings; per-use level and text overrides are no longer made. */
export default function TemplateFields({overrideKeys}: {overrideKeys?:string[];overrideLabel?:(key:string)=>string}={}) {
  const {$tr,exportOptions:o,setExportOptions:set,keys:standardKeys,tree,modal,busy}=useWorkspace();
  const {activeLanguage}=usePreferences();
  const settings=useSettings();
  const [faces]=useSavedState<CardFacesSettings>(cardFacesPreferenceKey(tree?.id),defaultCardFacesForTree(false,isMetaTree(tree)));
  const [logical]=useSavedState<SavedExpression[]|null>(savedExpressionKey(tree?.id),null);
  const archive=!!libraryArchiveMode(modal);
  const library=readRichExpressions(settings.values,archive?undefined:tree?.id,archive?undefined:tree?.type,faces);
  const compatible=compatibleExportRichExpressions(library,overrideKeys??standardKeys??[],logical??[],archive);
  const selected=o.expressionIds??[];
  const levels=archive?defaultNodeLevels:tree?.nodeLevels??defaultNodeLevels;
  const levelName=(id:string)=> {
    const level=levels.find(l=>l.id===id);
    return level?nodeLevelLabel(level,activeLanguage)||$tr(id==="category"?messages.category:messages.item):id;
  };
  function toggle(def:RichExpressionDefinition,checked:boolean){
    if(busy)return;
    set({...o,expressionIds:updateExportRichSelection(selected,def,compatible,checked)});
  }
  const unavailable=selected.filter(id=>!compatible.some(item=>item.id===id));
  const customLegacy=o.template!==undefined&&(o.template!=="{{name}}"||!!o.templateRichText||!!Object.keys(o.levelTemplates??{}).length);
  return <div className="export-expression-choices" data-export-expression-choices="">
    {(["general","private"] as const).map(scope=>{
      const rows=compatible.filter(def=>def.scope===scope);
      if(!rows.length)return null;
      return <section key={scope} className="export-group" aria-label={$tr(scope==="general"?messages.generalRichExpressions:messages.treeRichExpressions)}>
        <h3>{$tr(scope==="general"?messages.generalRichExpressions:messages.treeRichExpressions)}</h3>
        {rows.map(def=>{
          const checked=selected.includes(def.id);
          return <div key={def.id} data-export-expression-row={def.id}>
            <SettingsCheckRow data-export-expression-id={def.id} checked={checked} disabled={busy} onChange={event=>toggle(def,event.currentTarget.checked)}>
              {libraryName(def,activeLanguage)}
            </SettingsCheckRow>
          </div>;
        })}
      </section>;
    })}
    {!compatible.length&&<p data-export-empty-templates="">{$tr(messages.exportNoCompatibleExpressions)}</p>}
    {!!unavailable.length&&<p className="service-note" data-export-unavailable-expressions="">
      {$tr(messages.exportExpressionUnavailable)} <button type="button" className="button" disabled={busy} onClick={()=>set({...o,expressionIds:selected.filter(id=>!unavailable.includes(id))})}>{$tr(messages.clearSelection)}</button>
    </p>}
    {customLegacy?<details className="export-group" data-export-legacy-template="">
      <summary>{$tr(messages.exportLegacyTemplateFallback)}</summary>
      <div><small>{$tr(messages.propertyAllLevels)}</small><div><RichTextValue text={o.template} doc={o.templateRichText}/></div></div>
      {!archive&&Object.entries(o.levelTemplates??{}).map(([id,value])=><div key={id}><small><bdi>{levelName(id)}</bdi></small><div><RichTextValue text={value.template} doc={value.richText}/></div></div>)}
    </details>:null}
  </div>;
}
