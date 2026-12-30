/** Rich formatting is a sidecar to ordinary text. Searching, translation,
 * sorting and older clients continue to receive the original plain value. */
export type TextMark = {
  start: number; end: number;
  bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean;
  color?: string; background?: string; size?: number;
  font?: "sans-serif"|"serif"|"monospace";
  align?: "start"|"center"|"end"|"justify";
  href?: string|null;
};
export type RichText = { text: string; marks: TextMark[] };
const flags = ["bold","italic","underline","strike"] as const;
export function safeTextLink(value:unknown):string|undefined {
  if(typeof value!=="string"||value.length>2048||/[\u0000-\u0020\u007f]/.test(value))return;
  try {const u=new URL(value);if((u.protocol==="https:"||u.protocol==="http:")&&u.hostname&&!u.username&&!u.password)return u.href;} catch {}
}
export function normalizeRichText(input:unknown,text:string):RichText|undefined {
  if(!input||typeof input!=="object"||typeof text!=="string"||!text)return;
  const raw=input as RichText;
  if(raw.text!==text||!Array.isArray(raw.marks)||raw.marks.length>500)return;
  const marks:TextMark[]=[];
  for(const entry of raw.marks){
    if(!entry||!Number.isInteger(entry.start)||!Number.isInteger(entry.end)||entry.start<0||entry.end>text.length||entry.start>=entry.end)continue;
    const mark:TextMark={start:entry.start,end:entry.end};
    for(const k of flags)if(typeof entry[k]==="boolean")mark[k]=entry[k];
    for(const k of ["color","background"] as const)if(typeof entry[k]==="string"&&/^#[a-f0-9]{6}$/i.test(entry[k]!))mark[k]=entry[k];
    if(typeof entry.size==="number"&&Number.isFinite(entry.size)&&entry.size>=8&&entry.size<=72)mark.size=entry.size;
    if(entry.font&&["sans-serif","serif","monospace"].includes(entry.font))mark.font=entry.font;
    if(entry.align&&["start","center","end","justify"].includes(entry.align))mark.align=entry.align;
    if(entry.href===null)mark.href=null;
    else {const link=safeTextLink(entry.href);if(link)mark.href=link;}
    if(Object.keys(mark).length>2)marks.push(mark);
  }
  return marks.length?{text,marks}:undefined;
}
export function normalizeRichValues(input:unknown,values:readonly string[]):RichText[]|undefined {
  if(!Array.isArray(input)||input.length>100)return;
  const docs=values.flatMap(value=>{
    const candidates=input.filter(d=>d&&typeof d==="object"&&d.text===value);
    const doc=normalizeRichText(candidates.at(-1),value);return doc?[doc]:[];
  });
  return docs.length?docs:undefined;
}
/** Edits keep marks on unchanged characters and inherit marks when typing
 * within a formatted range. No stale link survives on unrelated text. */
export function editRichText(doc:RichText,newText:string):RichText {
  const old=doc.text;
  let left=0;while(left<old.length&&left<newText.length&&old[left]===newText[left])left++;
  let right=0;while(right<old.length-left&&right<newText.length-left&&old[old.length-1-right]===newText[newText.length-1-right])right++;
  const oldEnd=old.length-right,newEnd=newText.length-right,delta=newEnd-oldEnd;
  const marks=doc.marks.flatMap(m=>{
    if(m.end<=left)return [m];
    if(m.start>=oldEnd)return [{...m,start:m.start+delta,end:m.end+delta}];
    if(m.start<left&&m.end>oldEnd)return [{...m,end:m.end+delta}];
    const parts:TextMark[]=[];
    if(m.start<left)parts.push({...m,end:left});
    if(m.end>oldEnd)parts.push({...m,start:newEnd,end:m.end+delta});
    return parts;
  });
  return {text:newText,marks};
}
export function applyTextMark(doc:RichText,start:number,end:number,style:Omit<TextMark,"start"|"end">):RichText {
  if(start>=end)return doc;
  // Flatten the current effective runs outside the change to keep bounded data.
  const next={text:doc.text,marks:[...doc.marks,{start,end,...style}]};
  return {text:doc.text,marks:richTextRuns(next).flatMap(({start,end,style})=>Object.keys(style).length?[{start,end,...style}]:[])};
}
export function richTextRuns(doc:RichText) {
  const boundaries=[...new Set([0,doc.text.length,...doc.marks.flatMap(m=>[m.start,m.end])])].sort((a,b)=>a-b);
  return boundaries.slice(0,-1).map((start,i)=>{
    const end=boundaries[i+1];const style:Omit<TextMark,"start"|"end">={};
    for(const m of doc.marks)if(m.start<=start&&m.end>=end){const {start:_s,end:_e,...rest}=m;Object.assign(style,rest);}
    return {start,end,text:doc.text.slice(start,end),style};
  });
}
export function clearTextMarks(doc:RichText,start:number,end:number):RichText {
  return {...doc,marks:doc.marks.flatMap(m=>m.end<=start||m.start>=end?[m]:[
    ...(m.start<start?[{...m,end:start}]:[]),...(m.end>end?[{...m,start:end}]:[])
  ])};
}
export function combineRichValues(docs:readonly RichText[]|undefined,values:readonly string[],separator=" · "):RichText|undefined {
  if(!docs?.length)return;
  let index=0;
  const marks:TextMark[]=[];
  for(const value of values){
    const doc=normalizeRichText(docs.find(d=>d.text===value),value);
    if(doc)marks.push(...doc.marks.map(m=>({...m,start:m.start+index,end:m.end+index})));
    index+=value.length+separator.length;
  }
  return normalizeRichText({text:values.join(separator),marks},values.join(separator));
}
