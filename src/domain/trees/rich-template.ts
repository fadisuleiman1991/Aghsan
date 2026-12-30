import {normalizeRichText,type RichText,type TextMark} from "./rich-text";

/** Source offsets are retained so formatting on a reference follows its result,
 * rather than drifting onto unrelated characters when the result changes. */
export function richTemplateParts(source:string) {
  const parts:{start:number;end:number;text:string;field?:string}[]=[];
  let pos=0;
  for(const match of source.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)){
    const start=match.index??0,end=start+match[0].length;
    if(pos<start)parts.push({start:pos,end:start,text:source.slice(pos,start)});
    parts.push({start,end,text:match[0],field:match[1].trim()});pos=end;
  }
  if(pos<source.length)parts.push({start:pos,end:source.length,text:source.slice(pos)});
  return parts;
}
export function sliceRichText(doc:RichText|undefined,start:number,end:number):RichText|undefined {
  if(!doc)return;
  const text=doc.text.slice(start,end);
  return normalizeRichText({text,marks:doc.marks.filter(m=>m.end>start&&m.start<end).map(m=>({...m,start:Math.max(m.start,start)-start,end:Math.min(m.end,end)-start}))},text);
}
export function projectRichTemplate(source:string,doc:RichText|undefined,resolve:(field:string,token:string)=>string):RichText {
  const valid=normalizeRichText(doc,source),marks:TextMark[]=[];
  let text="";
  const parts=richTemplateParts(source).map(part=>{
    const value=part.field===undefined?part.text:resolve(part.field,part.text);
    const outStart=text.length;text+=value;
    return {...part,outStart,outEnd:text.length};
  });
  // Each source mark maps to one contiguous output range. A mark that touches
  // a reference applies to its entire value. This retains mark precedence and
  // never multiplies a 500-mark input into thousands of per-token ranges.
  function partAt(index:number){
    let lo=0,hi=parts.length-1;
    while(lo<=hi){const mid=(lo+hi)>>1,part=parts[mid];if(index<part.start)hi=mid-1;else if(index>=part.end)lo=mid+1;else return part;}
  }
  for(const mark of valid?.marks??[]){
    const first=partAt(mark.start),last=partAt(mark.end-1);
    if(!first||!last)continue;
    const start=first.field===undefined?first.outStart+mark.start-first.start:first.outStart;
    const end=last.field===undefined?last.outStart+mark.end-last.start:last.outEnd;
    if(start<end)marks.push({...mark,start,end});
  }
  return {text,marks};
}
