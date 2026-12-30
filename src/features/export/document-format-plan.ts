import type { Tree, Node } from "../../domain/trees/model";
import { levelIdFor } from "../../domain/trees/node-levels";
import { richTextRuns, type RichText } from "../../domain/trees/rich-text";
import { formatNodeRich, exportedLinkProperties, exportTemplateFor, type ExportSettings } from "./export-data";
import { exportRows, presentationExportRows } from "./export-scope";
import { planDocumentColumns, paginationSeparator, type PaginationRow } from "./document-pagination";

/** Points for Word/archive PDF, CSS pixels for browser PDF. No measurements
 * from the application's screen card geometry: measure exported text. */
export type DocumentLayoutKind = "word" | "print" | "archive";
export const headingFactors = [1.67,1.5,1.33,1.17,1.08,1,.92,.83,.75] as const;
export type DocumentPlan = {
  columns: { rows: {node:Node;depth:number}[]; height:number }[][];
  lines: Map<string,{ ids:string[]; before:"page"|"column"|undefined; height:number }>;
  omitted: Set<string>;
  capacity: number;
  firstCapacity: number;
};
export function documentGeometry(o: ExportSettings, kind:DocumentLayoutKind) {
  const scale=kind==="print"?96/72:1;
  const margins=(o.compact?36:72)*scale;
  const width=210/25.4*72*scale-2*margins-(kind==="print"?16:0);
  const height=297/25.4*72*scale-2*margins;
  const count=o.pageColumns;
  return { scale, width:(width-(count-1)*18*scale)/count, height, count };
}
export function printDepthIndent(node:Node, depth:number, byId:ReadonlyMap<string,Node>, ordered:boolean) {
  if(ordered)return 12*Math.min(depth,20)+(node.kind==="category"?0:18);
  let indent=node.kind==="category"?0:18;
  let parent=node.parentId;
  let remaining=depth;
  while(parent && remaining-->0){
    const ancestor=byId.get(parent);
    if(!ancestor)break;
    if(ancestor.kind!=="category")indent+=18;
    parent=ancestor.parentId;
  }
  return indent;
}
function styleFont(o:ExportSettings, kind:DocumentLayoutKind, depth:number, heading:boolean) {
  const index=Math.min(depth,8);
  const f=kind==="archive"?(heading?(o.size+2):o.size):
    heading?o.size*headingFactors[Math.min(depth,kind==="print"?5:8)]:o.size;
  const size=kind==="word"?Math.max(8,Math.round(f*2)/2):f;
  return {
    size, bold:heading&&(kind!=="word"||index<3), italic:heading&&kind==="word"&&[3,6,8].includes(index)
  };
}
export function measureDocumentPlan(tree:Tree,o:ExportSettings,kind:DocumentLayoutKind,firstUsed=0, measuredHeights?:ReadonlyMap<string,number>,initialColumnSizes?:readonly number[]):DocumentPlan|undefined {
  if(o.balanceDocumentColumns!==true || !Number.isInteger(o.pageColumns) || o.pageColumns<1 || o.pageColumns>4 ||
    !Number.isFinite(o.size)||o.size<8||o.size>32)return;
  // Browser canvas is the available local text shaping engine. When it cannot
  // reliably predict line/paragraph geometry (embedded media, explicit line
  // alignment, ambiguous rich wrapping, shortcuts/bookmarks or unavailable font metrics),
  // retain native pagination for the entire document rather than risk overflow.
  const ctx=typeof document==="undefined"?null:document.createElement("canvas").getContext?.("2d");
  if(!ctx)return;
  const rows=kind!=="archive"?presentationExportRows(tree.nodes,o.orderedRows,o.wordItemsBeforeCategories===true):exportRows(tree.nodes,o.orderedRows);
  const byId=new Map(tree.nodes.map(n=>[n.id,n]));
  const parents=new Set(tree.nodes.flatMap(n=>n.parentId?[n.parentId]:[]));
  const links=exportedLinkProperties(tree);
  const origin=window.location.origin;
  const geometry=documentGeometry(o,kind);
  // A small fixed safety reserve protects against fractional font metrics
  // and differing Word font implementations. Keep Word paragraphs in
  // their native line spacing; leave room for the existing paragraph mark.
  const capacity=kind==="print"&&measuredHeights?Math.floor(geometry.height):Math.floor(geometry.height*(kind==="word"?.96:.98));
  const firstCapacity=firstUsed?Math.floor(capacity-firstUsed):capacity;
  if(firstCapacity<=0)return;
  const metrics:PaginationRow[]=[];
  let firstHeading=true;
  const font=(size:number,bold:boolean,italic:boolean,family:string) =>
    (italic?"italic ":"")+(bold?"bold ":"")+size+"px "+family+", sans-serif";
  ctx.direction=o.rtl?"rtl":"ltr";
  const family=JSON.stringify(o.font);
  ctx.font=font(o.size*geometry.scale,false,false,family);
  const separatorWidth=ctx.measureText(paginationSeparator).width*1.04;
  for(const {node,depth} of rows){
    if(node.shortcutTo || depth>100 || (o.imageMode==="icon"&&node.image&&/\{\{\s*image\s*\}\}/.test(exportTemplateFor(node,o).template)))return;
    const doc:RichText=formatNodeRich(node,o,depth,origin,undefined,undefined,o.savedExpressionContext,links);
    if(!doc.text.trim()||/[\r\n\t\u2028\u2029]/.test(doc.text)||doc.marks.some(m=>m.align||m.href||m.size||m.font))return;
    const heading=node.kind==="category";
    const style=styleFont(o,kind,depth,heading);
    const fontSize=style.size*geometry.scale;
    let width=0, measuredLine=0;
    for(const run of richTextRuns(doc)){
      ctx.font=font(fontSize,run.style.bold??style.bold,run.style.italic??style.italic,family);
      const textMetric=ctx.measureText(run.text);
      width+=textMetric.width;
      const fontHeight=textMetric.fontBoundingBoxAscent+textMetric.fontBoundingBoxDescent;
      if(Number.isFinite(fontHeight)&&fontHeight>0)measuredLine=Math.max(measuredLine,fontHeight);
    }
    const indentation=kind==="word"?(heading?0:12*(Math.min(depth,8)+1)):
      kind==="print"?printDepthIndent(node,depth,byId,!!o.orderedRows):Math.min(depth*10,geometry.width/3)+(heading?0:o.size);
    // Word hanging bullets and browser list padding are included in the
    // available width; reserve a few pixels for glyph rounding.
    const available=geometry.width-indentation-(kind==="word"?8:4);
    width*=1.04;
    if(available<=0)return;
    let lineCount=1;
    if(width>available){
      // A plain wrapped row remains a non-mergeable, measured block. Use
      // conservative whole-word widths, not character counts. Rich wrapped
      // rows or unbreakable overwide words fall back to the native exporter.
      if(doc.marks.length)return;
      ctx.font=font(fontSize,style.bold,style.italic,family);
      let line="";
      for(const token of doc.text.split(/ +/)){
        const trial=line?line+" "+token:token;
        if(ctx.measureText(token).width*1.04>available)return;
        if(line&&ctx.measureText(trial).width*1.04>available){lineCount++;line=token;}
        else line=trial;
      }
    }
    const lineHeight=kind==="word"?Math.ceil(((measuredLine||style.size*1.25)+.3)*20)/20:fontSize*1.4;
    const predictedHeight=lineHeight*lineCount+(kind==="word"?5+(heading&&!firstHeading?12:0):
      kind==="print"?(heading?(firstHeading?6:18):0):
      (heading?Math.max(3,o.size/3):0));
    const height=measuredHeights?.get(node.id)??predictedHeight;
    if(heading)firstHeading=false;
    metrics.push({id:node.id,parent:node.parentId,depth,level:levelIdFor(node),leaf:!parents.has(node.id),heading,height,width,available,
      mergeable:o.allowDocumentItemMerging!==false&&lineCount===1&&!heading&&!parents.has(node.id)&&!node.shortcutTo&&doc.marks.length<=30&&!(node.image&&/\{\{\s*image\s*\}\}/.test(exportTemplateFor(node,o).template))});
  }
  const plan=planDocumentColumns(metrics,capacity,separatorWidth,firstCapacity,initialColumnSizes,o.pageColumns);
  if(!plan?.changed)return;
  const index=new Map(rows.map(row=>[row.node.id,row]));
  const omitted=new Set<string>();
  const lines:DocumentPlan["lines"]=new Map();
  const columns=plan.columns.map((column,i)=>column.map((line,j)=>{
    const ids=line.rows.map(row=>row.id);
    for(const id of ids.slice(1))omitted.add(id);
    lines.set(ids[0],{ids,before:j===0&&i!==0?(i%geometry.count===0?"page":"column"):undefined,
      height:line.height});
    return {rows:ids.map(id=>index.get(id)!),height:line.height};
  }));
  return {columns,lines,omitted,capacity,firstCapacity};
}
