"use client";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import { propertyViewMeta } from "../../../../domain/properties/property-tree";
import PropertyViewToggle from "../../property-management/PropertyViewToggle";
import { isPropertyTree } from "../../../../domain/properties/property-tree";
import { Copy, GripVertical, RotateCcw, AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { canonicalListName } from "../../../../domain/trees/unique-list-name";
import { libraryName } from "../../../../domain/library/localized-library-name";
import { savedExpressionAvailable,savedExpressionKey } from "../../../../domain/filtering/saved-expressions";
import type { SavedExpression } from "../../../../domain/filtering/advanced-filter";
import { messages } from "../../../../shared/i18n/translations";
import { DialogDisclosureToggle, revealDialogSection } from "../../../../shared/ui/Dialog";
import SettingsCheckRow from "../../../../shared/ui/SettingsCheckRow";
import ListOrderButtons from "../../../../shared/ui/ListOrderButtons";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { useDesktopViewport } from "../../../../shared/ui/hooks/useDesktopViewport";
import { useSortableDrag } from "../../../../shared/ui/hooks/useSortableDrag";
import {
  cardFacesPreferenceKey, cardFields, defaultCardFacesForTree, hasPreviousQuizPreset,
  updateCardFacesForView, copyCardSide, linkedCardView,
  moveCardField, otherCardView, setCardViewsLinked,
  cardFacesWithSharedExpressions,normalizeSharedCardExpressions,cardCustomExpressionKey, resetCardPresentation, type CardCustomExpression, studioFace, studioActions, swapStudioAction, gestureForStudioAction, setStudioEnabled, setStudioTitle,
  cardChildrenKey, updateCardZoneFormat, cardFieldZone, groupedCardFields, setCardFieldZone, updateCardFieldFormat,cardFieldZones, type CardFieldZone,
  type CardSide,
  type CardFaces, type CardFacesSettings, type CardField, type CardView,
} from "../../../../domain/trees/card-faces";
import { useWorkspace } from "../../../../workspace/context";
import FieldTextControls,{FieldListControls} from "../FieldTextControls";
import {definitionColumns} from "../../../../domain/properties/tree-properties";
import {isInterfaceIconColumn} from "../../../app-management/interface-condition-keys";
import {shortcutOriginalColumn} from "../../../../domain/trees/node-shortcuts";
export {CardTypographyMenu} from "../FieldTextControls";
import { usePreferences } from "../../../preferences/preferences";
import { useSavedState, useSettings } from "../../../preferences/settings-store";
import { groupedPropertyFields } from "../../property-field-tree";
import {readRichExpressions,richExpressionAllowsUsage,richExpressionCompatible} from "../../../../domain/trees/rich-expressions";
import { PropertyFieldBranch, PropertySettingsGroups } from "../../../../shared/ui/PropertyFieldBranches";

export const cardFaceKeyboardGroups = [
  "card-front", "card-back",
] as const;

type Side = CardSide;
type FieldChoice = { key: string; label: string };
const newField = (key: string): CardField => ({ key, showName: false, expression: "" });
const sideName = (side: Side) => side === "front" ? messages.frontFace : messages.backFace;
export type CardFormatSection = "general" | CardSide;
export type CardFaceFormat = "visibility" | "order" | "format";
export default function CardFacesEditor({ mode = "grid", section = "all", faceMode }: { mode?: CardView; section?: CardFormatSection | "all"; faceMode?:CardFaceFormat } = {}) {
  const { tree, $tr, cardColumnKeys: keys, label, builtInCardFields,
    activeType, gridFlipOnClick, slideFlipOnClick, ownGridFlipOnClick, ownSlideFlipOnClick,
    setGridFlipOnClick, setSlideFlipOnClick } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const [settings, setSettings] = useSavedState<CardFacesSettings>(
    cardFacesPreferenceKey(tree?.id), defaultCardFacesForTree(false,isMetaTree(tree)),
  );
  const quiz = activeType?.semantics === "quiz" || tree?.type === "quiz";
  // Show this view's saved choice even while its live behavior follows the source.
  const flip = mode === "grid" ? ownGridFlipOnClick ?? gridFlipOnClick
    : ownSlideFlipOnClick ?? slideFlipOnClick;
  const setFlip = mode === "grid" ? setGridFlipOnClick : setSlideFlipOnClick;
  const persisted=useSettings();
  const [logicalExpressions]=useSavedState<SavedExpression[]|null>(savedExpressionKey(tree?.id),null);
  const merged=readRichExpressions(persisted.values,tree?.id,tree?.type,settings);
  const allowed=[...new Set([...cardFields(tree?.propertyDefinitions??[],activeLanguage).map(f=>f.key),...(builtInCardFields??[]).map(f=>f.key),...(keys??[])])];
  const logicalNames=(logicalExpressions??[]).filter(item=>savedExpressionAvailable(logicalExpressions??[],item.name,allowed)).map(item=>item.name);
  const candidates=merged.filter(item=>richExpressionAllowsUsage(item,"card")&&richExpressionCompatible(item,merged,allowed,logicalNames));
  const savedFaces = {...cardFacesWithSharedExpressions(settings, mode),expressionLibrary:candidates};
  const previousQuizPreset = quiz && hasPreviousQuizPreset(savedFaces);
  const faces = previousQuizPreset ? {...defaultCardFacesForTree(true),expressionLibrary:savedFaces.expressionLibrary} : savedFaces;
  const source = linkedCardView(settings);
  const readOnly = !!source && source !== mode;
  const other = otherCardView(mode);
  const targetView = $tr(other === "slides" ? messages.slides : messages.grid);
  const [status, setStatus] = useState("");
  const appManaged = (tree?.id?.startsWith("system-") || isPropertyTree(tree)) ?? false;
  const labels = new Map(
    [...cardFields(tree?.propertyDefinitions ?? [], activeLanguage), ...(builtInCardFields ?? [])]
      .map(({ key, name }) => [key, key.startsWith("p:") ? name : $tr(name)]),
  );
  for (const key of keys ?? []) if (!labels.has(key)) labels.set(key, label(key));
  labels.set(cardChildrenKey,$tr(messages.cardShowChildren));
  const fields = [...labels].map(([key, label]) => ({ key, label }));
  const update = (recipe: (old: CardFaces) => CardFaces) =>
    setSettings((old) => updateCardFacesForView(normalizeSharedCardExpressions(old), mode, (current) =>
      quiz ? {
        ...recipe(hasPreviousQuizPreset(current) ? defaultCardFacesForTree(true) : current),
        quizLayout: "classic",
      } : recipe(current),
    ));
  return (
    <div className="card-faces-editor" data-card-faces-view={mode} data-card-format-section={section} data-card-settings-read-only={readOnly || undefined}>
      <span className="card-face-copy-status" role="status">{status}</span>
      {(section==="all"||section==="general") && <SettingsCheckRow checked={readOnly} disabled={source === mode}
          onChange={(event) => {
            const checked = event.target.checked;
            setSettings((old) => setCardViewsLinked(normalizeSharedCardExpressions(old), mode, checked));
          }}
          data-link-card-views="">{$tr(messages.cardLinkViewSettings, targetView)}</SettingsCheckRow>}
      {section==="all"&& <div className="card-setting-sections">
        {(["front", "back"] as const).map((side) => (
          <CardSettingSection key={side} name={side} label={$tr(sideName(side))}>
            <CardSideSettings side={side} fields={fields} faces={faces} appManaged={appManaged}
              update={update} readOnly={readOnly}
              copySide={() => {
                update((old) => copyCardSide(old, side === "front" ? "back" : "front"));
                setStatus($tr(messages.cardSideSettingsCopied));
              }} />
          </CardSettingSection>
        ))}
      </div>}
      {(section==="front"||section==="back") && <CardSideSettings side={section} mode={faceMode} fields={fields} faces={faces} appManaged={appManaged} update={update} readOnly={readOnly}
        copySide={()=>{update(old=>copyCardSide(old,section==="front"?"back":"front"));setStatus($tr(messages.cardSideSettingsCopied));}} />}
      {(section==="all"||section==="general") && <div className="card-settings-actions" data-card-settings-actions="">
        <SettingsCheckRow checked={flip === true} disabled={readOnly} data-card-flip-setting=""
            onChange={(event) => { if (!readOnly) setFlip?.(event.target.checked); }}>{$tr(messages.gridFlipCardOnClick)}</SettingsCheckRow>
        <button type="button" className="button card-reset-trigger" data-reset-card-defaults="" disabled={readOnly}
          onClick={() => {
            if (readOnly) return;
            update(current=>resetCardPresentation(current,quiz,isMetaTree(tree)));
            setFlip?.(false);
            setStatus($tr(messages.cardDefaultsRestored));
          }}>
          <span>{$tr(messages.cardRestoreDefaults)}</span><RotateCcw size={15} aria-hidden="true" />
        </button>
      </div>}
    </div>
  );
}

function CardSettingSection({ name, label, children }: {
  name: string; label: string; children: React.ReactNode;
}) {
  const panel = useId();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    const body = anchor.current?.closest<HTMLElement>(".dialog-body");
    if (open && body && anchor.current?.isConnected) revealDialogSection(body, anchor.current);
  }, [open]);
  return (
    <section className="card-setting-section">
      <DialogDisclosureToggle expanded={open} controls={panel} data-card-section={name}
        onClick={(event) => { anchor.current = event.currentTarget; setOpen((value) => !value); }}>
        {label}
      </DialogDisclosureToggle>
      <div id={panel} data-card-section-panel={name} hidden={!open}>{!name.startsWith("expression-")||open?children:null}</div>
    </section>
  );
}

type FaceUpdate = (recipe: (old: CardFaces) => CardFaces) => void;

function CardSideSettings({
  side, fields:baseFields, faces, appManaged, update, copySide, readOnly, mode,
}: {
  side: Side; fields: FieldChoice[]; faces: CardFaces; appManaged: boolean; mode?:CardFaceFormat;
  update: FaceUpdate;
  copySide: () => void; readOnly: boolean;
}) {
  const { $tr, tree, definitions } = useWorkspace();
  const fieldTypes=new Map(definitionColumns(definitions??[]).map(({key,definition})=>[key,definition.type]));
  const { activeLanguage } = usePreferences();
  const [order, setOrder] = useState(false);
  const ordering=mode==="order"||(!mode&&order);
  const expressionFields=(faces.expressionLibrary??[]).map(item=>({key:cardCustomExpressionKey(item.id),label:expressionLabel(item,faces.expressionLibrary??[],activeLanguage)}));
  const fields=[...baseFields,...expressionFields];
  const heading = useId();
  const panel = useRef<HTMLFieldSetElement>(null);
  const titleKey = side === "front" ? "showFrontTitle" : "showBackTitle";
  const studio = studioFace(faces.studio?.[side]);
  const desktop = useDesktopViewport();
  const selectedFields = faces[side].filter(({ key, hidden }) => !hidden && fields.some((field) => field.key === key));
  const groupedOrder=groupedCardFields(selectedFields);
  const displayed=groupedOrder.flatMap(group=>group.fields);
  const zoneName=(zone:CardFieldZone)=>$tr({top:messages.cardFieldZoneTop,middle:messages.cardFieldZoneMiddle,bottom:messages.cardFieldZoneBottom}[zone]);
  const drag = useSortableDrag({
    axis: "y",
    slots: () => [...(panel.current?.querySelectorAll<HTMLElement>("[data-card-order-key]") ?? [])]
      .map((element) => ({ key: element.dataset.cardOrderKey!, element })),
    scrollContainer: () => panel.current?.closest(".dialog-body") ?? null,
    move: (from, to) => update((old) => ({ ...old, [side]: moveCardField(old[side], from, to) })),
  });
  const visibility = (members: string[], show: boolean) => update((old) => {
    const current = old[side];
    const updated = current.map((field) =>
      members.includes(field.key) ? { ...field, hidden: !show } : field,
    );
    return { ...old, [side]: show
      ? [...updated, ...members.filter((key) => !current.some((field) => field.key === key)).map(newField)]
      : updated };
  });
  function row(field: FieldChoice, index?: number, name = field.label) {
    const { key, label } = field;
    const stored=faces[side].find(item=>item.key===key);
    const active=stored&&!stored.hidden?stored:undefined;
    const { edge, held } = drag.item(key);
    const nameLabel = $tr(messages.showPropertyName) + ": " + label;
    const controls=<div key={key} className={"column-order-row card-field-row"+(index===undefined?" card-field-visibility-row":"")}
        data-card-order-key={index === undefined ? undefined : key}
        data-column-category-key={index===undefined?key:undefined}
        data-column-settings-target={edge} data-column-settings-held={held || undefined}>
        {index !== undefined && (
          <span className="column-grip column-settings-drag" aria-hidden="true"
            title={$tr(messages.dragColumnHeader, label)}
            {...(!readOnly && displayed.length > 1 ? drag.grip(key) : {})}><GripVertical size={16} /></span>
        )}
        {index!==undefined && mode==="order" ? <bdi className="column-visibility-option">{name}</bdi> : <label className="column-visibility-option">
          <input type="checkbox" checked={!!active} onChange={(event) => visibility([key], event.target.checked)} />
          <bdi>{name}</bdi>
        </label>}
        {index === undefined && <div className="card-field-tools">
          {key!=="image"&&<PropertyViewToggle id={propertyViewMeta.gridFrontName} label={nameLabel} active={!!active?.showName} disabled={!active||readOnly||studio.enabled}
            onToggle={()=>update(old=>({...old,[side]:old[side].map(item=>item.key===key?{...item,showName:!item.showName}:item)}))} />}
          <FieldTextControls name={label} value={stored?.format} showLayoutControls={false} listDisabled={key==="image"||key===cardChildrenKey||key===shortcutOriginalColumn||fieldTypes.get(key)==="file"||isInterfaceIconColumn(tree?.id,key)} lineSpacingDisabled={key==="image"||key===cardChildrenKey||key===shortcutOriginalColumn||fieldTypes.get(key)==="file"||isInterfaceIconColumn(tree?.id,key)} disabled={!active||readOnly||studio.enabled}
            change={format=>update(old=>({...old,[side]:updateCardFieldFormat(old[side],key,format)}))}/>
        </div>}
        {index!==undefined&&<FieldMenu className="card-field-zone-menu card-icon-field-menu" aria-label={$tr(messages.cardFieldPosition)+": "+label}
          title={zoneName(cardFieldZone(active!))} value={cardFieldZone(active!)} disabled={readOnly||studio.enabled}
          onValueChange={zone=>update(old=>({...old,[side]:setCardFieldZone(old[side],key,zone as CardFieldZone)}))}>
          {cardFieldZones.map(zone=>{
            // Lucide names describe the alignment line's direction. A horizontal
            // line at the top/middle/bottom is the true vertical placement icon.
            const Icon={top:AlignStartHorizontal,middle:AlignCenterHorizontal,bottom:AlignEndHorizontal}[zone];
            return <option key={zone} value={zone}><span className="card-style-menu-caption">
              <Icon data-card-vertical-icon={zone} size={16} aria-hidden="true"/><span className="card-style-menu-name">{zoneName(zone)}</span>
            </span></option>;
          })}
        </FieldMenu>}
        {index !== undefined && (
          <ListOrderButtons index={index} count={displayed.length} label={label}
            earlier={$tr(messages.moveColumnEarlier)} later={$tr(messages.moveColumnLater)}
            onMove={(delta) => update((old) => ({
              ...old, [side]: moveCardField(old[side], key, displayed[index + delta]?.key ?? ""),
            }))} />
        )}
      </div>;
    return controls;
  }
  function categoryRow(groupName: string, members: readonly FieldChoice[]) {
    const count = members.filter(({ key }) => displayed.some((field) => field.key === key)).length;
    const all = members.length > 0 && count === members.length;
    const mixed = count > 0 && !all;
    return (
      <div className="column-category-header"><h3>
        <label className="column-visibility-option column-category-visibility">
          <input type="checkbox" checked={all} disabled={!members.length}
            ref={(input) => { if (input) input.indeterminate = mixed; }}
            aria-checked={mixed ? "mixed" : all}
            aria-label={$tr(all ? messages.columnGroupBulkHide : messages.columnGroupBulkShow, groupName)}
            onChange={() => visibility(members.map(({ key }) => key), !all)} />
          <bdi>{groupName}</bdi>
        </label>
      </h3></div>
    );
  }
  return (
    <fieldset className="card-side-settings table-settings-panel" disabled={readOnly} ref={panel} aria-label={mode?$tr(sideName(side)):undefined} aria-labelledby={mode?undefined:heading}
      data-focus-group={cardFaceKeyboardGroups[side === "front" ? 0 : 1]}>
      {!mode&&<legend id={heading}>{$tr(sideName(side))}</legend>}
      {(!mode||mode==="format")&&<>
      <div className="card-face-title-choice">
      <SettingsCheckRow checked={studio.enabled} disabled={readOnly || !!faces.studio?.[side === "front" ? "back" : "front"]?.enabled} data-card-studio={side}
          onChange={event => {
            const enabled = event.target.checked;
            update(old => setStudioEnabled(old, side, enabled));
          }}>{$tr(messages.cardStudio)}</SettingsCheckRow>
      <SettingsCheckRow checked={studio.showTitle === true} disabled={readOnly || !studio.enabled}
        data-card-studio-title={side} onChange={event => {
          const checked = event.target.checked;
          update(old => setStudioTitle(old, side, checked));
        }}>{$tr(messages.cardStudioShowTitle)}</SettingsCheckRow>
      </div>
      {<div className="card-studio-gestures">
        {studioActions.map(action => {
          const gesture=gestureForStudioAction(studio,action);
          const label=$tr({flip:messages.cardStudioFlip,open:desktop?messages.cardStudioEnter:messages.cardStudioOpen}[action]);
          return <div key={action} className="card-studio-gesture-row">
            <span>{label}</span>
            <button type="button" className="button" disabled={readOnly||!studio.enabled}
              aria-label={label+": "+$tr(gesture==="tap"?messages.cardStudioTap:messages.cardStudioDouble)}
              data-studio-action={action} onClick={()=>update(old=>({...old,studio:{...old.studio,[side]:swapStudioAction(studioFace(old.studio?.[side]),gesture==="tap"?"double":"tap",action)}}))}>
              {$tr(gesture==="tap"?messages.cardStudioTap:messages.cardStudioDouble)}
            </button>
          </div>;
        })}
      </div>}
      <fieldset className="card-studio-normal-fields" disabled={studio.enabled} data-studio-disabled={studio.enabled || undefined}>
      <div className="card-face-title-choice">
        <SettingsCheckRow data-card-title-setting={side} checked={faces[titleKey] !== false}
            onChange={(event) => {
              const checked = event.target.checked;
              update((old) => ({ ...old, [titleKey]: checked }));
            }}>{$tr(messages.cardShowTitle)}</SettingsCheckRow>
      </div></fieldset>
      <button type="button" className="button card-side-copy" onClick={copySide}><span>{$tr(messages.cardCopySideFrom, $tr(sideName(side === "front" ? "back" : "front")))}</span><Copy size={15} aria-hidden="true" /></button>
      </>}
      {mode!=="format"&&<fieldset className="card-studio-normal-fields" disabled={studio.enabled} data-studio-disabled={studio.enabled || undefined}>
      {!mode&&<div className="column-settings-modes">
        <button type="button" className="button" aria-pressed={!order} onClick={() => setOrder(false)}>
          {$tr(messages.tableColumnsCategories)}
        </button>
        <button type="button" className="button" aria-pressed={order} onClick={() => setOrder(true)}>
          {$tr(messages.tableColumnsDisplayOrder)}
        </button>
      </div>}
      {ordering ? (
        <section className="column-order-region">
          {groupedOrder.map(({zone,fields:items})=><section key={zone} data-card-order-zone={zone} className="card-order-zone">
            <header className="card-order-zone-header"><h3>{zoneName(zone)}</h3>
              <div className="card-order-format-tools" data-card-zone-tools={zone}>
                <FieldListControls name={zoneName(zone)} value={faces.zoneFormats?.[side]?.[zone]} disabled={readOnly||studio.enabled}
                  iconOnly change={format=>update(old=>updateCardZoneFormat(old,side,zone,format))}/>
              </div>
            </header>
            {items.length?items.map(({key})=>row({key,label:fields.find(field=>field.key===key)!.label},displayed.findIndex(field=>field.key===key)))
              :<p className="column-category-empty">{$tr(messages.cardNoSelectedFields)}</p>}
          </section>)}
        </section>
      ) : <>
        {baseFields.filter(field=>field.key===cardChildrenKey).map(field=>
          <PropertyFieldBranch key={field.key} depth={0} kind="item" name={field.label}
            label={field.label} row={row(field)} />)}
        <PropertySettingsGroups groups={[...groupedPropertyFields(baseFields.filter(field=>field.key!==cardChildrenKey),tree?.propertyDefinitions??definitions??[],$tr,appManaged,activeLanguage),{id:"expressions",label:$tr(messages.savedContentTemplates),fields:expressionFields.map(field=>({key:field.key,label:field.label,name:field.label,field,children:[]}))}]}
          groupAttribute="data-card-field-group" render={(field,name)=>row(field,undefined,name)} renderCategory={categoryRow}
          disclosureLabel={name=>$tr(messages.expandOrCollapse)+name} emptyLabel={$tr(messages.tableColumnsEmptyCategory)}/>
      </>}
      </fieldset>}
    </fieldset>
  );
}

function expressionLabel(item:CardCustomExpression,library:CardCustomExpression[],language:string){const name=libraryName(item,language);const same=library.filter(e=>canonicalListName(libraryName(e,language))===canonicalListName(name));return same.length>1?name+" ("+(same.findIndex(e=>e.id===item.id)+1)+")":name;}
