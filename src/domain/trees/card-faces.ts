import type {RichText} from "./rich-text";
import { newDuplicateLocalizedListName } from "./unique-list-name";
import { propertyApplies } from "../properties/property-applicability";
import { type LocalizedLibraryName } from "../library/localized-library-name";
import { catalog, messages } from "../../shared/i18n/translations";
import type { Node } from "./model";
import type { PropertyDefinition, PropertyType } from "../properties/tree-properties";
import { definitionColumns } from "../properties/tree-properties";
import { translatedTreeText } from "./translated-tree-text";
import { findNodeProperty, localizedPropertyValue } from "../properties/localized-tree-properties";
import { nodeCountColumnLabels } from "./node-count-columns";
import { nodeAuditLabels } from "./node-audit-columns";
import {
  allowedParentRelationsColumn,
  childRelationsColumn,
  parentRelationColumn,
} from "./node-relations";
import { shortcutOriginalColumn } from "./node-shortcuts";

const relationFieldLabels = {
  [parentRelationColumn]: messages.relationToParent,
  [allowedParentRelationsColumn]: messages.allowedParentRelations,
  [childRelationsColumn]: messages.allowedChildRelations,
};
const shortcutFieldLabels = { [shortcutOriginalColumn]: messages.nodeShortcutTarget };
const cardMetadataLabels = { ...nodeAuditLabels, ...relationFieldLabels, ...shortcutFieldLabels, ...nodeCountColumnLabels, depth: messages.depth };
export const isCardMetadataField = (key: string) => Object.hasOwn(cardMetadataLabels, key);
export function cardMetadataFields(available: {
  audit: boolean;
  relations: boolean;
  shortcuts: boolean;
}) {
  return Object.entries({
    ...(available.audit && nodeAuditLabels),
    ...(available.relations && relationFieldLabels),
    ...(available.shortcuts && shortcutFieldLabels),
    ...nodeCountColumnLabels, depth: messages.depth,
  }).map(([key, name]) => ({ key, name }));
}
export const cardChildrenKey="nodeChildren";
export const cardFieldZones=["top","middle","bottom"] as const;
export type CardFieldZone=typeof cardFieldZones[number];
export type CardFieldTextFormat={
  color?:string; fontSize?:number; align?:"start"|"center"|"end";
  bold?:boolean; italic?:boolean; underline?:boolean; strike?:boolean;
  listStyle?:"bullet"|"number"; lineSpacing?:number;
};
export type CardField = { key: string; showName: boolean; expression: string; hidden?: boolean;
  zone?:CardFieldZone; format?:CardFieldTextFormat;
  /** Custom expression fields only: undefined inherits the shared default, null means every level. */
  expressionLevelIds?:string[]|null };
export const cardFieldZone=(field:CardField):CardFieldZone=>cardFieldZones.includes(field.zone as CardFieldZone)?field.zone!:"top";
export function cleanCardFieldFormat(value:CardFieldTextFormat|undefined):CardFieldTextFormat|undefined{
  if(!value||typeof value!=="object")return;
  const clean:CardFieldTextFormat={};
  if(typeof value.color==="string"&&/^#[0-9a-f]{6}$/i.test(value.color))clean.color=value.color;
  if(typeof value.fontSize==="number"&&Number.isFinite(value.fontSize)&&value.fontSize>=8&&value.fontSize<=48)clean.fontSize=value.fontSize;
  if(value.align==="start"||value.align==="center"||value.align==="end")clean.align=value.align;
  if(value.listStyle==="bullet"||value.listStyle==="number")clean.listStyle=value.listStyle;
  if(typeof value.lineSpacing==="number"&&[1,1.15,1.5,2].includes(value.lineSpacing))clean.lineSpacing=value.lineSpacing;
  for(const key of ["bold","italic","underline","strike"] as const)if(typeof value[key]==="boolean")clean[key]=value[key];
  return Object.keys(clean).length?clean:undefined;
}
export function fieldTextStyle(format:CardFieldTextFormat|undefined){
  const f=cleanCardFieldFormat(format);
  if(!f)return undefined;
  const decoration=[f.underline?"underline":"",f.strike?"line-through":""].filter(Boolean).join(" ");
  return {color:f.color,fontSize:f.fontSize===undefined?undefined:f.fontSize+"px",textAlign:f.align,
    fontWeight:f.bold===undefined?undefined:f.bold?700:400,
    fontStyle:f.italic===undefined?undefined:f.italic?"italic" as const:"normal" as const,
    textDecorationLine:f.underline===undefined&&f.strike===undefined?undefined:decoration||"none"};
}
/** Keep real value boundaries; a literal middle dot is not a delimiter. */
export function fieldTextListItems(text:string,values?:readonly string[]):string[]{
  return (values??[text]).flatMap(value=>value.split(/\r?\n/)).filter(line=>line.trim()!=="");
}
export function cardFieldTextStyle(field:CardField){return fieldTextStyle(field.format);}
export function updateCardFieldFormat(fields:CardField[],key:string,format:CardFieldTextFormat|undefined){
  return fields.map(field=>{if(field.key!==key)return field;const {format:_old,...rest}=field;const clean=cleanCardFieldFormat(format);return clean?{...rest,format:clean}:rest;});
}
/** Move to an empty or populated region without changing hidden fields or their style. */
export function setCardFieldZone(fields:CardField[],key:string,zone:CardFieldZone):CardField[]{
  if(!cardFieldZones.includes(zone))return fields;
  const source=fields.find(field=>field.key===key);
  if(!source||cardFieldZone(source)===zone)return fields;
  const next=fields.filter(field=>field.key!==key);
  const end=next.findLastIndex(field=>cardFieldZone(field)===zone);
  const {zone:_old,...rest}=source;
  next.splice(end<0?next.length:end+1,0,zone==="top"?rest:{...rest,zone});
  return orderedCardFields(next);
}
export function groupedCardFields(fields:readonly CardField[]){
  return cardFieldZones.map(zone=>({zone,fields:fields.filter(field=>cardFieldZone(field)===zone)}));
}
function orderedCardFields(fields:CardField[]){
  return fields.some(field=>cardFieldZone(field)!=="top")?groupedCardFields(fields).flatMap(group=>group.fields):fields;
}
export type CardSide = "front" | "back";
export type CardZoneFormat=Pick<CardFieldTextFormat,"listStyle"|"lineSpacing">;
export type CardZoneFormats=Partial<Record<CardSide,Partial<Record<CardFieldZone,CardZoneFormat>>>>;
export function cleanCardZoneFormat(value:CardZoneFormat|undefined):CardZoneFormat|undefined{
  const format=cleanCardFieldFormat(value);
  if(!format)return;
  const clean:CardZoneFormat={};
  if(format.listStyle)clean.listStyle=format.listStyle;
  if(format.lineSpacing!==undefined)clean.lineSpacing=format.lineSpacing;
  return Object.keys(clean).length?clean:undefined;
}
export function normalizeCardZoneFormats(value:CardZoneFormats|undefined):CardZoneFormats|undefined{
  const result:CardZoneFormats={};
  for(const side of ["front","back"] as const)for(const zone of cardFieldZones){
    const format=cleanCardZoneFormat(value?.[side]?.[zone]);
    if(format)(result[side]??={})[zone]=format;
  }
  return Object.keys(result).length?result:undefined;
}
export function updateCardZoneFormat(faces:CardFaces,side:CardSide,zone:CardFieldZone,value:CardZoneFormat|undefined):CardFaces{
  const {zoneFormats,...rest}=faces;
  const next=normalizeCardZoneFormats({...zoneFormats,[side]:{...zoneFormats?.[side],[zone]:value}});
  return next?{...rest,zoneFormats:next}:rest;
}
export const studioGestures = ["tap", "double"] as const;
export type StudioGesture = typeof studioGestures[number];
export const studioActions = ["flip", "open"] as const;
export type StudioAction = typeof studioActions[number];
export type StudioFace = { enabled: boolean; showTitle?: boolean; actions: Record<StudioGesture, StudioAction> };
export const defaultStudioFace: StudioFace = {
  enabled: false, showTitle: false, actions: { tap: "flip", double: "open" },
};
export function studioFace(value?: StudioFace): StudioFace {
  // Preserve a previously assigned usable tap or double-tap. The retired
  // download/hold action cannot survive into the new two-gesture settings.
  const stored = value?.actions;
  const tap = stored?.tap === "open" || stored?.tap === "flip"
    ? stored.tap
    : stored?.double === "flip" ? "open" : "flip";
  return { enabled: value?.enabled === true, showTitle: value?.showTitle === true, actions: { tap, double: tap === "flip" ? "open" : "flip" } };
}
export function swapStudioAction(value: StudioFace, gesture: StudioGesture, action: StudioAction): StudioFace {
  const current = studioFace(value);
  const other = studioGestures.find(key => current.actions[key] === action)!;
  return { ...current, actions: { ...current.actions, [other]: current.actions[gesture], [gesture]: action } };
}

/** In the settings, label each operation once and choose its current gesture. */
export function gestureForStudioAction(value: StudioFace, action: StudioAction): StudioGesture {
  const current = studioFace(value);
  return studioGestures.find(gesture => current.actions[gesture] === action)!;
}

export const maxCardTemplateLength = 4000;

export function cardTemplateParts(template: string) {
  const parts: ({ text: string } | { field: string })[] = [];
  let previous = 0;
  for (const match of template.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)) {
    const index = match.index ?? 0;
    if (previous < index) parts.push({ text: template.slice(previous, index) });
    parts.push({ field: match[1].trim() });
    previous = index + match[0].length;
  }
  if (previous < template.length) parts.push({ text: template.slice(previous) });
  return parts;
}

export type RichExpressionUsage="card"|"export"|"both";
export type CardCustomExpression={usage?:RichExpressionUsage;id:string;name:string;localizedName?:LocalizedLibraryName;expression:string;richText?:RichText;levelIds?:string[];legacyRestore?:CardField[]};
/** The expression ID is independent from its editable name. Existing legacy
 * collisions may be retained or repaired; new collisions are never created. */
export function cardExpressionNameConflict(items:readonly CardCustomExpression[],draft:{id?:string;name:string;localizedName?:LocalizedLibraryName}):boolean {
  if(!draft.name.trim())return false;
  let id=draft.id??"new-expression";
  if(!draft.id)while(items.some(item=>item.id===id))id+="-";
  const name=draft.name===items.find(item=>item.id===id)?.name?draft.name:draft.name.trim();
  const candidate={id,name,localizedName:draft.localizedName?.source===name?draft.localizedName:undefined};
  const next=draft.id?items.map(item=>item.id===draft.id?candidate:item):[...items,candidate];
  return !!newDuplicateLocalizedListName(next,items);
}
export const cardCustomExpressionKey=(id:string)=>"card-expr:"+id;
/** Layout scope is independent of the shared expression definition. Older
 * layouts continue to inherit the definition's scope until explicitly edited. */
export function cardExpressionLevelIds(field:CardField,expression:CardCustomExpression):string[]|undefined {
  return field.expressionLevelIds===null?undefined:field.expressionLevelIds??expression.levelIds;
}
export function cardExpressionAppliesToLevel(field:CardField,expression:CardCustomExpression,levelId:string):boolean{
  const levels=cardExpressionLevelIds(field,expression);
  return levels===undefined||levels.includes(levelId);
}
export function updateCardExpressionLevelIds(fields:CardField[],key:string,levels:string[]|null|undefined):CardField[]{
  if(!key.startsWith("card-expr:"))return fields;
  return fields.map(field=>{
    if(field.key!==key)return field;
    const {expressionLevelIds:_old,...rest}=field;
    return levels===undefined?rest:{...rest,expressionLevelIds:levels===null?null:[...new Set(levels)]};
  });
}

export const maxCardCustomExpressions=96;
export type CardFaces = {
  customExpressions?:Partial<Record<CardSide,CardCustomExpression[]>>;
  expressionLibrary?:CardCustomExpression[];
  expressionRestore?:Partial<Record<CardSide,Record<string,CardField[]>>>;
  zoneFormats?:CardZoneFormats;
  front: CardField[];
  back: CardField[];
  showFrontTitle?: boolean;
  showBackTitle?: boolean;
  /** Legacy input only; projected into a regular field on read. */
  showFrontChildren?: boolean;
  showBackChildren?: boolean;
  templates?: Partial<Record<CardSide, string>>;
  templateEnabled?: Partial<Record<CardSide, boolean>>;
  studio?: Partial<Record<CardSide, StudioFace>>;
  quizLayout?: "classic";
};
export function cardTemplateEnabled(faces: CardFaces, side:CardSide):boolean { return faces.templateEnabled?.[side] ?? !!faces.templates?.[side]?.trim(); }
/** Convert an old exclusive face template into one ordinary named field.
 * Its visibility reproduces the old card, while every former field remains
 * available and its previous layout is retained for safe restoration. */
export function migrateCardExpressions(faces:CardFaces):CardFaces{
  if(!faces.templates&&!faces.templateEnabled)return faces;
  let next={...faces};const custom={...faces.customExpressions};
  for(const side of ["front","back"] as const){
    const text=faces.templates?.[side]??"",active=cardTemplateEnabled(faces,side);
    if(!text.trim()&&!active)continue;
    const id="legacy-"+side, key=cardCustomExpressionKey(id);
    if(custom[side]?.some(item=>item.id===id))continue;
    const fields=faces[side];const autoImage=active&&faces.templateEnabled?.[side]!==true&&!cardTemplateParts(text).some(part=>"field" in part&&part.field==="image")&&fields.some(field=>field.key==="image"&&!field.hidden);
    const entry:CardCustomExpression={id,name:catalog.legacyCardExpressionName.en,localizedName:{source:catalog.legacyCardExpressionName.en,variants:{ar:catalog.legacyCardExpressionName.ar,de:catalog.legacyCardExpressionName.de}},expression:text,...(active?{legacyRestore:fields.map(f=>({...f}))}:{})};
    custom[side]=[...(custom[side]??[]),entry];
    const preserved=fields.map(f=>active?{...f,hidden:!(autoImage&&f.key==="image")}:f);
    const image=autoImage?preserved.find(f=>f.key==="image"):undefined;
    next[side]=[...(image?[image,...preserved.filter(f=>f.key!=="image")]:preserved),{key,showName:false,expression:"",hidden:!active}];
  }
  delete next.templates;delete next.templateEnabled;
  return {...next,customExpressions:custom};
}
export function removeCardCustomExpression(faces:CardFaces,side:CardSide,id:string):CardFaces{
  const key=cardCustomExpressionKey(id), item=faces.customExpressions?.[side]?.find(e=>e.id===id);
  let fields=faces[side].filter(f=>f.key!==key);
  if(item?.legacyRestore&&!fields.some(f=>!f.hidden)){
    const restore=new Map(item.legacyRestore.map(f=>[f.key,f]));
    fields=fields.map(f=>restore.has(f.key)?{...f,hidden:restore.get(f.key)!.hidden}:f);
  }
  return {...faces,[side]:fields,customExpressions:{...faces.customExpressions,[side]:(faces.customExpressions?.[side]??[]).filter(e=>e.id!==id)}};
}
export function resetCardPresentation(faces:CardFaces,quiz:boolean,meta=false):CardFaces{
  return {...structuredClone(defaultCardFacesForTree(quiz,meta)),...(faces.customExpressions?{customExpressions:faces.customExpressions}:{})};
}
export const defaultCardFaces: CardFaces = {
  showFrontTitle: true,
  showBackTitle: true,
  front: [{ key: "image", showName: false, expression: "" }],
  back: [{ key: "description", showName: false, expression: "" }],
};
const quizCardFaces: CardFaces = {
  ...defaultCardFaces,
  back: [],
  quizLayout: "classic",
};

export const libraryCardFaces: CardFaces = {
  ...defaultCardFaces,
  front: ["metaType","metaNodeCount","metaVisibility","metaUpdated"].map(key=>({key,showName:true,expression:""})),
};
export function defaultCardFacesForTree(quiz: boolean, meta=false): CardFaces {
  return meta ? libraryCardFaces : quiz ? quizCardFaces : defaultCardFaces;
}

function isDefaultSideOf(faces: CardFaces, side: CardSide, defaults: CardFaces): boolean {
  const titleKey = side === "front" ? "showFrontTitle" : "showBackTitle";
  const fields=faces[side].filter(field=>field.key!==cardChildrenKey);
  return (faces[titleKey] !== false) === (defaults[titleKey] !== false) &&
    !Object.keys(faces.zoneFormats?.[side]??{}).length && !faces.studio?.[side]?.enabled && !faces.templates?.[side]?.trim() && fields.length === defaults[side].length &&
    fields.every((field, index) =>
      field.key === defaults[side][index].key && !field.hidden && !field.showName && !field.expression && !field.format && cardFieldZone(field)==="top",
    );
}

export function hasDefaultCardSide(faces: CardFaces, side: CardSide): boolean {
  return isDefaultSideOf(faces, side, defaultCardFaces);
}

/** Exactly the auto-generated quiz layout saved by the two preceding releases. */
export function hasPreviousQuizPreset(faces: CardFaces): boolean {
  if (faces.quizLayout === "classic" || faces.showFrontChildren || faces.showBackChildren ||
    [...faces.front,...faces.back].some(field=>field.key===cardChildrenKey&&!field.hidden)) return false;
  const previous = { ...quizCardFaces, showFrontTitle: false, showBackTitle: false };
  return isDefaultSideOf(faces, "front", previous) && isDefaultSideOf(faces, "back", previous);
}

export type CardView = "grid" | "slides";
/** The existing top-level preference stays readable by older versions as the grid layout. */
export type CardFacesSettings = CardFaces & { slides?: CardFaces; linkedTo?: CardView };
export function cardFacesForView(settings: CardFacesSettings, mode: CardView): CardFaces {
  return ownCardFaces(settings, linkedCardView(settings) ?? mode);
}

function migrateChildField(faces:CardFaces):CardFaces{
  const {showFrontChildren,showBackChildren,...next}=faces;
  for(const [side,visible] of [["front",showFrontChildren],["back",showBackChildren]] as const){
    if(visible===true&&!next[side].some(field=>field.key===cardChildrenKey))
      next[side]=[...next[side],{key:cardChildrenKey,showName:false,expression:""}];
    next[side]=orderedCardFields(next[side]);
  }
  return next;
}
function ownCardFaces(settings: CardFacesSettings, mode: CardView): CardFaces {
  const view = (mode === "slides" ? settings?.slides : undefined) ?? settings;
  const templates: CardFaces["templates"] = {};
  for (const side of ["front", "back"] as const) {
    const value = view?.templates?.[side];
    if (typeof value === "string" && value) templates[side] = value.slice(0, maxCardTemplateLength);
  }
  const templateEnabled: CardFaces["templateEnabled"] = {};
  for(const side of ["front","back"] as const) if(typeof view?.templateEnabled?.[side]==="boolean")templateEnabled[side]=view.templateEnabled[side];
  const studio: CardFaces["studio"] = {};
  for (const side of ["front", "back"] as const) if (view?.studio?.[side]) studio[side] = studioFace(view.studio[side]);
  // An old layout may have enabled both faces. Keep the front deterministically.
  if (studio.front?.enabled && studio.back?.enabled) studio.back = { ...studio.back, enabled: false };
  const zoneFormats = normalizeCardZoneFormats(view?.zoneFormats);
  return migrateChildField({
    ...(zoneFormats ? { zoneFormats } : {}),
    ...(view?.customExpressions?{customExpressions:view.customExpressions}:{}),
    ...(view?.expressionRestore?{expressionRestore:view.expressionRestore}:{}),
    ...(Object.keys(studio).length ? { studio } : {}),
    ...(Object.keys(templates).length ? { templates } : {}),
    ...(Object.keys(templateEnabled).length ? { templateEnabled } : {}),
    ...(view?.quizLayout === "classic" ? { quizLayout: "classic" as const } : {}),
    front: Array.isArray(view?.front) ? view.front : defaultCardFaces.front,
    back: Array.isArray(view?.back) ? view.back : defaultCardFaces.back,
    showFrontTitle: view?.showFrontTitle !== false,
    showBackTitle: typeof view?.showBackTitle === "boolean" ? view.showBackTitle : true,
    ...(typeof view?.showFrontChildren === "boolean" ? {showFrontChildren:view.showFrontChildren} : {}),
    ...(typeof view?.showBackChildren === "boolean" ? {showBackChildren:view.showBackChildren} : {}),
  });
}

/** Migrate each existing face into one shared list. Only identical IDs/content
 * merge; conflicting copies receive a deterministic ID and remap their own
 * field keys. Selection, order, and legacy restore data remain face-local. */
const sharedExpressionMigrationCache = new WeakMap<CardFacesSettings, CardFacesSettings>();
const expressionIdentity = (item: CardCustomExpression) =>
  JSON.stringify([item.name, item.expression, item.localizedName ?? null,item.richText??null,item.levelIds??null,item.usage??"both"]);

// One registry owns the shared IDs throughout migration of all four faces.
// A collision never overwrites an earlier record, even on a repeated import.
function expressionMigrationRegistry(initial: readonly CardCustomExpression[]) {
  const library = initial.map(item => ({ ...item }));
  const byId = new Map(library.map(item => [item.id, item]));
  function register(entry: CardCustomExpression, view: CardView, side: CardSide, synthetic=false) {
    let id = entry.id;
    const identity = expressionIdentity(entry);
    function conflicts(candidate: string) {
      const existing = byId.get(candidate);
      return existing !== undefined && (synthetic ? existing.expression !== entry.expression : expressionIdentity(existing) !== identity);
    }
    if (conflicts(id)) {
      const base = id + "-" + view + "-" + side;
      id = base;
      let suffix = 1;
      while (conflicts(id)) id = base + "-" + suffix++;
    }
    if (!byId.has(id)) {
      const { legacyRestore, ...record } = entry;
      let item = { ...record, id };
      // Only a freshly generated name may receive a distinct label. Existing
      // named records and their IDs are never renamed during legacy migration.
      if(synthetic&&newDuplicateLocalizedListName([...library,item],library)){
        const labels=(language:"ar"|"de"|"en")=>
          catalog.legacyCardExpressionName[language]+" · "+catalog[view][language]+" / "+catalog[side==="front"?"frontFace":"backFace"][language];
        let number=1;
        do {
          const suffix=number===1?"":" ("+number+")";
          const name=labels("en")+suffix;
          item={...record,id,name,localizedName:{source:name,variants:{ar:labels("ar")+suffix,de:labels("de")+suffix}}};
          number++;
        }while(newDuplicateLocalizedListName([...library,item],library));
      }
      library.push(item);
      byId.set(id, item);
    }
    return id;
  }
  return { library, register };
}

export function normalizeSharedCardExpressions(settings: CardFacesSettings): CardFacesSettings {
  const cached = sharedExpressionMigrationCache.get(settings);
  if (cached) return cached;
  const needs = (v: CardFaces | undefined) => !!(v?.templates || v?.templateEnabled || v?.customExpressions);
  if (!needs(settings) && !needs(settings.slides)) return settings;
  const { library, register } = expressionMigrationRegistry(settings.expressionLibrary ?? []);
  const migrate = (raw: CardFaces, view: CardView): CardFaces => {
    const value = migrateCardExpressions(raw);
    const next = { ...value };
    for (const side of ["front", "back"] as const) {
      const restore = { ...value.expressionRestore?.[side] };
      let fields = value[side];
      for (const entry of value.customExpressions?.[side] ?? []) {
        const synthetic=!!(raw.templates||raw.templateEnabled)&&entry.id==="legacy-"+side&&
          !raw.customExpressions?.[side]?.some(prior=>prior.id===entry.id);
        const id = register(entry, view, side, synthetic);
        if (entry.legacyRestore) restore[id] = entry.legacyRestore;
        if (id !== entry.id) fields = fields.map(field => field.key === cardCustomExpressionKey(entry.id)
          ? { ...field, key: cardCustomExpressionKey(id) } : field);
      }
      next[side] = fields;
      if (Object.keys(restore).length) next.expressionRestore = { ...next.expressionRestore, [side]: restore };
    }
    delete next.customExpressions;
    delete next.expressionLibrary;
    return next;
  };
  const grid = migrate(ownCardFaces(settings, "grid"), "grid");
  const slides = migrate(ownCardFaces(settings, "slides"), "slides");
  const result = { ...grid, slides, expressionLibrary: library, ...(settings.linkedTo ? { linkedTo: settings.linkedTo } : {}) };
  sharedExpressionMigrationCache.set(settings, result);
  return result;
}
export function cardFacesWithSharedExpressions(settings:CardFacesSettings,view:CardView):CardFaces{
  const normalized=normalizeSharedCardExpressions(settings);return {...cardFacesForView(normalized,view),expressionLibrary:normalized.expressionLibrary??[]};
}
export function removeSharedCardExpression(settings:CardFacesSettings,id:string):CardFacesSettings{
  const normalized=normalizeSharedCardExpressions(settings);const key=cardCustomExpressionKey(id);
  const remove=(face:CardFaces):CardFaces=>{const next={...face};for(const side of ['front','back'] as const){
    let fields=face[side].filter(f=>f.key!==key);const restored=face.expressionRestore?.[side]?.[id];
    if(restored&&!fields.some(f=>!f.hidden&&f.key!=='image')){const byKey=new Map(restored.map(f=>[f.key,f]));fields=fields.map(f=>byKey.has(f.key)?{...f,hidden:byKey.get(f.key)!.hidden}:f);}
    next[side]=fields;const restore={...face.expressionRestore?.[side]};delete restore[id];next.expressionRestore={...next.expressionRestore,[side]:restore};
  }return next;};
  const grid=remove(ownCardFaces(normalized,'grid')),slides=remove(ownCardFaces(normalized,'slides'));
  return {...grid,slides,expressionLibrary:(normalized.expressionLibrary??[]).filter(item=>item.id!==id),...(normalized.linkedTo?{linkedTo:normalized.linkedTo}:{})};
}
/** Restore a saved layout without restoring a historical copy of the shared
 * library. Legacy embedded records are imported with collision-safe IDs. */
export function applyCardLayoutWithSharedLibrary(current:CardFacesSettings,incoming:CardFacesSettings):CardFacesSettings{
  const base=normalizeSharedCardExpressions(current);const library=[...(base.expressionLibrary??[])];const ids=new Set(library.map(item=>item.id));
  for(const item of incoming.expressionLibrary??[])if(!ids.has(item.id)){library.push(item);ids.add(item.id);}
  return normalizeSharedCardExpressions({...incoming,...(library.length||current.expressionLibrary||incoming.expressionLibrary?{expressionLibrary:library}:{})});
}
export function sharedCardExpressionUses(settings: CardFacesSettings, id: string, includeHidden = false) {
  const normalized = normalizeSharedCardExpressions(settings);
  const key = cardCustomExpressionKey(id);
  const source = includeHidden ? undefined : linkedCardView(normalized);
  const uses: string[] = [];
  for (const view of ["grid", "slides"] as const) {
    const face = ownCardFaces(normalized, source ?? view);
    for (const side of ["front", "back"] as const) {
      if (face[side].some(field => field.key === key && (includeHidden || !field.hidden)))
        uses.push(view + ":" + side);
    }
  }
  return uses;
}

export function linkedCardView(settings?: CardFacesSettings): CardView | undefined {
  return settings?.linkedTo === "grid" || settings?.linkedTo === "slides"
    ? settings.linkedTo : undefined;
}

export const otherCardView = (mode: CardView): CardView => mode === "grid" ? "slides" : "grid";

export function setCardViewsLinked(settings: CardFacesSettings, mode: CardView, linked: boolean): CardFacesSettings {
  const source = linkedCardView(settings);
  // A link only changes the current view's source. It must not change either
  // view's own settings, or reverse a link from the source side.
  if (source && (linked || source === mode)) return settings;
  if (!source && !linked) return settings;
  return { ...ownCardFaces(settings, "grid"), slides: ownCardFaces(settings, "slides"),
    ...(settings.expressionLibrary?{expressionLibrary:settings.expressionLibrary}:{}),
    ...(linked ? { linkedTo: otherCardView(mode) } : {}) };
}

export function snapshotCardFaces(settings: CardFacesSettings): CardFacesSettings {
  const linkedTo = linkedCardView(settings);
  return { ...ownCardFaces(settings, "grid"), slides: ownCardFaces(settings, "slides"),
    ...(settings.expressionLibrary?{expressionLibrary:settings.expressionLibrary}:{}),
    ...(linkedTo ? { linkedTo } : {}) };
}

/** Saved views retain the exact effective scope of each selected expression,
 * including an explicit "all levels", so a later change to the library default
 * cannot change that saved layout. Include only associated definitions as a
 * fallback for portable settings and new readers; applying the layout never
 * overwrites an existing definition with the historical fallback. */
export function snapshotCardFacesForSavedView(settings:CardFacesSettings,shared=false):CardFacesSettings{
  const {expressionLibrary,...layout}=snapshotCardFaces(normalizeSharedCardExpressions(settings));
  const library=expressionLibrary??[];
  const byKey=new Map(library.map(entry=>[cardCustomExpressionKey(entry.id),entry]));
  const keys=new Set([layout.front,layout.back,layout.slides?.front??[],layout.slides?.back??[]].flat()
    .filter(field=>!shared||!field.hidden).map(field=>field.key));
  const fields=(list:CardField[])=>list.filter(field=>!shared||!field.key.startsWith("card-expr:")||keys.has(field.key))
    .map(field=>{
      const expression=byKey.get(field.key);
      if(!expression)return field;
      const levels=cardExpressionLevelIds(field,expression);
      return {...field,expressionLevelIds:levels===undefined?null:[...levels]};
    });
  const trim=(face:CardFaces)=>({
    ...face,front:fields(face.front),back:fields(face.back),
    ...(shared&&face.expressionRestore?{expressionRestore:Object.fromEntries(Object.entries(face.expressionRestore)
      .map(([side,restore])=>[side,Object.fromEntries(Object.entries(restore).filter(([id])=>keys.has(cardCustomExpressionKey(id))))]))}:{}),
  });
  const associated=library.filter(entry=>keys.has(cardCustomExpressionKey(entry.id)));
  return {...trim(layout),...(layout.slides?{slides:trim(layout.slides)}:{}),
    ...(associated.length||shared?{expressionLibrary:associated}:{})};
}

/** Keep portable fallbacks current when a shared definition is edited, without
 * rewriting any saved layout, association, visibility, or order. */
export function refreshSavedCardExpression(settings:CardFacesSettings,expression:CardCustomExpression):CardFacesSettings{
  const normalized=normalizeSharedCardExpressions(settings),library=normalized.expressionLibrary??[];
  if(!sharedCardExpressionUses(normalized,expression.id,true).length&&!library.some(item=>item.id===expression.id))return settings;
  const next=library.some(item=>item.id===expression.id)
    ?library.map(item=>item.id===expression.id?structuredClone(expression):item)
    :[...library,structuredClone(expression)];
  // Old portable/legacy snapshots can have a record no longer present in the
  // current shared library. Leave that independent fallback intact rather than
  // creating a newly conflicting name inside the saved view.
  if(newDuplicateLocalizedListName(next,library))return settings;
  return {...normalized,expressionLibrary:next};
}

export function copyCardSide(faces: CardFaces, from: CardSide): CardFaces {
  faces=migrateChildField(faces);
  const to = from === "front" ? "back" : "front";
  const title = from === "front" ? faces.showFrontTitle : faces.showBackTitle;
  const {zoneFormats,...rest}=faces;
  const copiedZones=normalizeCardZoneFormats({...zoneFormats,[to]:zoneFormats?.[from]});
  return { ...rest, [to]: structuredClone(faces[from]), ...(copiedZones?{zoneFormats:copiedZones}:{}),
    ...(faces.expressionRestore?{expressionRestore:{...faces.expressionRestore,[to]:structuredClone(faces.expressionRestore[from]??{})}}:{}),
    ...(faces.customExpressions?{customExpressions:{...faces.customExpressions,[to]:structuredClone(faces.customExpressions[from]??[])}}:{}),
    ...(faces.studio ? { studio: { ...faces.studio, [to]: { ...studioFace(faces.studio[from]), enabled: false } } } : {}),
    ...(faces.templates ? { templates: { ...faces.templates, [to]: faces.templates[from] ?? "" } } : {}),
    ...(faces.templateEnabled || faces.templates ? {templateEnabled:{...faces.templateEnabled,[to]:cardTemplateEnabled(faces,from)}}:{}),
    [to === "front" ? "showFrontTitle" : "showBackTitle"]: title !== false };
}

/** Only the unused face can be enabled; copies never activate a second face. */
export function setStudioEnabled(faces: CardFaces, side: CardSide, enabled: boolean): CardFaces {
  const opposite = side === "front" ? "back" : "front";
  if (enabled && faces.studio?.[opposite]?.enabled) return faces;
  return { ...faces, studio: { ...faces.studio, [side]: { ...studioFace(faces.studio?.[side]), enabled } } };
}

/** Keep Studio's compact title independent of the normal face title. */
export function setStudioTitle(faces: CardFaces, side: CardSide, showTitle: boolean): CardFaces {
  const current = studioFace(faces.studio?.[side]);
  if (!current.enabled || current.showTitle === showTitle) return faces;
  return { ...faces, studio: { ...faces.studio, [side]: { ...current, showTitle } } };
}

export function moveCardField(fields: CardField[], source: string, target: string): CardField[] {
  const from = fields.findIndex(({ key }) => key === source);
  const to = fields.findIndex(({ key }) => key === target);
  if (from < 0 || to < 0 || from === to) return fields;
  const next = [...fields];
  const [moved]=next.splice(from,1);
  const zone=cardFieldZone(fields[to]);
  const {zone:_old,...content}=moved;
  next.splice(to,0,zone==="top"?content:{...content,zone});
  return orderedCardFields(next);
}

export function updateCardFacesForView(
  settings: CardFacesSettings,
  mode: CardView,
  update: (faces: CardFaces) => CardFaces,
): CardFacesSettings {
  const linkedTo = linkedCardView(settings);
  if (linkedTo && linkedTo !== mode) return settings;
  const grid = ownCardFaces(settings, "grid");
  const slides = ownCardFaces(settings, "slides");
  // Snapshot a legacy shared layout before editing either independent view.
  const next = mode === "grid" ? { ...update(grid), slides } : { ...grid, slides: update(slides) };
  return {...next,...(settings.expressionLibrary?{expressionLibrary:settings.expressionLibrary}:{}),...(linkedTo?{linkedTo}:{})};
}

export const cardFacesPreferenceKey = (treeId?: string) =>
  "tree:" + (treeId || "none") + ":cardFaces";
export function cardFields(definitions: PropertyDefinition[], language?: string) {
  return [
    { key: "name", name: messages.name },
    { key: "description", name: messages.description },
    { key: "image", name: messages.nodeAttachment },
    { key: "color", name: messages.color },
    { key: "kind", name: messages.type },
    ...definitionColumns(definitions, "", language).map((c) => ({
      key: c.key,
      name: c.label,
    })),
  ];
}
export function cardValue(
  node: Node,
  key: string,
  language: string,
  propertyTypes?: ReadonlyMap<string, PropertyType>,
  dataDictionary?: Readonly<Record<string, string>>,
  definitions?: ReadonlyMap<string, PropertyDefinition>,
) {
  if (key === "name" || key === "description")
    return translatedTreeText(node, node[key], language, dataDictionary);
  if (!key.startsWith("p:")) return String((node as any)[key] ?? "");
  const id = key.slice(2);
  if (!propertyApplies(definitions?.get(id), node)) return "";
  const p = findNodeProperty(node.props, id);
  return p
    ? localizedPropertyValue(
        node,
        p,
        language,
        propertyTypes?.get(id),
        dataDictionary,
        definitions?.get(id),
      )
    : "";
}
export function cardExpression(
  source: string,
  node: Node,
  language: string,
  propertyTypes?: ReadonlyMap<string, PropertyType>,
  dataDictionary?: Readonly<Record<string, string>>,
  definitions?: ReadonlyMap<string, PropertyDefinition>,
  resolveMetadata?: (key: string) => string,
  resolveAdditional?: (key: string) => string | undefined,
) {
  return source.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, key: string) =>
    isCardMetadataField(key)
      ? (resolveMetadata?.(key) ?? "")
      : (resolveAdditional?.(key) ?? cardValue(node, key, language, propertyTypes, dataDictionary, definitions)),
  );
}
