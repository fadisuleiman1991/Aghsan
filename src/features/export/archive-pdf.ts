import type { Tree } from "../../domain/trees/model";
import { exportRows } from "./export-scope";
import { getLocale } from "../../shared/i18n/locales";
import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { formatNodeRich, exportTemplateFor,exportedLinkProperties,imageUrl,toTxt,type ExportSettings } from "./export-data";

import {richTextRuns,normalizeRichText,type RichText,type TextMark} from "../../domain/trees/rich-text";
import {measureDocumentPlan} from "./document-format-plan";
import {paginationSeparator} from "./document-pagination";
import {sliceRichText} from "../../domain/trees/rich-template";

const encoder = new TextEncoder();
const W = 595,
  H = 842,
  scale = 2;

export function pdfFromImages(pages: Uint8Array[], portableText?: string) {
  const segments: Uint8Array<ArrayBuffer>[] = [];
  const offsets = [0];
  let length = 0;
  const add = (data: string | Uint8Array) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : Uint8Array.from(data);
    segments.push(bytes);
    length += bytes.length;
  };
  function obj(id: number, header: string, stream?: Uint8Array) {
    offsets[id] = length;
    add(id + " 0 obj\n" + header);
    if (stream) {
      add("\nstream\n");
      add(stream);
      add("\nendstream");
    }
    add("\nendobj\n");
  }
  add("%PDF-1.4\n");
  const last = 3 + pages.length * 3;
  obj(
    1,
    "<< /Type /Catalog /Pages 2 0 R" +
      (portableText !== undefined
        ? " /Names << /EmbeddedFiles << /Names [(aghsan-tree.txt) " + last + " 0 R] >> >>"
        : "") +
      " >>",
  );
  obj(
    2,
    "<< /Type /Pages /Count " +
      pages.length +
      " /Kids [" +
      pages.map((_, i) => 3 + i * 3 + " 0 R").join(" ") +
      "] >>",
  );
  for (const [i, jpeg] of pages.entries()) {
    const id = 3 + i * 3,
      stream = encoder.encode("q " + W + " 0 0 " + H + " 0 0 cm /Im0 Do Q\n");
    obj(
      id,
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " +
        W +
        " " +
        H +
        "] /Resources << /XObject << /Im0 " +
        (id + 2) +
        " 0 R >> >> /Contents " +
        (id + 1) +
        " 0 R >>",
    );
    obj(id + 1, "<< /Length " + stream.length + " >>", stream);
    obj(
      id + 2,
      "<< /Type /XObject /Subtype /Image /Width " +
        W * scale +
        " /Height " +
        H * scale +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        jpeg.length +
        " >>",
      jpeg,
    );
  }
  if (portableText !== undefined) {
    const text = encoder.encode(portableText);
    obj(
      last,
      "<< /Type /Filespec /F (aghsan-tree.txt) /UF (aghsan-tree.txt) /EF << /F " +
        (last + 1) +
        " 0 R >> >>",
    );
    obj(
      last + 1,
      "<< /Type /EmbeddedFile /Subtype /text#2Fplain /Length " + text.length + " >>",
      text,
    );
  }
  const xref = length;
  add(
    "xref\n0 " +
      offsets.length +
      "\n0000000000 65535 f \n" +
      offsets
        .slice(1)
        .map((offset) => String(offset).padStart(10, "0") + " 00000 n \n")
        .join("") +
      "trailer\n<< /Size " +
      offsets.length +
      " /Root 1 0 R >>\nstartxref\n" +
      xref +
      "\n%%EOF\n",
  );
  return new Blob(segments, { type: "application/pdf" });
}

function wrapLine(text: string, width: number, ctx: CanvasRenderingContext2D) {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      if (!word) continue;
      const next = line ? line + " " + word : word;
      if (ctx.measureText(next).width <= width) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      if (ctx.measureText(word).width <= width) {
        line = word;
        continue;
      }
      for (const char of word) {
        if (line && ctx.measureText(line + char).width > width) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function createArchivePdf(tree: Tree, options: ExportSettings) {
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const paint = canvas.getContext("2d");
  if (!paint) throw Error(messages.couldNotCompleteTheOperation);
  const ctx = paint;
  ctx.scale(scale, scale);
  const pages: Uint8Array[] = [];
  const margin = options.compact ? 36 : 72;
  const columns = Math.max(1, Math.min(4, options.pageColumns));
  const gap = 18,
    width = (W - margin * 2 - gap * (columns - 1)) / columns;
  let col = 0,
    y = margin;
  const reset = () => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    ctx.direction = options.rtl ? "rtl" : "ltr";
    ctx.textAlign = options.rtl ? "right" : "left";
    ctx.textBaseline = "top";
    col = 0;
    y = margin;
  };
  const page = async () => {
    if (pages.length >= 160) throw Error(messages.libraryArchiveTooLarge);
    if (options.pageNumbers) {
      ctx.font = "10px Arial";
      ctx.textAlign = "center";
      ctx.fillStyle = "#333333";
      ctx.fillText(String(pages.length + 1), W / 2, H - 24);
    }
    const jpeg = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88),
    );
    if (!jpeg) throw Error(messages.couldNotCompleteTheOperation);
    pages.push(new Uint8Array(await jpeg.arrayBuffer()));
    reset();
  };
  const next = async () => {
    if (col + 1 < columns) {
      col++;
      y = margin;
    } else await page();
  };
  const x = (indent: number, imageWidth = 0) =>
    options.rtl
      ? W - margin - col * (width + gap) - indent - imageWidth
      : margin + col * (width + gap) + indent;
  async function text(value: string, size: number, bold: boolean, depth: number, full = false) {
    const indent = full ? 0 : Math.min(depth * 10, width / 3),
      font = (bold ? "bold " : "") + size + "px " + JSON.stringify(options.font) + ", sans-serif";
    ctx.font = font;
    for (const line of wrapLine(value, (full ? W - margin * 2 : width) - indent, ctx)) {
      if (y + size * 1.35 > H - margin) {
        if (full) await page();
        else await next();
      }
      ctx.font = font;
      ctx.fillStyle = bold ? options.headingColor || dataColors.wordHeading : options.color;
      ctx.fillText(line, x(indent), y);
      y += size * 1.4;
    }
  }
  async function rich(value:RichText,size:number,bold:boolean,depth:number,bullet:boolean){
    const indent=Math.min(depth*10,width/3),available=width-indent;
    const baseColor=bold?options.headingColor||dataColors.wordHeading:options.color;
    type Style=Omit<TextMark,"start"|"end">;
    type Piece={value:string;style:Style;width:number;size:number;};
    function font(style:Style){const px=style.size??size;return (style.italic?"italic ":"")+((style.bold??bold)?"bold ":"")+px+"px "+(style.font??JSON.stringify(options.font))+", sans-serif";}
    function piece(value:string,style:Style):Piece{ctx.font=font(style);return {value,style,width:ctx.measureText(value).width,size:style.size??size};}
    const doc=normalizeRichText(value,value.text);
    let offset=0;
    for(const [lineIndex,line] of value.text.split("\n").entries()){
      const start=offset;offset+=line.length+1;
      const segment=sliceRichText(doc,start,start+line.length)??{text:line,marks:[]};
      const runs=richTextRuns(segment);
      const alignment=runs.find(r=>r.style.align)?.style.align??"start";
      let pieces:Piece[]=[],used=0;
      async function flush(){
        const h=Math.max(size,...pieces.map(p=>p.size))*1.4;
        if(y+h>H-margin)await next();
        const extra=Math.max(0,available-used);
        let cursor=x(indent+(alignment==="center"?extra/2:alignment==="end"?extra:0));
        ctx.textAlign=options.rtl?"right":"left";
        for(const p of pieces){
          const left=options.rtl?cursor-p.width:cursor;
          if(p.style.background){ctx.fillStyle=p.style.background;ctx.fillRect(left,y,p.width,h);}
          ctx.font=font(p.style);ctx.fillStyle=p.style.color??baseColor;ctx.fillText(p.value,cursor,y);
          const decorate=(dy:number)=>ctx.fillRect(left,y+dy,p.width,Math.max(1,p.size/15));
          if(p.style.underline||p.style.href)decorate(p.size*1.1);
          if(p.style.strike)decorate(p.size*.62);
          cursor+=options.rtl?-p.width:p.width;
        }
        y+=h;pieces=[];used=0;
      }
      const source=lineIndex===0&&bullet?[{text:"• ",style:{}},...runs]:runs;
      for(const run of source){
        for(const token of run.text.match(/\S+|\s+/g)??[]){
          let p=piece(token,run.style);
          if(used+p.width>available&&pieces.length)await flush();
          if(p.width<=available){pieces.push(p);used+=p.width;continue;}
          // Very long words are broken only as necessary to stay within the column.
          let chunk="";
          for(const char of Array.from(token)){
            const candidate=piece(chunk+char,run.style);
            if(chunk&&candidate.width>available){p=piece(chunk,run.style);pieces.push(p);used+=p.width;await flush();chunk=char;}
            else chunk+=char;
          }
          if(chunk){p=piece(chunk,run.style);pieces.push(p);used+=p.width;}
        }
      }
      await flush();
    }
  }
  reset();
  await text(tree.name, options.size * 1.67, true, 0, true);
  y += options.size * 0.5;
  const nodes = exportRows(tree.nodes, options.orderedRows);
  if (options.toc && nodes.some((n) => n.node.kind === "category")) {
    await text(
      options.contentsTitle || getLocale(options.language).contentsTitle,
      options.size * 1.4,
      true,
      0,
      true,
    );
    for (const { node, depth } of nodes)
      if (node.kind === "category") await text(node.name, options.size, false, depth);
    await page();
  }
  const links=exportedLinkProperties(tree);
  const plan=measureDocumentPlan(tree,options,"archive",y-margin);
  const byId=new Map(nodes.map(({node})=>[node.id,node]));
  for (const { node, depth } of nodes) {
    if(plan?.omitted.has(node.id))continue;
    const planned=plan?.lines.get(node.id);
    if(planned?.before==="page")await page();
    else if(planned?.before==="column")await next();
    const category = node.kind === "category";
    const icon =
      options.imageMode === "icon" && node.image && /\{\{\s*image\s*\}\}/.test(exportTemplateFor(node,options).template);
    let doc=formatNodeRich(node,options,depth,window.location.origin,icon?"":undefined,undefined,options.savedExpressionContext,links);
    if(planned&&planned.ids.length>1){
      for(const id of planned.ids.slice(1)){
        const sibling=byId.get(id)!;
        const nextDoc=formatNodeRich(sibling,options,depth,window.location.origin,undefined,undefined,options.savedExpressionContext,links);
        const offset=doc.text.length+paginationSeparator.length;
        doc={text:doc.text+paginationSeparator+nextDoc.text,marks:[...doc.marks,...nextDoc.marks.map(m=>({...m,start:m.start+offset,end:m.end+offset}))]};
      }
    }
    if(category)y+=Math.max(3,options.size/3);
    const size=category?options.size+2:options.size;
    if(doc.marks.length)await rich(doc,size,category,depth,!category);
    else await text((category?"":"• ")+doc.text,size,category,depth);
    if (icon) {
      try {
        const url = imageUrl(node.image, window.location.origin);
        const result = await fetch(url);
        if (!result.ok || !result.headers.get("content-type")?.startsWith("image/")) continue;
        const bitmap = await createImageBitmap(await result.blob());
        if (y + 48 > H - margin) await next();
        const ratio = Math.min(48 / bitmap.width, 48 / bitmap.height);
        ctx.drawImage(
          bitmap,
          x(Math.min(depth * 10, width / 3), bitmap.width * ratio),
          y,
          bitmap.width * ratio,
          bitmap.height * ratio,
        );
        bitmap.close();
        y += 52;
      } catch {
        /* Same as print: unavailable images do not omit document text. */
      }
    }
  }
  await page();
  return pdfFromImages(pages, toTxt(tree, options, window.location.origin));
}
