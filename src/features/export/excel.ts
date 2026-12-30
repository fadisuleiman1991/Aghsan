import { nodeLevelName } from "../../domain/trees/node-levels";
import { orderedTaskStages, currentTaskStage, taskStageTitle } from "../../domain/trees/task-stages";
import { cleanCardFieldFormat, fieldTextListItems, type CardFieldTextFormat } from "../../domain/trees/card-faces";
import { validPropertyDate, propertyFileMediaId } from "../../domain/properties/typed-property-values";
import type { MultiOccurrenceRow } from "../tree-editor/multi-sort-occurrences";
import { clampColumnWidth, tableValueFormat } from "../tree-editor/table-columns";
import { resolveExcelColumns } from "./export-data";
import type { CellValue } from "exceljs";
import { librarySummaryLabels, isLibrarySummaryKey, librarySummaryValue } from "../../domain/meta/library-tree-metadata";
import {isMetaTree,libraryContentCounts} from "../../domain/meta/meta-tree";
import {validatedPropertyLink} from "../../domain/properties/link-property-value";
import { propertyValues } from "../../domain/properties/multiple-property-values";
import { findNodeProperty } from "../../domain/properties/localized-tree-properties";
import { nodeDepths, nodeDepthValue, nodePositions, nodePositionValue } from "../../domain/trees/tree-traversal";
import { isNodeCountColumn, nodeCountColumnLabels, nodeCounts, nodeCountValue } from "../../domain/trees/node-count-columns";
import { temporaryLevelColumn } from "../../domain/trees/presentation-columns";
import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { download } from "../../infrastructure/browser/download";
import { iconData } from "../../infrastructure/browser/export-image";
import type { ExportSettings as Options } from "./export-data";

import { translateText } from "../../shared/i18n/i18n";
import { getLocale, isLanguage } from "../../shared/i18n/locales";
import {
  definitionColumns,
  inferDefinitions,
} from "../../domain/properties/tree-properties";
import type { Node, Property, Tree } from "../../domain/trees/model";
import { isQuizColumn, quizColumnValue, quizColumnLabels } from "../../domain/trees/quiz-columns";
import {
  allowedParentRelationsColumn,
  childRelationsColumn,
  parentRelationColumn,
  relationCellText,
  relationTypeLabel,
} from "../../domain/trees/node-relations";
import { taskLabels, taskStatus } from "../../domain/trees/tasks";
import { baseTypes } from "../../domain/trees/model";
import { presentationExportRows } from "./export-scope";
import { imageUrl } from "./export-data";

function entries(props: Property[], prefix = ""): [string, string][] {
  return props.flatMap((p) => {
    const key = prefix ? prefix + " / " + p.name : p.name;
    return [[key, propertyValues(p).join(" · ")] as [string, string], ...entries(p.children, key)];
  });
}
const labels: Record<string, string> = {
  name: messages.name,
  [allowedParentRelationsColumn]: messages.allowedParentRelations,
  [childRelationsColumn]: messages.allowedChildRelations,
  [temporaryLevelColumn]: messages.directEntryTemporaryColumn,
  [parentRelationColumn]: messages.relationToParent,
  kind: messages.representation,
  depth: messages.depth,
  nodePosition: messages.nodePosition,
  description: messages.description,
  color: messages.color,
  image: messages.nodeAttachment,
  status: messages.taskStatusLabel,
  metaNodeCount: messages.libraryContentNodeCount,
  metaVisibility: messages.visibility,
  metaType: messages.type,
  ...librarySummaryLabels,
  ...quizColumnLabels,
  ...nodeCountColumnLabels,
};
function value(n: Node, k: string, t: (key: string) => string): string {
  if (isLibrarySummaryKey(k)) return librarySummaryValue(n,k);
  if (k === temporaryLevelColumn)
    return t(n.temporaryLevel ? messages.directEntryTemporaryStatus : messages.directEntryPermanentStatus);
  if (k === "kind") return t(n.kind === "category" ? messages.category : messages.item);
  if (k === "status") return t(taskLabels[taskStatus(n)]);
  if (k === "metaVisibility")
    return n.kind === "category"
      ? ""
      : t(
          n.metaVisibility === "public"
            ? messages.public
            : n.metaVisibility === "requestPublic"
              ? messages.awaitingAdministratorApproval
              : messages.private,
        );
  if (k === "metaType")
    return t(baseTypes.find((type) => type.id === n.metaType)?.name || n.metaType || "");
  if (isQuizColumn(k)) return quizColumnValue(n, k, undefined, undefined, t);
  if (k.startsWith("p:"))
    return (
      propertyValues(findNodeProperty(n.props,k.slice(2))).join(" · ") ||
      entries(n.props).find(([name]) => name === k.slice(2))?.[1] ||
      ""
    );
  return String((n as unknown as Record<string, unknown>)[k] ?? "");
}
type ExcelLayout=ReturnType<typeof resolveExcelColumns>;
export type ExcelPresentation={
  /** Browser-only ordered rows: no native hidden metadata or settings are added. */
  rows?:readonly MultiOccurrenceRow[];
  layout:ExcelLayout;
  label?(key:string):string|undefined;
  cell?(node:Node,key:string):string|undefined;
  type?(key:string):string|undefined;
  values?(node:Node,key:string):readonly string[]|undefined;
  appliesTo?(node:Node,key:string):boolean;
};
function excelWidth(pixels:number){return Math.max(1,Math.min(255,(pixels-5)/7));}
function displayWidth(value:string,size:number,bold?:boolean){
  // Excel's column width is measured in normal glyphs; CJK and emoji occupy two.
  return Math.max(...value.split(/\r?\n/).map(line=>Array.from(line).reduce((w,char)=>w+(/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uffef]|[\u{1f000}-\u{1ffff}]/u.test(char)?2:1),0)),0)*(size/11)*(bold?1.08:1)+2;
}
function cellText(value:CellValue){
  if(value instanceof Date)return value.toISOString();
  if(value&&typeof value==="object"&&"text" in value)return String(value.text);
  return value==null?"":String(value);
}
function formatDate(value:string):Date|undefined {
  if(!value||!validPropertyDate(value))return;
  const parsed=new Date((value.includes("T")?value:value+"T00:00")+":00Z");
  return Number.isNaN(parsed.getTime())?undefined:parsed;
}
function numeric(value:string){if(/^[-]?\d+(?:\.\d+)?$/.test(value)&&Number.isFinite(Number(value))&&value.replace(/[-.]/g,"").length<=15)return Number(value);}
function formatList(value:CellValue,format:CardFieldTextFormat|undefined,values?:readonly string[]):CellValue{
  if(!format?.listStyle||typeof value!=="string")return value;
  return fieldTextListItems(value,values).map((text,index)=>(format.listStyle==="number"?`${index+1}. `:"• ")+text).join("\n");
}
export async function createExcel(
  tree: Tree,
  columns: string[],
  sum: boolean,
  language = "ar",
  options?: Options,
  source: Tree = tree,
  messageOverrides?: Readonly<Record<string, string>>,
  fullTreeNodes: readonly Node[] = source.nodes,
  presentation?:ExcelPresentation,
) {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const direct=!!presentation?.rows;
  const layout=presentation?.layout??resolveExcelColumns(columns,columns,options?.excelColumns);
  columns=layout.ordered;
  const rtl=options?.documentLanguage?options.rtl:getLocale(language).direction==="rtl";
  const lang = isLanguage(language) ? language : "ar";
  const tr = (message: string) => messageOverrides?.[message] || translateText(message, lang);
  const sheet = workbook.addWorksheet(tr(messages.exportSheetName), {
    views: [
      {
        rightToLeft: rtl,
        state: "frozen",
        // Excel freezes the contiguous leading region. The exported layout
        // places pinned columns before free columns; no pins means no frozen column.
        xSplit: layout.pinned.length,
        ySplit: 1,
      },
    ],
  });
  const columnLabels = Object.fromEntries(
    Object.entries(labels).map(([key, title]) => [key, tr(title)]),
  );
  const propertyColumns = definitionColumns(
    tree.propertyDefinitions || inferDefinitions(tree.nodes),
  );
  if(!direct){
    const metadata = workbook.addWorksheet("_aghsan_schema", {state:"veryHidden"});
    metadata.getCell("A1").value="aghsan-property-schema-v1";
    const schemaJson=JSON.stringify(source.propertyDefinitions||inferDefinitions(source.nodes));
    for(let start=0,row=2;start<schemaJson.length;start+=30000,row++)metadata.getCell(row,1).value=schemaJson.slice(start,start+30000);
  }
  // XLSX limits strings to 32,767 characters. Keep original property values
  // (including multiple values) in numbered hidden continuation columns.
  const chunks=(text:string)=>{const result:string[]=[];for(let i=0;i<text.length;){
    let end=Math.min(text.length,i+30000);
    if(/^[\uDC00-\uDFFF]$/.test(text[end]??""))end--;
    result.push(text.slice(i,end));i=end;
  }return result;};
  const propertyChunks=new Map(direct?[]:source.nodes.map(n=>[n.id,chunks(JSON.stringify(n.props))]));
  const propertyChunkCount=Math.max(1,...Array.from(propertyChunks.values(),parts=>parts.length));
  const continuationColumns=Array.from({length:propertyChunkCount-1},(_,i)=>"__props"+(i+1));
  const glossaryPrefix = "__dataTranslations";
  const glossaryChunkLength = 30000;
  const originals = new Map(source.nodes.map((n) => [n.id, n]));
  const glossaries = new Map(
    (direct?[]:source.nodes).flatMap((node) =>
      node.dataTranslations?.length
        ? [[node.id, JSON.stringify(node.dataTranslations)] as const]
        : [],
    ),
  );
  const glossaryCount = Array.from(glossaries.values()).reduce(
    (count, value) => Math.max(count, Math.ceil(value.length / glossaryChunkLength)),
    0,
  );
  const glossaryColumns = Array.from(
    { length: glossaryCount },
    (_, index) => glossaryPrefix + index,
  );
  const internal = direct?[]:[
    "__id",
    "__parent",
    "__kind",
    "__name",
    "__description",
    "__color",
    "__image",
    "__props",
    ...continuationColumns,
    "__order",
    "__done",
    "__status",
    "__temporaryLevel",
    "__preserveSiblingOrder",
    "__quiz",
    "__quizPassMinimum",
    ...glossaryColumns,
  ];
  sheet.columns = [
    ...columns.map((k) => ({
      header:
        presentation?.label?.(k) || columnLabels[k] || propertyColumns.find((c) => c.key === k)?.label || k.replace(/^p:/, ""),
      key: k,
      width: layout.widths[k] ? excelWidth(clampColumnWidth(layout.widths[k])) : direct ? excelWidth(k==="name"?240:170) : k === "description" ? 48 : 28,
    })),
    ...internal.map((k) => ({ header: k, key: k, width: 20, hidden: true })),
  ];
  const relations = new Map(
    tree.relationTypes?.map((type) => [type.id, relationTypeLabel(type, language)]),
  );
  const depths = columns.includes("depth") ? nodeDepths(fullTreeNodes) : null;
  const positions = columns.includes("nodePosition") ? nodePositions(fullTreeNodes) : null;
  const counts = columns.some(isNodeCountColumn) ? nodeCounts(fullTreeNodes) : null;
  const libraryCounts=isMetaTree(source)&&columns.includes("metaNodeCount")?libraryContentCounts(fullTreeNodes):null;
  const taskStages=orderedTaskStages(tree.taskStages);
  const rows:readonly MultiOccurrenceRow[] = presentation?.rows??presentationExportRows(tree.nodes, options?.orderedRows, options?.wordItemsBeforeCategories===true);
  const propertyByKey=new Map(propertyColumns.map(c=>[c.key,c.definition]));
  const numericKeys=new Set<string>();
  rows.forEach(({ node: n, depth, occurrence }) => {
    const original = originals.get(n.id) || n;
    const row: Record<string,CellValue> = direct?{}:{
      __id: n.id,
      __parent: n.parentId || "",
      __kind: n.kind,
      __name: original.name,
      __description: original.description,
      __color: n.color,
      __image: n.image,
      __props:(propertyChunks.get(n.id)??chunks(JSON.stringify(original.props)))[0],
      __order: n.order,
      __done: !!n.done,
      __status: n.status ?? "",
      __temporaryLevel: n.temporaryLevel ?? "",
      __preserveSiblingOrder: n.preserveSiblingOrder ? "1" : "",
      __quiz: original.quiz ? JSON.stringify(original.quiz) : "",
      __quizPassMinimum: n.quizPassMinimum ?? "",
    };
    const parts=propertyChunks.get(n.id);
    if(!direct)continuationColumns.forEach((key,i)=>row[key]=parts?.[i+1]??"");
    const glossary = glossaries.get(n.id);
    // Avoid splitting UTF-16 surrogate pairs across cells in the XLSX archive.
    if (glossary) {
      let start = 0;
      glossaryColumns.forEach((key, index) => {
        let end = Math.min(glossary.length, (index + 1) * glossaryChunkLength);
        if (/^[\uDC00-\uDFFF]$/.test(glossary[end] ?? "")) end--;
        row[key] = glossary.slice(start, end);
        start = end;
      });
    }
    const cellFormats=new Map<string,CardFieldTextFormat|undefined>();
    columns.forEach((k) => {
      if(presentation?.appliesTo?.(n,k)===false){row[k]="";return;}
      const definition=propertyByKey.get(k);
      const values=definition?propertyValues(findNodeProperty(n.props,k.slice(2))):[];
      const projected=occurrence?.key===k?occurrence.display:presentation?.cell?.(n,k);
      const raw = k==="image" ? imageUrl(n.image,window.location.origin)
        : projected!==undefined?projected
        : libraryCounts&&k==="metaNodeCount"?String(libraryCounts.get(n.id)??"")
        : k==="depth"&&depths?nodeDepthValue(depths,n.id)
        : k==="nodePosition"&&positions?nodePositionValue(positions,n.id)
        : counts&&isNodeCountColumn(k)?nodeCountValue(counts,n.id,k)
        : k==="kind"?nodeLevelName(n,tree.nodeLevels,tr,options?.documentLanguage??language)
        : k==="status"? n.shortcutTo?"":taskStageTitle(currentTaskStage(n,taskStages),tr,options?.documentLanguage??language)
        : k===parentRelationColumn||k===allowedParentRelationsColumn||k===childRelationsColumn?relationCellText(n,k,relations,tr)
        : value(n,k,tr);
      let result:CellValue=raw.length>32767?chunks(raw)[0]+"…":raw;
      const type=definition?.type??presentation?.type?.(k)??(counts&&isNodeCountColumn(k)||k==="metaNodeCount"||k==="depth"?"number":undefined);
      if(type==="number"){
        const sourceValue=occurrence?.key===k?occurrence.value:values.length===1?values[0]:raw;
        const number=numeric(sourceValue);
        if(number!==undefined){result=number;numericKeys.add(k);}
      }else if(type==="date"&&((occurrence?.key===k)||values.length===1)){
        const date=formatDate(occurrence?.key===k?occurrence.value:values[0]);
        if(date)result=date;
      }
      if(k==="image"&&raw&&options?.imageMode!=="icon")result={text:raw,hyperlink:raw};
      if(definition?.type==="link"){
        const links=(occurrence?.key===k?[occurrence.value]:values).map(validatedPropertyLink).filter((link):link is NonNullable<typeof link>=>!!link);
        result=links.length===1?{text:links[0].label,hyperlink:links[0].href}:links.map(link=>link.label===link.href?link.href:link.label+" ("+link.href+")").join("\n");
      }
      if(definition?.type==="file"){
        const files=(occurrence?.key===k?[occurrence.value]:values).filter(propertyFileMediaId).map(ref=>imageUrl(ref,window.location.origin));
        result=files.length===1?{text:files[0],hyperlink:files[0]}:files.join("\n");
      }
      const format=tableValueFormat(layout.formats[k],k,type,raw);
      cellFormats.set(k,format);
      row[k]=formatList(result,format,occurrence?.key===k?[occurrence.display]:presentation?.values?.(n,k)??(definition?.multiple?values:undefined));
    });
    const output=sheet.addRow(row);
    columns.forEach((k,index)=>{
      const value=output.getCell(index+1);
      const format=cellFormats.get(k)??cleanCardFieldFormat(layout.formats[k]);
      if(value.value instanceof Date){
        const typed=propertyByKey.get(k);
        const sourceValue=occurrence?.key===k?occurrence.value:typed?propertyValues(findNodeProperty(n.props,k.slice(2)))[0]:"";
        value.numFmt=sourceValue?.includes("T")?"yyyy-mm-dd hh:mm":"yyyy-mm-dd";
      }
      if(format){
        const explicit=cleanCardFieldFormat(layout.formats[k]);
        if(explicit)value.font={...(format.color?{color:{argb:"FF"+format.color.slice(1).toUpperCase()}}:{}),...(format.fontSize?{size:Math.round(format.fontSize*.75)}:{}),bold:format.bold,italic:format.italic,underline:format.underline,strike:format.strike};
        value.alignment={...value.alignment,...(explicit?{vertical:"top" as const,wrapText:true}:{}),
          ...(format.align?{horizontal:format.align==="center"?"center":(format.align==="start")===rtl?"right":"left"}:{})};
        if(format.lineSpacing){
          const lineCount=cellText(value.value).split(/\r?\n/).length;
          output.height=Math.max(output.height??0,lineCount*(format.fontSize?format.fontSize*.75:11)*1.3*format.lineSpacing);
        }
      }
      if(k==="nodePosition"){value.numFmt="@";value.alignment={...value.alignment,readingOrder:"ltr"};}
      if(direct&&k==="name"&&typeof value.value==="string"&&depth>0)value.alignment={...value.alignment,vertical:"top",indent:Math.min(depth,15)};
    });
  });
  if(columns.length)sheet.autoFilter={from:{row:1,column:1},to:{row:Math.max(1,rows.length+1),column:columns.length}};
  if(layout.fitContent)columns.forEach((k,index)=>{
    const col=sheet.getColumn(index+1),format=layout.formats[k];
    let widest=displayWidth(col.header as string||"",11,true);
    for(let i=2;i<=rows.length+1;i++){
      const v=sheet.getCell(i,index+1).value;
      widest=Math.max(widest,displayWidth(cellText(v),format?.fontSize?format.fontSize*.75:11,format?.bold));
    }
    col.width=Math.min(255,Math.max(5,widest));
  });
  if (options?.excelStyled !== false) {
    sheet.getRow(1).font = {
      bold: true,
      color: { argb: dataColors.excelHeadingText },
    };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: dataColors.excelHeadingFill },
    };
    sheet.getRow(1).height = 27;
    sheet.eachRow((row, idx) => {
      if (idx > 1) {
        columns.forEach((_,i)=>{const cell=row.getCell(i+1);cell.alignment={vertical:"top",wrapText:true,...cell.alignment};});
        if (idx % 2 === 0)
          row.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: dataColors.excelStripe },
          };
      }
    });
  }
  if (options?.imageMode === "icon" && columns.includes("image")) {
    const col = columns.indexOf("image");
    for (let i = 0; i < rows.length; i++) {
      const n = rows[i].node;
      if (!n.image||presentation?.appliesTo?.(n,"image")===false) continue;
      let png;
      try{png=await iconData(n.image);}
      catch(error){
        if(!direct)throw error;
        const href=imageUrl(n.image,window.location.origin);
        sheet.getCell(i+2,col+1).value={text:href,hyperlink:href};
        continue;
      }
      const id = workbook.addImage({
        buffer: png.data as any,
        extension: "png",
      });
      sheet.getCell(i + 2, col + 1).value = "";
      sheet.addImage(id, {
        tl: { col, row: i + 1 },
        ext: { width: 48, height: 48 },
      });
      sheet.getRow(i + 2).height = Math.max(40,sheet.getRow(i+2).height??0);
    }
  }
  if (sum && rows.length) {
    const total = sheet.addRow({});
    columns.forEach((k, i) => {
      const vals=Array.from({length:rows.length},(_,index)=>sheet.getCell(index+2,i+1).value).filter(v=>v!==null&&v!==undefined&&v!=="");
      if (numericKeys.has(k)&&vals.length&&vals.every((v):v is number=>typeof v==="number")) {
        const col = sheet.getColumn(i + 1).letter;
        const cell=total.getCell(i+1);
        cell.value = {
          formula: `SUM(${col}2:${col}${rows.length + 1})`,
          result: vals.reduce((s, v) => s + v, 0),
        };
        const align=tableValueFormat(layout.formats[k],k,"number")?.align;
        cell.alignment={...cell.alignment,horizontal:align==="center"?"center":(align==="start")===rtl?"right":"left"};
      }
    });
    total.font = { bold: true };
    const totalLabelColumn=columns.findIndex((_,index)=>!total.getCell(index+1).value);
    if(totalLabelColumn>=0)total.getCell(totalLabelColumn+1).value=tr(messages.exportTotal);
    // When every selected column is numeric, retain the native summary marker
    // in the hidden canonical name slot; do not overwrite a numeric formula.
    if(!direct)total.getCell("__name").value=translateText(messages.exportTotal,"en");
  }
  const data = await workbook.xlsx.writeBuffer();
  return new Blob([data as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
export async function exportExcel(...args: Parameters<typeof createExcel>) {
  download(await createExcel(...args), args[0].name + ".xlsx");
}
