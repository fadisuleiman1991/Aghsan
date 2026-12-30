"use client";
import type { ExportSettings } from "../export-data";
import type { CardFieldTextFormat } from "../../../domain/trees/card-faces";
import {
  type TableColumns, normalizeColumns, normalizeColumnWidths, columnRegions,
  bulkColumnVisibility, bulkColumnPinning, moveColumn, toggleColumn, updateColumnFormat,
} from "../../tree-editor/table-columns";
import TableSettingsPanel, { type ColumnSettingsSurface, type TableSettingsMode } from "../../tree-editor/components/table/TableSettingsPanel";
import type { PropertyFieldChoice, PropertyFieldGroup } from "../../tree-editor/property-field-tree";

type Selection = {
  keys:string[]; label:(key:string)=>string;
  groups:PropertyFieldGroup<PropertyFieldChoice>[];
  options:ExportSettings; change:(options:ExportSettings)=>void;
  selected:string[]; changeSelected:(keys:string[])=>void;
  mode:"excel"|"data";
};

/** Independent file settings use the very same table layout operations. Legacy
 * export-column selections remain meaningful even before a layout is saved. */
export function exportColumnState(options:ExportSettings, keys:string[], selected:string[]):TableColumns {
  // This intersection keeps the adapter usable independently of the persistence layer.
  const layout=(options as ExportSettings&{excelColumns?:TableColumns}).excelColumns;
  return normalizeColumns(layout??{
    pinned:[],hidden:keys.filter(key=>!selected.includes(key)),
    pinnedOrder:keys,freeOrder:[...selected,...keys.filter(key=>!selected.includes(key))],
  }, keys, [], ["depth","nodePosition"]);
}

function surfaceFor({keys,label,groups,options,change,selected,changeSelected,mode}:Selection):ColumnSettingsSurface {
  const dataOnly=mode==="data";
  const customKeys=keys.filter(k=>k.startsWith("p:"));
  const state=dataOnly?normalizeColumns({
    pinned:[],hidden:keys.filter(k=>!options.fields.includes(k)&&!(k.startsWith("p:")&&options.fields.includes("props"))),
    pinnedOrder:keys,freeOrder:keys,
  },keys):exportColumnState(options,keys,selected);
  const all=columnRegions({...state,hidden:[]},keys,false);
  const regions=columnRegions(state,keys,false);
  const persist=(next:TableColumns)=>{
    const layout={...options,excelColumns:next};
    change(layout);
    const visible=columnRegions(next,keys,false);
    // Keep old preference schema consumers and direct ordinary export checks
    // synchronized; state is based on the new table layout when one exists.
    changeSelected([...visible.pinned,...visible.free]);
  };
  function dataVisibility(members:readonly string[], visible:boolean) {
    // "props" means full schema and all values in legacy structured exports.
    // Turning off one property expands it to explicit p: keys first.
    let fields = options.fields;
    if(!visible && members.some(k=>k.startsWith("p:")) && fields.includes("props"))
      fields = [...fields.filter(k=>k!=="props"), ...customKeys];
    if(visible && members.includes("props"))
      fields=[...fields.filter(k=>!k.startsWith("p:")),"props"];
    else if(visible)
      fields=[...fields,...members.filter(k=>!k.startsWith("p:")||!fields.includes("props"))];
    else
      fields=fields.filter(k=>!members.includes(k));
    change({...options,fields:[...new Set(fields)]});
  }
  const visible=(members:readonly string[],on:boolean)=>dataOnly?dataVisibility(members,on):persist(bulkColumnVisibility(state,members,[],on));
  const noop=()=>{};
  return {keys,label,groups,dataOnly,columns:{
    ...regions,pinnedKeys:all.pinned,hidden:state.hidden,filterOrder:[...all.pinned,...all.free],
    required:[],widths:state.widths??{},formats:state.formats??{},ordered:[...regions.pinned,...regions.free],
    fitContent:!!state.fitContent,simpleHeader:false,operationsTable:false,
    setFormat:(key:string,format:CardFieldTextFormat|undefined)=>persist(updateColumnFormat(state,key,format)),
    setOperationsTable:noop,setSimpleHeader:noop,
    setFitContent:fitContent=>persist({...state,fitContent}),
    setWidths:widths=>persist({...state,fitContent:false,widths:normalizeColumnWidths(widths)}),
    resetWidths:()=>persist({...state,fitContent:false,widths:{}}),
    toggleVisibility:key=>visible([key],state.hidden.includes(key)),
    setVisibilityFor:visible,
    togglePin:key=>persist(toggleColumn(state,key,keys,false)),
    setPinningFor:(members,pinned)=>persist(bulkColumnPinning(state,members,false,pinned)),
    move:(source,target)=>persist(moveColumn(state,source,target,keys,false)),
  }};
}

export default function ExportColumnSettings({section,...selection}:Selection&{section:Exclude<TableSettingsMode,"filter">}) {
  return <TableSettingsPanel mode={section} surface={surfaceFor(selection)}/>;
}
