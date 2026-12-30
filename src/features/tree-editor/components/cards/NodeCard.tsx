"use client";
import { isForeignDialogTarget } from "../../../../shared/ui/dialog-event-boundary";
import {MultiSortRepeat} from "../MultiSortRepeat";
import type {MultiSortOccurrence} from "../../multi-sort-occurrences";
import {propertyValues} from "../../../../domain/properties/multiple-property-values";
import {fieldRichText} from "../field-rich-text";
import RichTextValue from "../../../../shared/ui/RichTextValue";
import FieldValueText from "../FieldValueText";
import {findNodeProperty,localizedPropertyValues} from "../../../../domain/properties/localized-tree-properties";
import {LinkPropertyValues} from "../fields/LinkPropertyInput";
import {FilePropertyValue} from "../fields/FilePropertyInput";
import { isPropertyTree, propertyMeta } from "../../../../domain/properties/property-tree";
import { TaskCollaborationFields } from "../tasks/TaskCollaboration";
import {
  propertyApplies,
  visibleProperties,
} from "../../../../domain/properties/property-applicability";
import {projectRichTemplate,richTemplateParts,sliceRichText} from "../../../../domain/trees/rich-template";
import {normalizeRichText,type RichText} from "../../../../domain/trees/rich-text";
import { nodeLevelName,levelIdFor } from "../../../../domain/trees/node-levels";
import { interfaceIconProperty, isInterfaceOccurrenceColumn, isInterfaceIconColumn } from "../../../app-management/interface-condition-keys";
import { SystemIconValue, useSystemNodeContext } from "../../../app-management/SystemNodeContext";
import { savedExpressionKey, savedExpressionValue, savedExpressionAvailable } from "../../../../domain/filtering/saved-expressions";
import type { SavedExpression } from "../../../../domain/filtering/advanced-filter";
import { libraryName } from "../../../../domain/library/localized-library-name";
import { messages } from "../../../../shared/i18n/translations";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import { useSavedState, useSettings } from "../../../preferences/settings-store";
import {readRichExpressions,richExpressionAllowsUsage,richExpressionApplies,expandRichExpressionSource,privateRichExpressionsKey,richExpressionCompatible} from "../../../../domain/trees/rich-expressions";
import { usePreferences } from "../../../preferences/preferences";
import {
  defaultCardFaces,
  defaultCardFacesForTree,
  cardChildrenKey,cardFieldTextStyle,cardFieldZone,groupedCardFields,type CardZoneFormat,
  cardFacesPreferenceKey,
  cardFacesForView,
  cardFields,
  isCardMetadataField,
  cardValue,
  cardExpression,
  cardTemplateParts, cardFacesWithSharedExpressions, cardCustomExpressionKey,cardExpressionLevelIds,
  hasDefaultCardSide,
  hasPreviousQuizPreset,
  studioFace,
} from "../../../../domain/trees/card-faces";
import { shortcutOriginalColumn, shortcutsTo } from "../../../../domain/trees/node-shortcuts";
import type { CardFaces, CardFacesSettings } from "../../../../domain/trees/card-faces";
import NodeDragHandle from "../outline/NodeDragHandle";
import NodeSelection from "../NodeSelection";
import CardActionFooter from "./CardActionFooter";
import CardChildrenOutline from "./CardChildrenOutline";
import { useDesktopViewport } from "../../../../shared/ui/hooks/useDesktopViewport";
import CountLabel from "../../../../shared/ui/CountLabel";
import { Box, Crosshair, Folder, Link2Off, RotateCw } from "lucide-react";
import React, { useRef, useState } from "react";
import { useCardFlip } from "../../hooks/useCardFlip";
import { useCardTouchScroll } from "../../hooks/useCardTouchScroll";
import type { Node } from "../../../../domain/trees/model";
import { children, nodePath } from "../../../../domain/trees/model";
import { useWorkspace } from "../../../../workspace/context";
import { ShortcutBacklinks } from "../node-actions/ShortcutNodeList";
import QuizFace from "./QuizFace";
import NodeIndicators, { StyledNodeName } from "../NodeIndicators";
import { useNodeTypeState } from "../fields/NodeTypeProvider";
import NodeActions from "../node-actions/NodeActions";
import MediaPreview from "./MediaPreview";
import PropertyList from "../fields/PropertyList";
import ReadOnlyPropertyTree, { type PropertyOutlineNode } from "../fields/ReadOnlyPropertyTree";
import { quizOptionValues } from "../../../../domain/trees/quiz-columns";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { groupedPropertyFields, type PropertyFieldNode } from "../../property-field-tree";
import { localizedPropertyValue } from "../../../../domain/properties/localized-tree-properties";
import { definitionEntries, type PropertyDefinition } from "../../../../domain/properties/tree-properties";

export default function NodeCard({
  node: n,
  inspector = false,
  occurrence,
  dropEdge,
  onShowDetails,
  onOpenFullDetails,
  staticDetails = false,
  taskBoard = false,
  pinchPreview = false,
  taskBoardTarget,
  printFace,
}: {
  node: Node;
  printFace?: "front"|"back";
  inspector?: boolean;
  occurrence?:MultiSortOccurrence;
  onShowDetails?: (node: Node) => void;
  onOpenFullDetails?: (node: Node) => void;
  staticDetails?: boolean;
  taskBoard?: boolean;
  pinchPreview?:boolean;
  taskBoardTarget?: {
    zone?: "before" | "inside" | "after";
    horizontal?: boolean;
    invalid?: boolean;
  };
  dropEdge?: "before" | "after";
}) {
  const {
    cardFace,textReplacement,
    multiIds,
    toggleMulti,
    selected,
    canEdit,selectionOnly,
    repeatedSortKey,
    favoritesOnly,
    favoritesReady, favoriteIds, toggleFavoriteForNode,
    flatShortcutView,
    flatCardSorting,
    clipboard,
    clipboardIds,
    startNodeDrag,
    drop,
    nodeDropTarget,
    nodeDragOver,
    setNodeDropTarget,
    finishNodeDrag,
    view,
    gridFlipOnClick,
    slideFlipOnClick,
    setSelected,
    markNavigation,
    $tr,
    types,
    tree,
    openNodeShortcut,
    depth,
    shortcutTarget,
    showProps,
    setShowProps,
    cell,
    cardColumnKeys: keys,
    label: columnLabel,
    builtInCardFields,
    outlineFormat,
  } = useWorkspace();
  const { activeLanguage, dataDictionary } = usePreferences();
  const nodeTypeState = useNodeTypeState();
  const system = useSystemNodeContext();
  const [faceSettings] = useSavedState<CardFacesSettings>(
    cardFacesPreferenceKey(tree?.id),
    defaultCardFacesForTree(false,isMetaTree(tree)),
  );
  const [savedExpressions]=useSavedState<SavedExpression[]|null>(savedExpressionKey(tree?.id),null);
  const preferenceValues=useSettings().values;
  const faces = cardFacesWithSharedExpressions(faceSettings, view === "slides" ? "slides" : "grid");
  const mergedDefinitions=readRichExpressions(preferenceValues,tree?.id,tree?.type,faceSettings);
  const level=levelIdFor(n);
  const legacyPrivate=preferenceValues[privateRichExpressionsKey(tree?.id)]===undefined;
  const available=new Set([...(keys??[]),...cardFields(tree?.propertyDefinitions??[],activeLanguage).map(f=>f.key),...(builtInCardFields??[]).map(f=>f.key)]);
  const logicalNames=(savedExpressions??[]).filter(item=>savedExpressionAvailable(savedExpressions??[],item.name,[...available])).map(item=>item.name);
  const customExpressions=new Map(mergedDefinitions.map(item=>[cardCustomExpressionKey(item.id),item]));
  // Resolve rich composition before projecting safe values/interactions. A
  // new definition's representation scope is authoritative. Read old per-face
  // overrides only until the user actually saves the new private library.
  const resolvedTemplates=new Map<string,ReturnType<typeof expandRichExpressionSource>|undefined>();
  function resolvedTemplate(key:string) {
    if(resolvedTemplates.has(key))return resolvedTemplates.get(key);
    const definition=customExpressions.get(key);
    if(!definition||!richExpressionAllowsUsage(definition,"card"))return undefined;
    const legacy=legacyPrivate&&definition.scope!=="general";
    const field=faces[side].find(item=>item.key===key);
    const def=legacy&&field?{...definition,levelIds:cardExpressionLevelIds(field,definition)}:definition;
    const resolved=richExpressionApplies(def,level)&&(legacy||richExpressionCompatible(def,mergedDefinitions,[...available],logicalNames,level))
      ?expandRichExpressionSource(def,mergedDefinitions,level):undefined;
    resolvedTemplates.set(key,resolved);
    return resolved;
  }
  const [touchPointer, setTouchPointer] = useState(false);
  const pickupSurface = useRef<HTMLElement>(null);
  const pickupSuppress = useRef(false);
  const childInteraction = useRef(false);
  const cardPress = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const lastTap = useRef<{ key: string; time: number; x: number; y: number } | null>(null);
  const slidePreview = !printFace && !inspector && view === "slides";
  const preview = !!printFace || slidePreview || (!inspector && view === "grid");
  const flipOnBody = preview && !staticDetails &&
    (slidePreview ? slideFlipOnClick === true : gridFlipOnClick === true);
  useCardTouchScroll(pickupSurface, preview && !pinchPreview);
  const isCardBodyTarget = (target: EventTarget | null) =>
    !(target as Element | null)?.closest?.(
      "button,a,input,select,textarea,label,summary,[contenteditable],[role=button],video,audio,iframe,.card-child-outline",
    );
  const tapIdentity = (tree?.id ?? "") + ":" + n.id;
  const {
    back: liveDescriptionFace,
    phase,
    flip,
    complete,
  } = useCardFlip(cardFace === "description", (tree?.id || "") + ":" + n.id, view === "slides" && !printFace);
  const descriptionFace = printFace ? printFace === "back" : liveDescriptionFace;
  const side = descriptionFace ? "back" : "front";
  const studio = studioFace(faces.studio?.[side]);
  const studioActive = preview && !staticDetails && studio.enabled;
  const desktopStudio = useDesktopViewport() && studioActive;
  const quizTree = !!nodeTypeState?.quiz;
  const isQuizQuestion = quizTree && n.kind === "item" && !!n.quiz?.prompt.trim();
  const previousQuizPreset = quizTree && hasPreviousQuizPreset(faces);
  const fields = (previousQuizPreset ? defaultCardFaces[side] : faces[side])
    .filter((field) => {
      const custom=customExpressions.get(field.key);
      return !field.hidden && (!field.key.startsWith("card-expr:")||!!custom&&!!resolvedTemplate(field.key)) &&
        !(isQuizQuestion && field.key === "description" && (previousQuizPreset || hasDefaultCardSide(faces, side)));
    });
  const schema = tree?.propertyDefinitions || [];
  const columnDefinitions = definitionEntries(schema);
  const definitions = cardFields(schema, activeLanguage);
  const fieldDefinitions = new Map(
    columnDefinitions.map(({ definition }) => [definition.id, definition]),
  );
  const occurrenceField = (key: string) => isInterfaceOccurrenceColumn(tree?.id,key);
  const visibleProps = [
    ...visibleProperties(n.props, fieldDefinitions, n),
    ...n.shortcutTo ? n.props.filter(p=>occurrenceField("p:"+p.id)) : [],
  ];
  const propertyTypes = new Map(
    columnDefinitions.map(({ definition }) => [definition.id, definition.type]),
  );
  const name = translatedTreeText(n, n.name, activeLanguage, dataDictionary);
  const description = translatedTreeText(n, n.description, activeLanguage, dataDictionary);
  const layoutMovable = !repeatedSortKey && !inspector && !!system?.movable?.(n.id);
  const selection = !printFace && !inspector && (canEdit || selectionOnly || layoutMovable) && (
    <label className="card-selection" onClick={(e) => e.stopPropagation()}>
      <NodeSelection id={n.id} name={name} includeBranch={!layoutMovable && !flatShortcutView} />
    </label>
  );
  const hasCardScore =
    preview && nodeTypeState?.quiz && nodeTypeState.results.scores.get(n.id)?.questions;
  const scoreBadge = (back: boolean) =>
    hasCardScore ? <NodeIndicators node={n} display={back ? "card-back" : "card-front"} /> : null;
  const faceHasIcon = !!system?.showIconProperty && preview && fields.some(field =>
    (isInterfaceIconColumn(tree?.id,field.key) && !field.expression) ||
    cardTemplateParts(resolvedTemplate(field.key)?.text ?? "")
      .some(part => "field" in part && isInterfaceIconColumn(tree?.id,part.field)));
  const title = (
    <div className="card-title">
      <h3 title={name}>
        <StyledNodeName node={n} showSystemIcon={!faceHasIcon} />
      </h3>
      {!preview && <NodeIndicators node={n} />}
    </div>
  );
  const linkedNode = n.shortcutTo ? shortcutTarget(n) : undefined;
  const originalLabel = $tr(linkedNode ? messages.nodeShortcutOpen : messages.nodeShortcutMissing);
  function openOriginal(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (linkedNode && openNodeShortcut(n) && staticDetails) onOpenFullDetails?.(linkedNode);
  }
  const shortcutButton = n.shortcutTo && (
    <button
      type="button"
      className="icon-button shortcut-original-icon"
      aria-label={originalLabel}
      title={originalLabel}
      disabled={!linkedNode}
      onClick={openOriginal}
    >
      {linkedNode ? (
        <Crosshair size={17} aria-hidden="true" />
      ) : (
        <Link2Off size={17} aria-hidden="true" />
      )}
    </button>
  );
  const imageFor = (list: CardFaces["front"]) =>
    !n.shortcutTo &&
    list.some((f) => f.key === "image") &&
    (n.image ? (
      <MediaPreview className="node-image" src={n.image} label={name} priority={slidePreview || !!printFace} print={!!printFace} />
    ) : (
      <div className="node-cover">
        {n.kind === "category" ? <Folder size={34} /> : <Box size={34} />}
        <span>{nodeLevelName(n, tree?.nodeLevels, $tr, activeLanguage)}</span>
      </div>
    ));
  const metadataValue = (key: string) => available.has(key) ? cell(n, key) : "";
  const additionalValue = (key: string) =>
    occurrence?.key===key?occurrence.display:!available.has(key) ? "" : keys?.includes(key) ? cell(n, key) : undefined;
  const formulaField=(key:string)=>{
    if(!available.has(key)||n.shortcutTo&&!isCardMetadataField(key)&&!occurrenceField(key))return "";
    if(key.startsWith("p:")&&!occurrenceField(key)&&!propertyApplies(fieldDefinitions.get(key.slice(2)),n))return "";
    return isCardMetadataField(key)?metadataValue(key):additionalValue(key)??cardValue(n,key,activeLanguage,propertyTypes,dataDictionary,fieldDefinitions);
  };
  const formulaValue=(name:string)=>savedExpressionValue(savedExpressions??[],name,[...available],formulaField);
  const contentFor = (list: CardFaces["front"],allFields=list,showShortcut=true,zoneFormat?:CardZoneFormat) => {
    const rows = list.map((field) => {
      // A group marker belongs to a property row, not each line/value inside it.
      // Keep old field-level styling stored; restore it when the group format is off.
      if(zoneFormat?.listStyle||zoneFormat?.lineSpacing!==undefined){
        const format={...field.format};
        if(zoneFormat.listStyle)delete format.listStyle;
        if(zoneFormat.lineSpacing!==undefined)delete format.lineSpacing;
        field={...field,format};
      }
      const style=cardFieldTextStyle(field);
      const custom=customExpressions.get(field.key);
      if(custom){
        const resolved=resolvedTemplate(field.key);
        if(!resolved)return null;
        return <React.Fragment key={field.key}>{templateContent(resolved.text,field.showName?libraryName(custom,activeLanguage):undefined,style,field.format,resolved.richText)}</React.Fragment>;
      }
      if(field.key===cardChildrenKey){
        if(!preview||staticDetails||n.shortcutTo||!children(tree!.nodes,n.id).length)return null;
        return <React.Fragment key={field.key}>
          {field.showName&&<div style={style}><strong style={style?.fontWeight!==undefined?{fontWeight:"inherit"}:undefined}><bdi>{$tr(messages.cardShowChildren)}</bdi></strong></div>}
          <CardChildrenOutline key={tapIdentity+":"+side} nodes={tree!.nodes} parent={n.id} t={$tr} textStyle={style}/>
        </React.Fragment>;
      }
      if (!available.has(field.key)) return null;
      if (field.key === "image" && n.shortcutTo && zoneFormat?.listStyle) return null;
      if (field.key === "image") return <React.Fragment key={field.key}>{style?<div style={style}>{imageFor([field])}</div>:imageFor([field])}</React.Fragment>;
      const isBuiltIn = isCardMetadataField(field.key);
      if (n.shortcutTo && !isBuiltIn && !occurrenceField(field.key)) return null;
      if (field.key.startsWith("p:") && !occurrenceField(field.key) && !propertyApplies(fieldDefinitions.get(field.key.slice(2)), n)) return null;
      const supplemental = additionalValue(field.key);
      const value = isBuiltIn ? metadataValue(field.key) : supplemental ??
        cardValue(n, field.key, activeLanguage, propertyTypes, dataDictionary, fieldDefinitions);
      // Do not fill the card with inapplicable or private metadata, even if a template was saved.
      if ((isBuiltIn || !definitions.some(({ key }) => key === field.key)) && !value) return null;
      const fieldLabel = (isBuiltIn ? builtInCardFields : definitions)
        ?.find((f) => f.key === field.key)?.name;
      const label = fieldLabel
        ? (field.key.startsWith("p:") ? fieldLabel : $tr(fieldLabel))
        : (keys?.includes(field.key) ? columnLabel(field.key) : field.key);
      const original = field.key === shortcutOriginalColumn && !!n.shortcutTo;
      const text =
        field.expression && !original
          ? cardExpression(
              field.expression.replace(/\{\{\s*expr:([^{}]+?)\s*\}\}/g,(_,name)=>formulaValue(name)),
              n,
              activeLanguage,
              propertyTypes,
              dataDictionary,
              fieldDefinitions,
              metadataValue,
              additionalValue,
            )
          : value || (field.key === "description" ? $tr(messages.noDescription) : "—");
      return (
        <p key={field.key} style={style}>
          {field.showName && <strong style={field.format?.bold!==undefined?{fontWeight:"inherit"}:undefined}><bdi>{label}</bdi>: </strong>}
          {original && linkedNode ? (
            <button
              type="button"
              className="card-original-link"
              title={originalLabel}
              onClick={openOriginal}
            >
              <Crosshair size={15} aria-hidden="true" /> <bdi>{text}</bdi>
            </button>
          ) : propertyTypes.get(field.key.slice(2)) === "link" && !field.expression ? <LinkPropertyValues values={occurrence?.key===field.key?[occurrence.value]:propertyValues(findNodeProperty(n.props,field.key.slice(2)))}/> : propertyTypes.get(field.key.slice(2)) === "file" && !field.expression ? <>{(occurrence?.key===field.key?[occurrence.value]:fieldDefinitions.get(field.key.slice(2))?.multiple?propertyValues(findNodeProperty(n.props,field.key.slice(2))):[value]).map((file,index)=><FilePropertyValue key={index} label={label} value={file} compact/>)}</> : isInterfaceIconColumn(tree?.id, field.key) && !field.expression ? (
            <SystemIconValue node={n} value={String(text)} />
          ) : (
            <FieldValueText text={text} richText={!field.expression?fieldRichText(n,field.key,text):undefined} format={field.format} nodeId={textReplacement&&!field.expression?n.id:undefined} field={field.key}
              values={!field.expression&&(field.format?.listStyle||textReplacement)&&field.key==="quizOptions"?quizOptionValues(n,source=>translatedTreeText(n,source,activeLanguage,dataDictionary)):
                !field.expression&&(field.format?.listStyle||textReplacement)&&occurrence?.key!==field.key&&fieldDefinitions.get(field.key.slice(2))?.multiple
                ? (()=>{const definition=fieldDefinitions.get(field.key.slice(2))!,property=findNodeProperty(n.props,definition.id);
                  return property?localizedPropertyValues(n,property,activeLanguage,definition.type,dataDictionary,definition):undefined;})()
                :undefined}/>
          )}
        </p>
      );
    });
    const namedOriginal = allFields.some(
      (field) => field.key === shortcutOriginalColumn && metadataValue(field.key) || cardTemplateParts(resolvedTemplate(field.key)?.text??"").some(part=>"field" in part&&part.field===shortcutOriginalColumn),
    );
    const populated=rows.filter(row=>row!==null);
    const Group=zoneFormat?.listStyle==="number"?"ol":"ul";
    return (
      <>
        {showShortcut&&!namedOriginal && shortcutButton}
        {zoneFormat?.listStyle&&populated.length?<Group className="card-zone-property-list" data-card-zone-list={zoneFormat.listStyle} role="list">
          {populated.map((row,index)=><li key={row?.key??index}>{row}</li>)}
        </Group>:rows}
      </>
    );
  };
  function fullPropertyDetails() {
    const appManaged = (tree?.id?.startsWith("system-") || isPropertyTree(tree)) ?? false;
    const entries = new Map<string, { label: string; value: React.ReactNode }>();
    const legacyByParent = new Map<string | null, PropertyDefinition[]>();
    const allowed = new Set([...(keys ?? []), ...(builtInCardFields ?? []).map(({ key }) => key)]);
    for (const {definition, key, label} of columnDefinitions) {
      if (definition.type === "heading" && propertyApplies(definition, n)) entries.set(key, {label, value:""});
    }
    for (const { key, name: fieldName } of [...definitions, ...(builtInCardFields ?? [])]) {
      if (key.startsWith("p:") && !occurrenceField(key) && !propertyApplies(fieldDefinitions.get(key.slice(2)), n)) continue;
      if (isCardMetadataField(key) && !allowed.has(key)) continue;
      const value = key === "image"
        ? (n.image && !n.shortcutTo ? imageFor([{ key, showName: false, expression: "" }]) : null)
        : key === shortcutOriginalColumn && n.shortcutTo
          ? shortcutButton : key === "name" ? <StyledNodeName node={n}
            showSystemIcon={!isInterfaceIconColumn(tree?.id,"p:" + interfaceIconProperty)} />
            : key === "kind" ? nodeLevelName(n, tree?.nodeLevels, $tr, activeLanguage)
              : key === "description" ? description : additionalValue(key) ??
                cardValue(n, key, activeLanguage, propertyTypes, dataDictionary, fieldDefinitions);
      entries.set(key, { label: key.startsWith("p:") ? fieldName : $tr(fieldName),
        value: isInterfaceIconColumn(tree?.id, key)
          ? <SystemIconValue node={n} value={String(value || "—")} />
          : propertyTypes.get(key.slice(2)) === "link" ? <LinkPropertyValues values={propertyValues(findNodeProperty(n.props,key.slice(2)))}/> : propertyTypes.get(key.slice(2)) === "file" ? <>{(fieldDefinitions.get(key.slice(2))?.multiple?propertyValues(findNodeProperty(n.props,key.slice(2))):[String(value??"")]).map((file,index)=><FilePropertyValue key={index} label={fieldName} value={file} compact/>)}</> : typeof value==="string"&&fieldRichText(n,key,value)?<RichTextValue text={value} doc={fieldRichText(n,key,value)}/>:value });
    }
    for (const key of allowed) {
      if (entries.has(key) || key.startsWith("p:")) continue;
      entries.set(key, { label: columnLabel(key), value: cell(n, key) });
    }
    function addLegacy(props: Node["props"], parent: string | null = null) {
      for (const property of props) {
        const key = "p:" + property.id;
        if (!fieldDefinitions.has(property.id)) {
          entries.set(key, {
            label: property.name,
            value: localizedPropertyValue(n, property, activeLanguage, undefined, dataDictionary),
          });
          const siblings = legacyByParent.get(parent) ?? [];
          siblings.push({ id: property.id, name: property.name,
            type: "text", options: [], children: [] });
          legacyByParent.set(parent, siblings);
        }
        addLegacy(property.children, property.id);
      }
    }
    // Legacy values may predate their schema. Include their real hierarchy in
    // this read-only projection without adding definitions to stored trees.
    function withLegacy(defs: PropertyDefinition[], parent: string | null = null): PropertyDefinition[] {
      return [...defs, ...(legacyByParent.get(parent) ?? [])].map(def => ({
        ...def, children: withLegacy(def.children, def.id),
      }));
    }
    addLegacy(visibleProps);
    // Always use the actual tree, not the current scope, filter projection,
    // grouped shortcut rows, or the shortcut's original node.
    const path = tree ? nodePath(tree.nodes, n.id) : [];
    if (path.length) entries.set("fullNodePath", {
      label: $tr(messages.bulkUpdatePath),
      value: path.map(node => translatedTreeText(node,node.name,activeLanguage,dataDictionary)).join(" › "),
    });
    if (n.shortcutTo && !entries.has(shortcutOriginalColumn)) {
      entries.set(shortcutOriginalColumn, { label: $tr(messages.nodeShortcutTarget), value: shortcutButton });
    }
    if (tree && !n.shortcutTo && shortcutsTo(tree.nodes, n.id).length) {
      entries.set("shortcutBacklinks", {
        label: $tr(messages.nodeShortcutsToOriginal),
        value: <ShortcutBacklinks key={n.id} node={n} onNavigate={onOpenFullDetails} />,
      });
    }
    const values = [...entries].map(([key, entry]) => {
      // Retain the column's applicability check; use original option boundaries
      // rather than splitting the flattened table text (which may contain dots).
      const options = key === "quizOptions" && typeof entry.value === "string" && entry.value.trim()
        ? quizOptionValues(n, (source) => translatedTreeText(n, source, activeLanguage, dataDictionary))
        : [];
      const value = key === "quizOptions"
        ? options.length ? (
          <ul className="property-outline-options" role="list">
            {options.map((option, index) => <li key={index}><bdi>{option}</bdi></li>)}
          </ul>
        ) : ""
        : entry.value;
      return {
        key, ...entry, value,
        // A populated long-text field is stacked even if its text is short.
        // Empty values use the common inline placeholder in the outline.
        multiline: key === "description" || key === "quizPrompt" || key === "quizOptions" ||
          key === "quizCorrectExplanation" || key === "quizWrongExplanation" ||
          (key.startsWith("p:") && propertyTypes.get(key.slice(2)) === "multiline"),
      };
    });
    // Use the same ID-based property hierarchy as other property surfaces.
    // Value-bearing parents remain items rather than being reduced to headings.
    function toOutline(node: PropertyFieldNode<typeof values[number]>): PropertyOutlineNode {
      return { id: node.key, kind: node.heading ? "heading" : node.field ? "item" : "category", label: isPropertyTree(tree) && node.key === "p:"+propertyMeta.options ? $tr(messages.propertyAllowedValuesShort) : isPropertyTree(tree) && node.key === "p:"+propertyMeta.readonly ? $tr(messages.systemReadOnly) : node.name,
        value: node.field?.value, multiline: node.field?.multiline, children: node.children.map(toOutline) };
    }
    const groups = groupedPropertyFields(values, withLegacy(schema), $tr, appManaged, activeLanguage)
      .filter(group => group.fields.length)
      .map(group => ({ id: group.id, kind: "category" as const, label: group.label,
        children: group.fields.map(toOutline) }));
    return <ReadOnlyPropertyTree roots={groups} spacing={outlineFormat?.spacing} />;
  }

  function templateContent(text:string,label?:string,style?:React.CSSProperties,format?:import("../../../../domain/trees/card-faces").CardFieldTextFormat,doc?:RichText) {
    // Expressions containing interactive attachments continue to render as rich
    // content. A text-only expression can safely use ordinary field list formatting.
    const parts=cardTemplateParts(text);
    const plain=parts.every(part=>"text" in part||part.field!=="image"&&part.field!==shortcutOriginalColumn&&!isInterfaceIconColumn(tree?.id,part.field));
    const valid=normalizeRichText(doc,text);
    const resolve=(key:string)=>key.startsWith("expr:")?formulaValue(key.slice(5)):available.has(key)?formulaField(key):"";
    const projected=valid&&plain?projectRichTemplate(text,valid,resolve):undefined;
    const sourceParts=valid?richTemplateParts(text):[];
    const useListFormat=!valid&&plain&&(format?.listStyle||format?.lineSpacing!==undefined);
    const richPart=(index:number,value:string)=>{
      const part=sourceParts[index];
      if(!part)return undefined;
      const source=sliceRichText(valid,part.start,part.end);
      return part.field===undefined?source:projectRichTemplate(part.text,source,()=>value);
    };
    const content=<div className="card-face-template" dir="auto">
      {label&&<strong style={style?.fontWeight!==undefined?{fontWeight:"inherit"}:undefined}><bdi>{label}</bdi>: </strong>}
      {projected?<FieldValueText format={format} richText={projected} text={projected.text}/>:useListFormat?<FieldValueText format={format} text={parts.map(part=>"text" in part?part.text:part.field.startsWith("expr:")?formulaValue(part.field.slice(5)):available.has(part.field)?formulaField(part.field):"").join("")}/>:parts.map((part,index)=>{
        if("text" in part)return <React.Fragment key={index}>{valid?<RichTextValue doc={richPart(index,part.text)} text={part.text}/>:part.text}</React.Fragment>;
        const key=part.field;
        if(key.startsWith("expr:")){const value=formulaValue(key.slice(5));return value?<bdi key={index}>{valid?<RichTextValue doc={richPart(index,value)} text={value}/>:value}</bdi>:null;}
        if(!available.has(key))return null;
        if(key==="image")return <React.Fragment key={index}>{imageFor([{key,showName:false,expression:""}])}</React.Fragment>;
        if(key===shortcutOriginalColumn)return <React.Fragment key={index}>{shortcutButton}</React.Fragment>;
        const value=formulaField(key);
        if (value && isInterfaceIconColumn(tree?.id,key)) return <SystemIconValue key={index} node={n} value={value}/>;
        return value?<bdi key={index}>{valid?<RichTextValue doc={richPart(index,value)} text={value}/>:value}</bdi>:null;
      })}
    </div>;
    return style?<div style={style}>{content}</div>:content;
  }
  const branchCount = children(tree!.nodes, n.id).length;
  const canZoomBranch = (view === "grid" || view === "slides") && !inspector && !staticDetails &&
    !favoritesOnly && !flatShortcutView && !flatCardSorting && !n.shortcutTo && branchCount > 0;
  const showTitle = previousQuizPreset || (descriptionFace ? faces.showBackTitle : faces.showFrontTitle) !== false;
  const cardHeading = showTitle && title;
  const zoned=fields.some(field=>cardFieldZone(field)!=="top")||!!Object.keys(faces.zoneFormats?.[side]??{}).length;
  const legacyMedia = !zoned&&isQuizQuestion && (previousQuizPreset ||
    hasDefaultCardSide(faces, side));
  const visibleFields=legacyMedia?fields.filter(({key})=>key!=="image"):fields;
  const faceContent = (
    <>
      {legacyMedia && imageFor(fields)}
      <div className={"card-body"+(zoned?" card-body-zoned":"")}>
        <div className={"card-face-content"+(zoned?" card-face-zones":"")}>
          {zoned?groupedCardFields(visibleFields).map(({zone,fields:placed})=><div key={zone} className={"card-content-zone card-zone-"+zone} data-card-content-zone={zone} data-card-zone-line-spacing={faces.zoneFormats?.[side]?.[zone]?.lineSpacing} style={faces.zoneFormats?.[side]?.[zone]?.lineSpacing!==undefined?{lineHeight:faces.zoneFormats[side]![zone]!.lineSpacing}:undefined}>
            {contentFor(placed,visibleFields,zone==="top",faces.zoneFormats?.[side]?.[zone])}
            {zone==="top"&&!descriptionFace&&<TaskCollaborationFields node={n}/>}
          </div>):<>
            {contentFor(visibleFields)}
            {!descriptionFace && <TaskCollaborationFields node={n} />}
          </>}
        </div>
        <QuizFace node={n} measure={!!printFace} back={descriptionFace} allowUngraded={isQuizQuestion} />
      </div>
    </>
  );
  return (
    <article
      ref={pickupSurface}
      tabIndex={preview ? -1 : undefined}
      onClickCapture={(e) => {
        if (isForeignDialogTarget(e.target, e.currentTarget)) return;
        if (pickupSuppress.current) {
          pickupSuppress.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      className={
        "node-card " +
        (preview ? " compact-node-card " : "") +
        (n.id === selected ? "selected" : "") +
        (multiIds.has(n.id) ? " multi-selected" : "")
      }
      data-card-studio-active={studioActive || undefined}
      data-card-occurrence={occurrence?.id}
      data-card-face={preview ? (descriptionFace ? "back" : "front") : undefined}
      style={{ "--node-color": n.color } as React.CSSProperties}
      data-node-id={inspector ? undefined : n.id}
      data-layout-draggable={
        (layoutMovable && system?.canDragLayout && view === "grid") || undefined
      }
      data-task-drop={taskBoardTarget?.zone}
      data-task-drop-axis={
        taskBoardTarget ? (taskBoardTarget.horizontal ? "inline" : "block") : undefined
      }
      data-task-drop-invalid={taskBoardTarget?.invalid || undefined}
      data-arrow-stop={inspector ? undefined : ""}
      data-drop-edge={inspector ? undefined : dropEdge}
      data-motion-key={(inspector ? "inspector-node:" : "node:") + tree?.id + ":" + (occurrence?.id??n.id)}
      data-motion-item={!inspector || undefined}
      data-motion-parent={n.parentId || ""}
      data-motion-cut={
        (clipboard?.cut && clipboard.tree === tree?.id && clipboardIds?.has(n.id)) || undefined
      }
      data-motion-copy={
        (clipboard?.root === n.id && clipboard.tree === tree?.id && !clipboard.cut) || undefined
      }
      data-motion-content={n.name + ":" + n.color + ":" + (n.status ?? !!n.done)}
      draggable={
        !printFace && !repeatedSortKey && !pinchPreview && !taskBoard && canEdit && !favoritesOnly && !flatShortcutView && !inspector && !touchPointer
      }
      onPointerDownCapture={(e) => {
        if (isForeignDialogTarget(e.target, e.currentTarget)) {
          cardPress.current = null;
          lastTap.current = null;
          return;
        }
        setTouchPointer(e.pointerType !== "mouse");
        childInteraction.current=!!(e.target as Element | null)?.closest?.(".card-child-outline");
        if(childInteraction.current){cardPress.current=null;lastTap.current=null;return;}
        if (flipOnBody && e.button === 0 && e.isPrimary) {
          cardPress.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
        }
      }}
      onPointerMoveCapture={(e) => {
        if (isForeignDialogTarget(e.target, e.currentTarget)) return;
        const press = cardPress.current;
        if (press?.id === e.pointerId &&
          Math.hypot(e.clientX - press.x, e.clientY - press.y) >= 8) {
          press.moved = true;
          lastTap.current = null;
        }
      }}
      onPointerCancelCapture={(e) => {
        if (isForeignDialogTarget(e.target, e.currentTarget)) return;
        if (cardPress.current?.id === e.pointerId) {
          cardPress.current.moved = true;
          lastTap.current = null;
        }
      }}
      onKeyDown={flipOnBody ? (event) => {
        // Enter remains the workspace's selection shortcut.
        if (event.key !== " " || event.repeat || event.target !== event.currentTarget ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        event.stopPropagation();
        if (selected !== n.id) {markNavigation?.();setSelected(n.id, false);}
        flip();
      } : undefined}
      onTouchStartCapture={(event) => {
        if (isForeignDialogTarget(event.target, event.currentTarget)) return;
        setTouchPointer(true);
        if (event.touches.length > 1) {
          if (cardPress.current) cardPress.current.moved = true;
          lastTap.current = null;
        }
      }}
      onDragStart={(e) => {
        if (isForeignDialogTarget(e.target, e.currentTarget)) return;
        if (
          childInteraction.current ||
          repeatedSortKey ||
          taskBoard ||
          inspector ||
          !canEdit ||
          favoritesOnly ||
          flatShortcutView ||
          touchPointer
        ) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        e.stopPropagation();
        e.dataTransfer.setData("application/x-aghsan-node", n.id);
        e.dataTransfer.effectAllowed = "move";
        if (cardPress.current) cardPress.current.moved = true;
        lastTap.current = null;
        startNodeDrag(n.id, e);
      }}
      onDragOver={repeatedSortKey || inspector || taskBoard ? undefined : (e) => { if (!isForeignDialogTarget(e.target, e.currentTarget)) nodeDragOver(e, n); }}
      onDragEnd={(e) => { if (!isForeignDialogTarget(e?.target, e?.currentTarget)) finishNodeDrag(); }}
      data-drop-invalid={
        !inspector && nodeDropTarget?.id === n.id && nodeDropTarget.invalid ? true : undefined
      }
      data-drop-zone={!inspector && nodeDropTarget?.id === n.id ? nodeDropTarget.zone : undefined}
      onDrop={repeatedSortKey || inspector || taskBoard ? undefined : (e) => { if (!isForeignDialogTarget(e.target, e.currentTarget)) drop(e, n); }}
      onDoubleClick={
        !preview || staticDetails || studioActive || (!onOpenFullDetails && !canZoomBranch)
          ? undefined
          : (event) => {
              if (isForeignDialogTarget(event.target, event.currentTarget) || touchPointer || !isCardBodyTarget(event.target)) return;
              event.preventDefault();
              event.stopPropagation();
              if (canZoomBranch) depth(n, false);
              else if (!n.shortcutTo || !openNodeShortcut(n)) onOpenFullDetails?.(n);
            }
      }
      onClick={
        printFace || staticDetails || inspector
          ? undefined
          : (event) => {
              if (isForeignDialogTarget(event?.target, event?.currentTarget)) return;
              if (preview) {
                if (studioActive) return;
                const body = isCardBodyTarget(event?.target ?? null);
                const moved = flipOnBody && cardPress.current?.moved;
                cardPress.current = null;
                if (
                  !moved &&
                  onOpenFullDetails &&
                  touchPointer &&
                  event?.detail > 0 &&
                  body
                ) {
                  const previous = lastTap.current;
                  const elapsed = event.timeStamp - (previous?.time ?? 0);
                  if (
                    previous?.key === tapIdentity &&
                    elapsed > 0 &&
                    elapsed <= 350 &&
                    Math.hypot(previous.x - event.clientX, previous.y - event.clientY) <= 24
                  ) {
                    lastTap.current = null;
                    event.preventDefault();
                    event.stopPropagation();
                    if (!n.shortcutTo || !openNodeShortcut(n)) onOpenFullDetails(n);
                    return;
                  }
                  lastTap.current = {
                    key: tapIdentity,
                    time: event.timeStamp,
                    x: event.clientX,
                    y: event.clientY,
                  };
                }
                if (selected !== n.id) {markNavigation?.();setSelected(n.id, false);}
                if (flipOnBody && body && !moved && (touchPointer || (event?.detail ?? 1) <= 1))
                  flip();
              } else {if(selected!==n.id) markNavigation?.();setSelected(n.id);}
            }
      }
    >
      {preview ? (
        <div
          className={"card-fixed-faces card-flip-" + phase}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) complete();
          }}
        >
          <div className="card-live-face">
            {studioActive ? (
              <NodeDragHandle
                id={n.id}
                activation="hold"
                touchPickup={view === "grid" || view === "slides"}
                enabled={!repeatedSortKey && !pinchPreview && !taskBoard && !layoutMovable}
                nativeDrag={false}
                pickupSurface={pickupSurface}
                pickupSuppress={pickupSuppress}
                className={"studio-drag-surface" + (desktopStudio ? " studio-desktop" : "")}
              >
                {occurrence&&<MultiSortRepeat occurrence={occurrence} label={columnLabel(occurrence.key)} t={$tr} file={propertyTypes.get(occurrence.key.slice(2))==="file"} link={propertyTypes.get(occurrence.key.slice(2))==="link"} showValue/>}
                <MediaPreview key={tapIdentity + ":" + side} src={n.shortcutTo ? "" : n.image || ""} label={name}
                  studio={{ settings: studio, flip, activate: () => { if (selected !== n.id) {markNavigation?.();setSelected(n.id, false);} },
                    desktop: desktopStudio ? {
                      enter: () => {
                        if (canZoomBranch) depth(n, false);
                        else if (!n.shortcutTo || !openNodeShortcut(n)) onOpenFullDetails?.(n);
                      },
                      favorite: favoriteIds?.has(n.id) ?? false,
                      favoriteReady: !!favoritesReady,
                      toggleFavorite: () => toggleFavoriteForNode(n.id),
                    } : undefined }} priority={slidePreview || !!printFace} print={!!printFace} />
              </NodeDragHandle>
            ) : <>
              <NodeDragHandle
                id={n.id}
                activation="hold"
                touchPickup={view === "grid" || view === "slides"}
                enabled={!repeatedSortKey && !pinchPreview && !taskBoard && !layoutMovable}
                pickupSurface={pickupSurface}
                pickupSuppress={pickupSuppress}
                className="card-preview-header"
              >
                <div className="card-preview-controls">
                  {(layoutMovable || selectionOnly) && !repeatedSortKey && !pinchPreview && system?.branchActions?.(n.id)}
                  {selection}
                  <span className="card-representation-icon" role="img" title={nodeLevelName(n, tree?.nodeLevels, $tr, activeLanguage)}
                    aria-label={nodeLevelName(n, tree?.nodeLevels, $tr, activeLanguage)}>
                    {n.kind === "category" ? <Folder size={17} /> : <Box size={17} />}
                  </span>
                  {slidePreview && cardHeading}
                  {scoreBadge(descriptionFace)}
                  {occurrence&&<MultiSortRepeat occurrence={occurrence} label={columnLabel(occurrence.key)} t={$tr} file={propertyTypes.get(occurrence.key.slice(2))==="file"} link={propertyTypes.get(occurrence.key.slice(2))==="link"} showValue={!fields.some(f=>f.key===occurrence.key)}/>}
                  <button
                    type="button"
                    className="card-face-indicator"
                    aria-label={$tr(messages.flipCard) + name}
                    aria-pressed={descriptionFace}
                    onClick={(event) => {
                      event.stopPropagation();
                      flip();
                    }}
                  >
                    <RotateCw size={14} />
                    <span>{$tr(descriptionFace ? messages.backFace : messages.frontFace)}</span>
                  </button>
                </div>
                {!slidePreview && cardHeading}
              </NodeDragHandle>
              <div
                key={`${tree?.id}:${n.id}:${descriptionFace}`}
                className={
                  (slidePreview ? "slide-card-scroll" : "grid-card-scroll") + " ui-scroll-region"
                }
                role="region"
                aria-label={name}
                tabIndex={0}
              >
                {faceContent}
              </div>
              <CardActionFooter
                node={n}
                name={name}
                branchCount={branchCount}
                onShowDetails={onShowDetails}
              />
            </>}
          </div>
        </div>
      ) : (
        <>
          {selection}
          {!staticDetails && imageFor([{ key: "image", showName: false, expression: "" }])}
          <div className="card-body">
            {!staticDetails && title}
            {!staticDetails && isMetaTree(tree) && <p className="muted">{["metaType","metaNodeCount","metaVisibility","metaUpdated"].flatMap(key=>{const value=cell(n,key);return value?[columnLabel(key)+": "+value]:[]}).join(" · ")}</p>}
            {!staticDetails && shortcutButton}
            {staticDetails && fullPropertyDetails()}
            {!staticDetails && description && (
              <p className="description">
                <bdi><RichTextValue text={description} doc={fieldRichText(n,"description",description)}/></bdi>
              </p>
            )}
            {!staticDetails && visibleProps.length > 0 && (
              <details
                onClick={(e) => e.stopPropagation()}
                open={inspector && !staticDetails ? showProps : true}
                onToggle={
                  inspector && !staticDetails
                    ? (e) => setShowProps(e.currentTarget.open)
                    : undefined
                }
              >
                <summary>
                  {$tr(isPropertyTree(tree) || tree?.id.startsWith("system-") ? messages.treeTypeProperties : messages.customProperties)}
                  <span>{visibleProps.length}</span>
                </summary>
                <PropertyList
                  node={n}
                  value={visibleProps}
                  types={propertyTypes}
                  definitions={fieldDefinitions}
                />
              </details>
            )}
            <div className="card-footer">
              <span className="muted">
                <CountLabel count={branchCount} label={$tr(messages.branches)} />
              </span>
              <NodeActions node={n} onShowDetails={onShowDetails} />
            </div>
          </div>
        </>
      )}
    </article>
  );
}
