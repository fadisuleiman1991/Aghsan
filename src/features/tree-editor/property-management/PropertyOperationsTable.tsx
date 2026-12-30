"use client";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { isChoiceFilter } from "../../../domain/filtering/filtering";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { propertyRowKey, propertyViewNames } from "../../../domain/properties/property-tree";
import type { Node } from "../../../domain/trees/model";
import type { PresentationField } from "../../../domain/trees/presentation-columns";
import { defaultRule } from "../../../domain/filtering/filtering";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";
import { usePreferences } from "../../preferences/preferences";
import { useSavedState } from "../../preferences/settings-store";
import { cardFacesPreferenceKey, cardFacesWithSharedExpressions, defaultCardFacesForTree,
  hasPreviousQuizPreset, linkedCardView, normalizeSharedCardExpressions, studioFace,
  updateCardFacesForView, updateCardFieldFormat, type CardFacesSettings, type CardFieldTextFormat } from "../../../domain/trees/card-faces";
import FieldTextControls from "../components/FieldTextControls";
import { useTreeColumns } from "../hooks/useTreeColumns";
import { useTableColumns } from "../hooks/useTableColumns";
import { useTableSorting } from "../hooks/useTableSorting";
import { useTreeFilterSession } from "../hooks/useTreeFilterSession";
import { propertyFaceVariants, propertyPresentationFieldDisabled, stagePropertyOperation } from "./property-view-projection";
import PropertyViewTableCell from "./PropertyViewTableCell";
import ColumnSortControl from "../components/table/ColumnSortControl";
import ColumnFilterOptions from "../components/table/ColumnFilterOptions";
import { FilterValueInput } from "../components/toolbar/FilterControl";

export { propertyOperationColumnGroups, propertyOperationColumnKeys, propertyOperationColumnLabel } from "./property-operation-columns";
import { propertyOperationColumnGroups } from "./property-operation-columns";
import { FilterJoinButton } from "../components/table/ColumnFilterJoin";

type SourceFilter = {
  field: PresentationField;
  name: string;
  rule: ReturnType<typeof defaultRule>;
  onChange: (rule: ReturnType<typeof defaultRule>) => void;
  sort: ReturnType<ReturnType<typeof useTableSorting>["sortForColumn"]>;
  sortCount: number;
  first: boolean;
};
type SourceTextFormat = { value?: CardFieldTextFormat; disabled: boolean; change: (format: CardFieldTextFormat | undefined) => void };
type SourceOperations = { filter: (key:string)=>SourceFilter|undefined; textFormat: (row:Node, column:string)=>SourceTextFormat|undefined };
const SourceFilterContext = createContext<SourceOperations | null>(null);

/** Build once per source tree, never once per property row. */
export function PropertyOperationsProvider({ children }: { children: ReactNode }) {
  const { propertySource: source, filterSession, preferences, types, user, canEdit, busy, $tr } = useWorkspace();
  const { activeLanguage, dataDictionary, answerDictionaries } = usePreferences();
  const localSession = useTreeFilterSession();
  const state = (filterSession ?? localSession).forTree(source?.id);
  const fields = useTreeColumns({
    tree: source, types, view: "table", viewerId: user?.id ?? null,
    language: activeLanguage, dataDictionary, answerDictionaries, $tr,
    settingsReady: preferences.ready, settingsOwner: preferences.owner,
    hasNodeShortcuts: !!source?.nodes.some(n => !!n.shortcutTo),
    shortcutMode: "all", shortcutTarget: node => source?.nodes.find(n=>n.id===node.shortcutTo),
  });
  const { sortForColumn, pinnedCount } = useTableSorting(source?.id, state.sort, state.setSort);
  const sourceColumns = useTableColumns(fields.tableSettingsKeys,
    (user?.id ?? "guest") + ":" + (source?.id ?? "none"),
    fields.keys.includes("status") ? ["status"] : []);
  const quiz = types.find(t=>t.id===source?.type)?.semantics==="quiz";
  const [cards, setCards] = useSavedState<CardFacesSettings>(cardFacesPreferenceKey(source?.id),defaultCardFacesForTree(quiz,isMetaTree(source)));
  const available = new Set(fields.keys);
  const first = sourceColumns.filterOrder.find(key => available.has(key));
  const get = (key: string): SourceFilter | undefined => {
    if (!available.has(key)) return undefined;
    const field = fields.fieldInfo(key);
    return {
      field, name: fields.label(key),
      rule: state.filters[key] ?? defaultRule(field.type),
      onChange: rule => state.setFilters(previous => ({ ...previous, [key]: rule })),
      sort: sortForColumn(key, isChoiceFilter(field.type) && !field.swatches),
      sortCount: pinnedCount,
      first: key === first,
    };
  };
  // These are the source tree's real presentation preferences, never the
  // typography of the operations-table controls themselves.
  function textFormat(row:Node,column:string):SourceTextFormat|undefined {
    const key=propertyRowKey(row);
    if(!source || !key) return undefined;
    const locked=!canEdit||busy;
    if(column==="ops:table"){
      if(!fields.tableSettingsKeys.includes(key)) return undefined;
      const visible=row.props.find(p=>p.id===propertyOperationColumnGroups[0].ids[0])?.value==="yes";
      const disabled=locked||!visible;
      return {value:sourceColumns.formats[key],disabled,change:format=>{if(!disabled)sourceColumns.setFormat(key,format);}};
    }
    const variant=propertyFaceVariants.find(v=>column==="ops:"+v.view+":"+v.side);
    if(!variant || key==="name") return undefined; // title has a separate toggle and no field text style
    const saved=cardFacesWithSharedExpressions(cards,variant.view);
    const face=quiz&&hasPreviousQuizPreset(saved)?defaultCardFacesForTree(true):saved;
    const field=face[variant.side].find(f=>f.key===key);
    const linked=linkedCardView(cards);
    const visible=row.props.find(p=>p.id===variant.visible)?.value==="yes";
    const disabled=locked||!visible||!!(linked&&linked!==variant.view)||studioFace(face.studio?.[variant.side]).enabled;
    return {value:field?.format,disabled,change:format=>{
      if(disabled)return;
      setCards(old=>updateCardFacesForView(normalizeSharedCardExpressions(old),variant.view,current=>{
        const layout=quiz&&hasPreviousQuizPreset(current)?defaultCardFacesForTree(true):current;
        // Visibility can be staged before Save. Retain style on an initially
        // hidden field; the property-tree save controls its actual visibility.
        const items=layout[variant.side];
        const rows=items.some(f=>f.key===key)?items:format?[...items,{key,showName:false,expression:"",hidden:true}]:items;
        return {...layout,...(quiz?{quizLayout:"classic" as const}:{}),[variant.side]:updateCardFieldFormat(rows,key,format)};
      }));
    }};
  }
  return <SourceFilterContext.Provider value={{filter:get,textFormat}}>{children}</SourceFilterContext.Provider>;
}

function PropertyOrderControl({ node, id, onUpdate }: { node: Node; id: string; onUpdate:(id:string,value:string)=>boolean }) {
  const { tree, propertySource, canEdit, busy, preferences, types, $tr } = useWorkspace();
  const value = node.props.find(p => p.id === id)?.value ?? "";
  const [draft, setDraft] = useState(value);
  useEffect(()=>setDraft(value),[value]);
  const quiz = types.find(t=>t.id===propertySource?.type)?.semantics === "quiz";
  const disabled = !tree || !propertySource || !canEdit || busy ||
    propertyPresentationFieldDisabled(propertySource, node, preferences.values, quiz, id);
  const name = $tr(propertyViewNames[id]);
  function apply() {
    if (disabled || draft === value) return;
    const order = Number(draft);
    if (!Number.isInteger(order) || order < 1) { setDraft(value); return; }
    if (!onUpdate(id,String(order)))
      setDraft(value);
  }
  return <input className="property-view-order" type="number" step={1} min={1}
    aria-label={name + " · " + node.name} title={name} disabled={disabled}
    value={draft} onChange={event=>setDraft(event.target.value)} onBlur={apply}
    onKeyDown={event=>{ if(event.key==="Enter"&&!event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.blur();} }}
  />;
}

export function PropertyOperationsCell({ node, column }: { node: Node; column: string }) {
  const sourceOperations = useContext(SourceFilterContext);
  const { tree, propertySource, preferences, types, commit, setError, $tr } = useWorkspace();
  const update = (id: string,value: string) => {
    if (!tree || !propertySource) return false;
    try {
      return commit(stagePropertyOperation(tree,propertySource,preferences.values,
        types.find(t=>t.id===propertySource.type)?.semantics==="quiz",
        typeof matchMedia==="function"&&matchMedia("(max-width: 760px)").matches,node.id,id,value));
    } catch (error) {
      setError((error as Error).message); return false;
    }
  };
  const key = propertyRowKey(node);
  const group = propertyOperationColumnGroups.find(g=>g.key===column);
  if (!key || !group) return <span aria-hidden="true">—</span>;
  const typography=sourceOperations?.textFormat(node,column);
  if (group.ids.length) return (
    <div className="property-operations-cell property-operations-presentation" role="group" aria-label={$tr(group.label)+" · "+node.name}>
      {group.ids.slice(0,2).map(id=><PropertyViewTableCell key={id} node={node} column={"p:"+id} onUpdate={update} />)}
      <PropertyOrderControl node={node} id={group.ids[2]} onUpdate={update} />
      {typography&&<FieldTextControls compact name={$tr(group.label)+" · "+node.name}
        value={typography.value} disabled={typography.disabled} change={typography.change}/> }
    </div>
  );
  const source = sourceOperations?.filter(key);
  if (!source) return <span aria-hidden="true">—</span>;
  return column === "ops:filter" ? <div className="property-operations-cell property-operations-filter" role="group" aria-label={$tr(group.label)+" · "+source.name}>
    <div className="column-filter">
      <FilterValueInput rule={source.rule} {...source.field} valueOrder={source.sort.valueOrder}
        label={$tr(messages.filter)+source.name} onChange={source.onChange}/>
      {!isChoiceFilter(source.field.type) && <ColumnFilterOptions rule={source.rule} {...source.field}
        label={source.name} onChange={source.onChange}/>}
      <FilterJoinButton hidden={source.first} label={source.name} rule={source.rule} onChange={source.onChange} />
    </div>
  </div> : <div className="property-operations-cell property-operations-sort" role="group" aria-label={$tr(group.label)+" · "+source.name}>
      <ColumnSortControl label={source.name} criterion={source.sort.criterion} priority={source.sort.priority}
        count={source.sortCount} onClick={source.sort.cycle} onReorder={source.sort.reorder} onCancel={source.sort.cancel}/>
  </div>;
}
