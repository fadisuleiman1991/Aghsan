import { openPrintWindow } from "../../infrastructure/browser/printing";

export type PrintViewMode = "tree"|"grid"|"slides";
export type PrintFace = "front"|"back";
export const printFaces = (current:PrintFace,both:boolean):PrintFace[] =>
  both ? ["front","back"] : [current];
export const printColumnCount = (value:number) =>
  Number.isInteger(value) ? Math.min(8,Math.max(1,value)) : 1;

export type PrintCardGeometry={width:number;height:number;gap:number;screenColumns:number};
const mm=(value:number)=>value*96/25.4;
const pageWidth=mm(186),pageHeight=mm(273);
/** Retain the source card's layout width/height, then zoom the complete
 * card (text, image, padding and border) by one common factor. */
export function captureCardGeometry(mode:PrintViewMode,screenColumns:number):PrintCardGeometry{
  const columns=mode==="slides"?1:printColumnCount(screenColumns);
  const card=document.querySelector<HTMLElement>(".canvas-scroll .node-card[data-card-face]");
  const grid=card?.closest<HTMLElement>(".grid-view")??document.querySelector<HTMLElement>(".canvas-scroll .grid-view");
  const rect=card?.getBoundingClientRect();
  const rem=Number.parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
  const width=rect?.width&&rect.width>1?rect.width:280;
  const gap=grid?Number.parseFloat(getComputedStyle(grid).columnGap):rem;
  // Slides print with the grid's one-card geometry, but their own face settings.
  const gridHeight=Math.min(22*rem,Math.max(8.5*rem,width*6/5));
  const height=mode==="grid"&&rect?.height&&rect.height>1?rect.height:gridHeight;
  return {width,height,gap:Number.isFinite(gap)?gap:rem,screenColumns:columns};
}
export function printCardScale(geometry:PrintCardGeometry,columns:number,mode:PrintViewMode){
  const n=mode==="slides"?1:printColumnCount(columns);
  const base=pageWidth/(geometry.width*n+geometry.gap*(n-1));
  // Paired slide faces have a common scale and one portrait page. A normal
  // grid card may likewise be reduced if its footprint exceeds a page.
  return Math.min(base,mode==="slides"?pageHeight/(2*geometry.height+geometry.gap):pageHeight/geometry.height);
}
export function configurePrintCardGeometry(root:HTMLElement,geometry:PrintCardGeometry,columns:number,mode:PrintViewMode){
  const scale=printCardScale(geometry,columns,mode);
  const n=mode==="slides"?1:printColumnCount(columns);
  root.style.setProperty("--print-card-width",geometry.width+"px");
  root.style.setProperty("--print-card-height",geometry.height+"px");
  root.style.setProperty("--print-card-scale",String(scale));
  root.style.setProperty("--print-card-gap",geometry.gap*scale+"px");
  root.style.setProperty("--print-column-width",geometry.width*scale+"px");
  root.style.setProperty("--print-columns",String(n));
  root.style.setProperty("--print-screen-columns",String(geometry.screenColumns));
}

// Reuse the actual card styles. Make the existing scroll region expand only
// when necessary; keep the screen footprint and all native media proportions.
export const directViewPrintCss = `
@page{size:A4;margin:12mm}
html,body{height:auto!important;min-height:0!important;overflow:visible!important;margin:0!important;padding:0!important}
html{print-color-adjust:exact;-webkit-print-color-adjust:exact}
.direct-print{box-sizing:border-box;width:186mm;max-width:none;margin:auto;padding:0}
.direct-print *{animation:none!important;transition:none!important}
.direct-print :is(.outline,.outline-row){height:auto!important;max-height:none!important;overflow:visible!important}
.direct-print .print-grid-rows{display:grid!important;grid-template-columns:repeat(var(--print-columns),var(--print-column-width));align-items:start;justify-content:center;gap:var(--print-card-gap);width:100%;margin:0;padding:0;--ui-grid-card-count:var(--print-screen-columns)}
.direct-print .print-grid-rows>.node-card{box-sizing:border-box;inline-size:var(--print-card-width)!important;block-size:auto!important;min-block-size:var(--print-card-height)!important;max-block-size:none!important;aspect-ratio:auto!important;zoom:var(--print-card-scale);transform:none!important;break-inside:avoid;overflow:visible!important;display:flex!important;flex-direction:column;position:relative}
.direct-print .print-grid-rows>.node-card[data-card-studio-active]{block-size:var(--print-card-height)!important;overflow:hidden!important}
.direct-print .node-card .card-fixed-faces{grid-template-rows:auto;min-block-size:0;overflow:visible}
.direct-print .node-card .card-live-face{min-block-size:0;overflow:visible}
.direct-print .node-card:not([data-card-studio-active]) .grid-card-scroll{flex:1 0 auto;min-block-size:0;block-size:auto;max-block-size:none;overflow:visible!important}
.direct-print .card-face-content :is(p,span,bdi),.direct-print .card-title :is(h3,bdi),.direct-print .node-name,.direct-print .description{overflow-wrap:anywhere;white-space:pre-wrap!important;text-overflow:clip!important;max-height:none!important;-webkit-line-clamp:unset!important;overflow:visible!important}
.direct-print :is(.card-selection,.node-selection,.branch-movement-trigger,.node-buttons,.card-action-footer,.card-footer,.card-face-indicator,.studio-media-actions,.task-check,.shortcut-original-icon){display:none!important}
.direct-print .outline-row{break-inside:avoid;align-items:center}
.direct-print .outline-row .node-name{display:block!important;text-align:start}
.direct-print button:disabled{opacity:1!important;cursor:default!important;color:inherit}
.direct-print .studio-media-title{white-space:normal!important;text-overflow:clip;overflow:visible}
.direct-print .print-slide-page{display:block!important;break-after:page;min-width:0;max-width:100%}
.direct-print .print-slide-page:last-child{break-after:auto}
.direct-print .print-slide-page .print-grid-rows{grid-template-columns:var(--print-column-width);--ui-grid-card-count:1}
.direct-print :is(.print-page-overflow,.print-grid-rows>.node-card.print-page-overflow){break-inside:auto!important}
.direct-print .print-attachment-fallback{display:block;padding:var(--ui-space-8);overflow-wrap:anywhere}
`;

export function openDirectPrintWindow(mode:PrintViewMode,title:string) {
  const popup=openPrintWindow();
  if(!popup)return null;
  const doc=popup.document;
  doc.open();
  doc.write("<!doctype html><html><head><meta charset='utf-8'></head><body></body></html>");
  doc.close();
  doc.title=title;
  for(const name of ["lang","dir","data-theme","data-locale-base","class"]){
    const value=document.documentElement.getAttribute(name);
    if(value!==null)doc.documentElement.setAttribute(name,value);
  }
  doc.body.className=document.body.className;
  doc.documentElement.style.fontSize=getComputedStyle(document.documentElement).fontSize;
  const base=doc.createElement("base");base.href=document.baseURI;doc.head.appendChild(base);
  const cssReady:Promise<unknown>[]=[];
  for(const original of document.querySelectorAll<HTMLStyleElement|HTMLLinkElement>("style,link[rel=stylesheet]")){
    const copy=doc.importNode(original,true);
    if(copy.tagName==="LINK") {
      cssReady.push(new Promise<void>(resolve=>{copy.addEventListener("load",()=>resolve(),{once:true});copy.addEventListener("error",()=>resolve(),{once:true});}));
    }
    doc.head.appendChild(copy);
  }
  const sheet=doc.createElement("style");sheet.textContent=directViewPrintCss;doc.head.appendChild(sheet);
  const root=doc.createElement("main");root.className="direct-print";root.dataset.printMode=mode;root.inert=true;doc.body.appendChild(root);
  return {popup,root,cssReady};
}
export type DirectPrintWindow=NonNullable<ReturnType<typeof openDirectPrintWindow>>;
const withTimeout=(p:Promise<unknown>,ms:number)=>Promise.race([p,new Promise<void>(resolve=>setTimeout(resolve,ms))]);
/** An about:blank print window can lack the application's media session in
 * some browser/WebView configurations. Recover only same-origin images that
 * the viewer has already been authorized to render; inaccessible files stay
 * as a label. Never change authentication or include a storage URL. */
async function recoverPrintImage(img:HTMLImageElement){
  if(img.complete&&img.naturalWidth)return;
  try{
    const url=new URL(img.getAttribute("src")||"",document.baseURI);
    if(url.origin!==window.location.origin||!["http:","https:"].includes(url.protocol))return;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),3000);
    try{
      const response=await fetch(url.href,{credentials:"same-origin",signal:controller.signal});
      if(!response.ok||!response.headers.get("content-type")?.startsWith("image/"))return;
      const blob=await response.blob();
      if(blob.size>20*1024*1024)return;
      const data=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(blob);
      });
      // Only set the recovered source on the isolated print document's
      // image; no changes to the node or application's media reference.
      img.src=data;
      await withTimeout(img.decode().catch(()=>{}),1500);
    }finally{clearTimeout(timer);}
  }catch{/* preserve the visible attachment label */}
}
export async function finishDirectPrint({popup,root,cssReady}:DirectPrintWindow) {
  // Root stays connected while same-origin media metadata and thumbnails load.
  await withTimeout(Promise.all(cssReady),4000);
  const deadline=Date.now()+2500;
  while(root.querySelector("[data-print-media-pending]")&&!popup.closed&&Date.now()<deadline)
    await new Promise<void>(resolve=>setTimeout(resolve,100));
  for(const img of root.querySelectorAll("img"))img.loading="eager";
  await withTimeout(Promise.all(Array.from(root.querySelectorAll("img"),img=>img.decode().catch(()=>{}))),6000);
  if(popup.closed)return;
  const failed=Array.from(root.querySelectorAll("img")).filter(img=>!img.complete||!img.naturalWidth);
  // A bounded queue avoids flooding the service for large media-heavy trees.
  let index=0,recovering=true;
  await withTimeout(Promise.all(Array.from({length:Math.min(8,failed.length)},async()=>{
    while(recovering&&index<failed.length&&!popup.closed)await recoverPrintImage(failed[index++]);
  })),6000);
  recovering=false;
  if(popup.closed)return;
  const loadedImages=Array.from(root.querySelectorAll("img"),img=>img.complete&&img.naturalWidth>0);
  const staticRoot=root.cloneNode(true) as HTMLElement;
  popup.document.body.appendChild(staticRoot);
  staticRoot.inert=false;
  root.hidden=true;
  // PDF cannot play media. Preserve its visible name instead of a blank
  // player, never export the raw storage URL or an alternate private field.
  for(const media of staticRoot.querySelectorAll("video,audio,iframe")){
    const name=media.getAttribute("aria-label")||media.getAttribute("title")||"▧";
    const fallback=popup.document.createElement("span");fallback.className="print-attachment-fallback";fallback.textContent=name;
    media.replaceWith(fallback);
  }
  const staticImages=Array.from(staticRoot.querySelectorAll("img"));
  for(const [index,img] of staticImages.entries()){
    if(!loadedImages[index]){
      const fallback=popup.document.createElement("span");fallback.className="print-attachment-fallback";fallback.textContent=img.alt||"▧";img.replaceWith(fallback);
    }
  }
  await withTimeout(Promise.all(staticImages.filter((_,index)=>loadedImages[index]).map(img=>img.decode().catch(()=>{}))),3000);
  if(popup.closed)return;
  await withTimeout(popup.document.fonts.ready,3000);
  // Preserve the card's exact reference width and vertical scale. If an
  // expanded long card exceeds an A4 page allow native flow, never clipping.
  for(const item of staticRoot.querySelectorAll<HTMLElement>(".print-grid-rows>.node-card")){
    if(item.getBoundingClientRect().height>pageHeight+.5)item.classList.add("print-page-overflow");
  }
  // Both faces share one scale and stack in one column. Fit ordinary pairs
  // onto one page; if text is exceptionally long retain readable proportions
  // and let the oversized content continue onto another page.
  for(const page of staticRoot.querySelectorAll<HTMLElement>(".print-slide-page")){
    const h=page.getBoundingClientRect().height;
    if(h>pageHeight){
      const scale=pageHeight/h;
      if(scale>=.65){
        const grid=page.querySelector<HTMLElement>(".print-grid-rows");
        if(grid){
          const style=popup.getComputedStyle(grid);
          for(const name of ["--print-card-scale","--print-card-gap","--print-column-width"]){
            const value=style.getPropertyValue(name).trim();
            grid.style.setProperty(name,String(Number.parseFloat(value)*scale)+(name==="--print-card-scale"?"":"px"));
          }
        }
      } else {
        page.classList.add("print-page-overflow");
        for(const card of page.querySelectorAll<HTMLElement>(".node-card"))
          if(card.getBoundingClientRect().height>pageHeight)card.classList.add("print-page-overflow");
      }
    }
  }
  // Disable all remaining interactions on the static print document, retaining
  // text and images inside buttons that are themselves visible data.
  for(const el of staticRoot.querySelectorAll("button,input,textarea,select,[contenteditable]")){
    if(el.tagName==="BUTTON")el.setAttribute("disabled","");
    else if(el.tagName!=="INPUT"||el.getAttribute("type")!=="checkbox")el.setAttribute("readonly","");
    el.removeAttribute("contenteditable");
  }
  popup.focus();
  popup.print();
}
