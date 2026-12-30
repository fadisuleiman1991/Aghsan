import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { getLocale } from "../../shared/i18n/locales";
import type { ExportSettings as Options } from "./export-data";

import type { Node, Tree } from "../../domain/trees/model";
import { children } from "../../domain/trees/model";
import { presentationExportRows } from "./export-scope";
import { formatNodeRich, exportTemplateFor, imageUrl, exportedLinkProperties } from "./export-data";
import {richTextRuns,normalizeRichText,safeTextLink} from "../../domain/trees/rich-text";
import {sliceRichText} from "../../domain/trees/rich-template";
import {measureDocumentPlan,printDepthIndent,documentGeometry,headingFactors} from "./document-format-plan";
import {paginationSeparator} from "./document-pagination";
import { openPrintWindow, printWhenImagesReady } from "../../infrastructure/browser/printing";

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
export function printTree(tree: Tree, o: Options, popup = openPrintWindow()) {
  if (!popup) throw Error(messages.allowPrintWindow);
  const linkProperties=exportedLinkProperties(tree);
  const nodeText = (n: Node, depth: number) => {
    const link = imageUrl(n.image, window.location.origin);
    const {template}=exportTemplateFor(n,o);
    const doc=formatNodeRich(n,o,depth,window.location.origin,o.imageMode==="icon"&&n.image?"":undefined,undefined,o.savedExpressionContext,linkProperties);
    const valid=normalizeRichText(doc,doc.text);
    const imageLink=o.imageMode==="link"?safeTextLink(link):undefined;
    function links(value:string){const plain=esc(value);return imageLink?plain.split(esc(imageLink)).join('<a href="'+esc(imageLink)+'">'+esc(imageLink)+'</a>'):plain;}
    let html=links(doc.text);
    if(valid){
      let offset=0;
      html=doc.text.split("\n").map(line=>{
        const start=offset;offset+=line.length+1;
        const segment=sliceRichText(valid,start,start+line.length)??{text:line,marks:[]};
        const runs=richTextRuns(segment);
        const align=runs.find(r=>r.style.align)?.style.align;
        const content=runs.map(({text,style})=>{
          const css=[style.bold!==undefined?"font-weight:"+(style.bold?"bold":"normal"):"",style.italic!==undefined?"font-style:"+(style.italic?"italic":"normal"):"",style.color?"color:"+style.color:"",style.background?"background-color:"+style.background:"",style.size?"font-size:"+style.size+"px":"",style.font?"font-family:"+style.font:"",style.underline!==undefined||style.strike!==undefined?"text-decoration:"+([style.underline?"underline":"",style.strike?"line-through":""].filter(Boolean).join(" ")||"none"):""].filter(Boolean).join(";");
          const inner=style.href?'<a href="'+esc(style.href)+'">'+esc(text)+'</a>':links(text);
          return css?'<span style="'+esc(css)+'">'+inner+'</span>':inner;
        }).join("");
        return align?'<span style="display:block;text-align:'+align+'">'+(content||"<br>")+'</span>':content;
      }).join("\n");
    }
    if (o.imageMode === "icon" && link && /\{\{\s*image\s*\}\}/.test(template))
      html += '<img src="' + esc(link) + '" alt="' + esc(n.name) + '"/>';
    return html;
  };
  const rows=presentationExportRows(tree.nodes,o.orderedRows,o.wordItemsBeforeCategories===true);
  const groupedSiblings=new Map<string|null,Node[]>();
  if(o.wordItemsBeforeCategories===true){
    for(const {node} of rows){
      const siblings=groupedSiblings.get(node.parentId)??[];
      siblings.push(node);groupedSiblings.set(node.parentId,siblings);
    }
  }
  const toc = o.toc
    ? '<nav class="toc-section"><h1 class="toc-title">' +
      esc(o.contentsTitle || getLocale(o.language).contentsTitle) +
      '</h1><div class="toc-entries">' +
      rows
        .filter(({ node }) => node.kind === "category")
        .map(
          ({ node, depth }) =>
            '<div style="padding-inline-start:' +
            depth * 12 +
            'px"><a href="#node-' +
            esc(node.id) +
            '">' +
            esc(node.name) +
            "</a></div>",
        )
        .join("") +
      "</div></nav>"
    : "";
  const byId=new Map(tree.nodes.map(n=>[n.id,n]));
  let firstContentHeading = true;
  let markLayout=false;
  const marker=(node:Node)=>markLayout?' data-layout-id="'+esc(node.id)+'"':"";
  const measuredText=(node:Node,depth:number)=>markLayout?'<span'+marker(node)+'>'+nodeText(node,depth)+'</span>':nodeText(node,depth);
  function plannedEntry(rows: {node:Node;depth:number}[], selfHeight:number, insertBreak=false) {
    const {node,depth}=rows[0];
    const heading=node.kind==="category";
    const indent=printDepthIndent(node,depth,byId,!!o.orderedRows);
    const text=rows.map(({node,depth})=>nodeText(node,depth)).join(esc(paginationSeparator));
    let html:string;
    if(heading){
      const level=Math.min(depth+1,6);
      html='<h'+level+(firstContentHeading?' class="first-content-heading"':'')+' id="node-'+esc(node.id)+'">'+text+'</h'+level+'>';
      firstContentHeading=false;
    }else html='<ul style="padding-inline-start:18px"><li>'+text+'</li></ul>';
    const outerIndent=heading?indent:Math.max(0,indent-18);
    return '<div class="planned-entry'+(insertBreak?' planned-column-break':'')+'" style="margin-inline-start:'+outerIndent+'px;min-height:'+selfHeight+'px">'+html+'</div>';
  }
  // Measure native pagination before altering the layout. Fixed-height
  // columns in the hidden, same-font document flow horizontally; their
  // positions provide the real original break boundaries.
  function actualLayout():{heights:Map<string,number>;sizes:number[]}|undefined {
    if(o.balanceDocumentColumns!==true||typeof document==="undefined"||!document.body?.appendChild)return;
    if(rows.length>12000||rows.some(({node})=>o.imageMode==="icon"&&node.image&&/\{\{\s*image\s*\}\}/.test(exportTemplateFor(node,o).template)))return;
    const element=document.createElement("div");
    if(!element.attachShadow)return;
    const geo=documentGeometry(o,"print"), gap=24, stride=geo.width+gap, height=Math.floor(geo.height);
    element.style.cssText="position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none";
    try{
      const shadow=element.attachShadow({mode:"closed"});
      const style=document.createElement("style");
      style.textContent=':host{font-family:'+JSON.stringify(o.font)+',sans-serif;font-size:'+o.size+'pt;line-height:1.4;white-space:pre-wrap;direction:'+(o.rtl?"rtl":"ltr")+'}'+
        '.measure{width:'+(geo.width*o.pageColumns+gap*(o.pageColumns-1))+'px;height:'+height+'px;column-count:'+o.pageColumns+';column-gap:'+gap+'px;column-fill:auto}'+
        'h1,h2,h3,h4,h5,h6{margin:12px 0 6px;font-weight:bold;break-after:avoid}.first-content-heading{margin-top:0!important}'+
        headingFactors.slice(0,6).map((f,i)=>'h'+(i+1)+'{font-size:'+o.size*f+'pt}').join('')+'ul{padding-inline-start:18px;margin:0}li{margin:0}img{width:48px;height:48px;object-fit:contain;vertical-align:middle}';
      const wrapper=document.createElement("main");
      wrapper.className="measure";
      firstContentHeading=true;markLayout=true;
      wrapper.innerHTML=o.orderedRows?orderedMarkup():render(null,0);
      firstContentHeading=true;markLayout=false;
      shadow.append(style,wrapper);
      document.body.appendChild(element);
      const rect=wrapper.getBoundingClientRect();
      const items=new Map(Array.from(wrapper.querySelectorAll<HTMLElement>("[data-layout-id]")).map(e=>[e.dataset.layoutId!,e]));
      if(items.size!==rows.length)return;
      const columnIndex=(b:DOMRect)=>Math.floor(((o.rtl?rect.right-b.right:b.left-rect.left)+.5)/stride);
      const measured=new Map<string,number>(),sizes:number[]=[];
      const columns:{id:string;top:number;bottom:number;line:number}[][]=[];
      for(const {node,depth} of rows){
        const e=items.get(node.id);if(!e)return;
        const boxes=Array.from(e.getClientRects()).filter(b=>b.height>0&&b.width>0);
        if(!boxes.length)return;
        const col=columnIndex(boxes[0]);
        if(col<0||col>columns.length||boxes.some(b=>columnIndex(b)!==col))return; // split node: use normal layout
        const top=Math.min(...boxes.map(b=>b.top))-rect.top;
        const bottom=Math.max(...boxes.map(b=>b.bottom))-rect.top;
        const font=node.kind==="category"?o.size*headingFactors[Math.min(depth,5)]:o.size;
        (columns[col]??=[]).push({id:node.id,top,bottom,line:font*96/72*1.4});
      }
      for(const column of columns){
        if(!column.length)return;
        sizes.push(column.length);
        for(let i=0;i<column.length;i++){
          const item=column[i],next=column[i+1];
          // Native text rectangles need not equal line boxes. Inter-row y
          // differences include existing paragraph margins and wrapping; for
          // the final row reserve the actual text extent or one full line.
          const h=next?next.top-item.top:Math.max(item.bottom-item.top,item.line);
          if(h<=0)return;
          measured.set(item.id,h+(i===0?Math.max(0,item.top):0));
        }
        // Inline glyph rectangles can extend a fraction beyond the line
        // box. Only absorb tiny rounding differences at the final line.
        const total=column.reduce((sum,item)=>sum+measured.get(item.id)!,0);
        if(total>height){
          if(total-height>2)return;
          const last=column.at(-1)!;
          measured.set(last.id,measured.get(last.id)!-(total-height));
        }
      }
      return {heights:measured,sizes};
    }catch{return;}
    finally{element.remove();firstContentHeading=true;markLayout=false;}
  }
  let plan:ReturnType<typeof measureDocumentPlan>;
  const plannedMarkup=()=>{
    if(!plan)return "";
    const pages:string[]=[];
    for(let i=0;i<plan.columns.length;i+=o.pageColumns){
      const cols=plan.columns.slice(i,i+o.pageColumns);
      const content=cols.map((column,c)=>'<section class="planned-column'+(c?' planned-column-break':'')+'">'+column.map(line=>plannedEntry(line.rows,line.height)).join("")+'</section>').join("");
      pages.push('<main class="planned-page'+(i?' planned-page-break':'')+'" style="--planned-columns:'+o.pageColumns+'">'+content+'</main>');
    }
    return pages.join("");
  };
  // Check the final physical columns in the browser as well as the pure
  // planner's invariants. A grid column cannot silently overflow into an
  // unprinted horizontal column. Absorb only extra measured spacing within
  // that same column to avoid a one-line spill caused by font rounding.
  function verifyPlannedLayout():boolean {
    if(!plan)return false;
    const element=document.createElement("div");
    if(!element.attachShadow)return true; // renderer-only test environment
    element.style.cssText="position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none";
    try{
      const geo=documentGeometry(o,"print");
      const shadow=element.attachShadow({mode:"closed"});
      const style=document.createElement("style");
      style.textContent=':host{font-family:'+JSON.stringify(o.font)+',sans-serif;font-size:'+o.size+'pt;line-height:1.4;white-space:pre-wrap;direction:'+(o.rtl?"rtl":"ltr")+'}'+
        '.measure{width:'+(geo.width*o.pageColumns+24*(o.pageColumns-1))+'px}.planned-page{display:grid;grid-template-columns:repeat(var(--planned-columns),minmax(0,1fr));gap:24px;align-items:start}.planned-column{min-width:0}.planned-entry{display:flow-root}h1,h2,h3,h4,h5,h6{margin:0;font-weight:bold}'+
        headingFactors.slice(0,6).map((f,i)=>'h'+(i+1)+'{font-size:'+o.size*f+'pt}').join('')+'ul{padding-inline-start:18px;margin:0}li{margin:0}';
      const wrapper=document.createElement("div");
      wrapper.className="measure";
      firstContentHeading=true;wrapper.innerHTML=plannedMarkup();firstContentHeading=true;
      shadow.append(style,wrapper);document.body.appendChild(element);
      const cols=Array.from(wrapper.querySelectorAll<HTMLElement>(".planned-column"));
      if(cols.length!==plan.columns.length)return false;
      for(let i=0;i<cols.length;i++){
        const entries=Array.from(cols[i].children) as HTMLElement[];
        const planned=plan.columns[i];
        if(entries.length!==planned.length)return false;
        // First read natural row heights; then preserve the original
        // allocated inter-row spacing except for a tiny excess at the end.
        entries.forEach(e=>e.style.minHeight="0");
        const natural=entries.map(e=>e.getBoundingClientRect().height);
        for(let j=0;j<entries.length;j++){
          if(planned[j].rows.length>1){
            const li=entries[j].querySelector("li");
            if(!li||li.getBoundingClientRect().height>o.size*96/72*1.4+1)return false;
          }
          if(entries[j].scrollWidth>entries[j].clientWidth+2)return false;
          if(natural[j]<=0)return false;
        }
        const target=natural.map((h,j)=>Math.max(h,planned[j].height));
        let excess=target.reduce((a,b)=>a+b,0)-(plan.capacity-2);
        // No reduction in actual text height, only optional inter-row
        // spacing. Never move or remove a node during this correction.
        if(excess>0){
          for(let j=target.length-1;j>=0&&excess>0;j--){
            const trim=Math.min(excess,target[j]-natural[j]);target[j]-=trim;excess-=trim;
          }
          if(excess>.1)return false;
        }
        planned.forEach((line,j)=>{line.height=target[j];});
        entries.forEach((e,j)=>e.style.minHeight=target[j]+"px");
        if(cols[i].getBoundingClientRect().height>plan.capacity-.5)return false;
      }
      return true;
    }catch{return false;}
    finally{element.remove();firstContentHeading=true;}
  }
  function render(parent: string | null, depth: number): string {
    const siblings = o.wordItemsBeforeCategories===true ? (groupedSiblings.get(parent)??[]) : children(tree.nodes, parent);
    let html = "";
    let list = false;
    for (const n of siblings) {
      if (n.kind === "category") {
        if (list) {
          html += "</ul>";
          list = false;
        }
        const level = Math.min(depth + 1, 6);
        html +=
          "<h" +
          level +
          (firstContentHeading ? ' class="first-content-heading"' : "") +
          ' id="node-' +
          esc(n.id) +
          '"'+marker(n)+'>' +
          nodeText(n, depth) +
          "</h" +
          level +
          ">";
        firstContentHeading = false;
        html += render(n.id, depth + 1);
      } else {
        if (!list) {
          html += "<ul>";
          list = true;
        }
        html += "<li>" + measuredText(n, depth) + render(n.id, depth + 1) + "</li>";
      }
    }
    return html + (list ? "</ul>" : "");
  }
  const orderedMarkup = () =>
    rows
      .map(({ node, depth }) => {
        const offset = ' style="margin-inline-start:' + Math.min(depth, 20) * 12 + 'px"';
        if (node.kind !== "category")
          return "<ul" + offset + "><li>" + measuredText(node, depth) + "</li></ul>";
        const level = Math.min(depth + 1, 6);
        const classname = firstContentHeading ? ' class="first-content-heading"' : "";
        firstContentHeading = false;
        return (
          "<h" +
          level +
          offset +
          classname +
          ' id="node-' +
          esc(node.id) +
          '"'+marker(node)+'>' +
          nodeText(node, depth) +
          "</h" +
          level +
          ">"
        );
      })
      .join("");
  const layout=actualLayout();
  // Missing genuine browser geometry is supported only by the pure
  // renderer test shim. Real ambiguous geometry falls back to native print.
  if(o.balanceDocumentColumns===true&&(layout||typeof document!=="undefined"&&!document.createElement("div").attachShadow))
    plan=measureDocumentPlan(tree,o,"print",0,layout?.heights,layout?.sizes);
  if(plan&&!verifyPlannedLayout())plan=undefined;
  popup.document.write(
    `<!doctype html><html lang="${esc(o.documentLanguage || o.language || "ar")}" dir="${o.rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(tree.name)}</title><style>@page{size:A4;margin:${o.compact ? "12.7mm" : "25.4mm"};${o.pageNumbers ? "@bottom-center{content:counter(page)}" : ""}}body{font-family:"${esc(o.font)}",sans-serif;font-size:${o.size}pt;color:${esc(o.color)};line-height:1.4}main{column-count:${o.pageColumns};column-gap:6.35mm}h1,h2,h3,h4,h5,h6{break-after:avoid;margin:12px 0 6px;font-size:${o.size + 2}pt}li{margin:0}ul{padding-inline-start:18px;margin:0}img{width:48px;height:48px;object-fit:contain;vertical-align:middle}nav{break-after:page}a{color:inherit}main{white-space:pre-wrap}.toc-entries{column-count:${o.pageColumns};column-gap:6.35mm}.toc-section a{text-decoration:none}.toc-title,.first-content-heading{margin-top:0!important}h1{font-size:${o.size * 1.67}pt}h2{font-size:${o.size * 1.5}pt}h3{font-size:${o.size * 1.33}pt}h4{font-size:${o.size * 1.17}pt}h5{font-size:${o.size * 1.08}pt}h6{font-size:${o.size}pt}h1,h2,h3,h4,h5,h6{color:${esc(o.headingColor || dataColors.wordHeading)}}h3,h6{color:${esc(o.headingColor || dataColors.wordHeadingDeep)}}.planned-page{display:grid;grid-template-columns:repeat(var(--planned-columns),minmax(0,1fr));gap:6.35mm;align-items:start;column-count:auto;break-inside:avoid}.planned-column{min-width:0;break-inside:avoid}body.aghsan-planned{margin-block:0}.planned-page-break{break-before:page}.planned-entry{display:flow-root;break-inside:avoid}.planned-entry h1,.planned-entry h2,.planned-entry h3,.planned-entry h4,.planned-entry h5,.planned-entry h6{margin:0!important}.planned-column-break{break-before:column}</style></head><body${plan?' class="aghsan-planned"':""}>${toc}${plan?plannedMarkup():`<main>${o.orderedRows ? orderedMarkup() : render(null, 0)}</main>`}</body></html>`,
  );
  printWhenImagesReady(popup);
}
