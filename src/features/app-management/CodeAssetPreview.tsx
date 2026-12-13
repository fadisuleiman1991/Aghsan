"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from "pdfjs-dist";
import { messages as m } from "../../shared/i18n/translations";
import type { Translate } from "../../workspace/contracts";
import { codeFilePreview } from "./code-file-kind";

type Worksheet = { name:string; rows:string[][] };
const unavailable = (t:Translate) => <p role="status">{t(m.systemFileNoPreview)}</p>;

function PdfPreview({ file, name, t }:{file:Blob;name:string;t:Translate}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf,setPdf] = useState<PDFDocumentProxy>();
  const [page,setPage] = useState(1);
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    let cancelled=false;
    let task:PDFDocumentLoadingTask|undefined;
    void (async()=>{
      try {
        const [pdfjs,buffer]=await Promise.all([import("pdfjs-dist"),file.arrayBuffer()]);
        if(cancelled)return;
        pdfjs.GlobalWorkerOptions.workerSrc="/pdf/pdf.worker.min.mjs";
        task=pdfjs.getDocument({data:new Uint8Array(buffer),cMapUrl:"/pdf/cmaps/",cMapPacked:true,
          standardFontDataUrl:"/pdf/standard_fonts/",wasmUrl:"/pdf/wasm/"});
        const document=await task.promise;
        if(!cancelled)setPdf(document);
      } catch {if(!cancelled)setFailed(true);}
    })();
    return ()=>{cancelled=true;void task?.destroy().catch(()=>{});};
  },[file]);
  useEffect(()=>{
    if(!pdf || !canvas.current)return;
    const element=canvas.current;
    let cancelled=false, render:RenderTask|undefined;
    void (async()=>{
      try {
        const sheet=await pdf.getPage(page);
        if(cancelled)return;
        const size=sheet.getViewport({scale:1});
        const viewport=sheet.getViewport({scale:Math.min(1.7,1600/Math.max(size.width,size.height))});
        element.width=Math.ceil(viewport.width);
        element.height=Math.ceil(viewport.height);
        render=sheet.render({canvas:element,viewport});
        await render.promise;
      } catch {if(!cancelled)setFailed(true);}
    })();
    return ()=>{cancelled=true;render?.cancel();};
  },[pdf,page]);
  if(failed)return unavailable(t);
  return <div className="code-document-preview">
    {!pdf && <p role="status">{t(m.manageSourceLoading)}</p>}
    {pdf && <div className="inline code-pdf-pages">
      <button type="button" className="button" disabled={page<=1} onClick={()=>setPage(value=>value-1)}>{t(m.systemFilePreviousPage)}</button>
      <bdi dir="ltr" aria-live="polite">{page} / {pdf.numPages}</bdi>
      <button type="button" className="button" disabled={page>=pdf.numPages} onClick={()=>setPage(value=>value+1)}>{t(m.systemFileNextPage)}</button>
    </div>}
    <canvas hidden={!pdf} ref={canvas} role="img" aria-label={name+" · "+page}/>
  </div>;
}

function OfficePreview({ file, kind, t }:{file:Blob;kind:"word"|"sheet";t:Translate}) {
  const [data,setData] = useState<string|Worksheet[]>();
  const [failed,setFailed] = useState(false);
  const [sheet,setSheet] = useState(0);
  useEffect(()=>{
    let cancelled=false;
    void (async()=>{
      try {
        const [{boundedOfficePreview}, raw]=await Promise.all([import("./office-preview-archive"),file.arrayBuffer()]);
        if(cancelled)return;
        const buffer=boundedOfficePreview(raw,kind);
        if(kind==="word"){
          const mammoth=await import("mammoth");
          const {value}=await mammoth.extractRawText({arrayBuffer:buffer});
          if(!cancelled)setData(value.slice(0,200_000).trim());
        } else {
          const ExcelJS=(await import("exceljs")).default;
          const book=new ExcelJS.Workbook();
          await book.xlsx.load(buffer);
          const sheets=book.worksheets.filter(ws=>ws.state==="visible").slice(0,40).map(ws=>({
            name:ws.name,
            rows:Array.from({length:Math.min(ws.actualRowCount ? ws.rowCount : 0,100)},(_,r)=>
              Array.from({length:Math.min(ws.columnCount,25)},(_,c)=>ws.getCell(r+1,c+1).text.slice(0,4000))),
          }));
          if(!cancelled)setData(sheets);
        }
      } catch {if(!cancelled)setFailed(true);}
    })();
    return ()=>{cancelled=true;};
  },[file,kind]);
  if(failed)return unavailable(t);
  if(data===undefined)return <p role="status">{t(m.manageSourceLoading)}</p>;
  if(typeof data==="string")return <div className="code-document-preview">
    <p className="muted">{t(m.systemFileWordPreview)}</p>
    {data ? <div className="code-word-text">{data}</div> : <p>{t(m.manageSourceEmpty)}</p>}
  </div>;
  if(!data.length)return unavailable(t);
  const current=data[sheet] ?? data[0];
  return <div className="code-document-preview">
    <p className="muted">{t(m.systemFileSheetPreview)}</p>
    {data.length>1&&<div className="inline code-sheet-tabs">
      {data.map((entry,i)=><button key={i} type="button" className="button" aria-pressed={i===sheet} onClick={()=>setSheet(i)}><bdi>{entry.name}</bdi></button>)}
    </div>}
    <div className="code-sheet-scroll" tabIndex={0} role="region" aria-label={current.name}>
      <table aria-label={current.name}><tbody>
        {current.rows.map((row,i)=><tr key={i}><th scope="row">{i+1}</th>{row.map((cell,j)=><td key={j}><bdi>{cell}</bdi></td>)}</tr>)}
      </tbody></table>
    </div>
  </div>;
}

export default function CodeAssetPreview({ file, url, kind, name,t }:{
  file:Blob; url:string;kind:ReturnType<typeof codeFilePreview>["kind"];name:string;t:Translate;
}) {
  const [failed,setFailed]=useState(false);
  if(failed)return unavailable(t);
  if(kind==="image")return <img src={url} alt={name} className="code-image-preview" onError={()=>setFailed(true)}/>;
  if(kind==="video")return <video src={url} aria-label={name} controls playsInline onError={()=>setFailed(true)} className="code-image-preview"/>;
  if(kind==="audio")return <audio src={url} aria-label={name} controls onError={()=>setFailed(true)}/>;
  if(kind==="pdf")return <PdfPreview file={file} name={name} t={t}/>;
  if(kind==="word"||kind==="sheet")return <OfficePreview file={file} kind={kind} t={t}/>;
  return unavailable(t);
}
