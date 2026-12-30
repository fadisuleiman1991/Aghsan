import type {Node,Property} from "../trees/model";

/** Local civil calendar values: a date, or that date plus optional HH:mm. Never timezone-shift. */
export function validPropertyDate(value: string) {
  if (value === "") return true;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value);
  if (!m) return false;
  const [,y,mo,d,h,min] = m;
  const year=Number(y), month=Number(mo), day=Number(d);
  const leap=year%4===0&&(year%100!==0||year%400===0);
  const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  return year>0&&month>=1&&month<=12&&day>=1&&day<=days[month-1]&&(!h||(Number(h)<24&&Number(min)<60));
}
export function propertyDateValue(value:string, language:string) {
  if (!value || !validPropertyDate(value)) return value;
  const [date,time]=value.split("T");
  const parsed=new Date(date+"T"+(time||"00:00")+":00Z");
  try {return new Intl.DateTimeFormat(language,{timeZone:"UTC",calendar:"gregory",year:"numeric",month:"2-digit",day:"2-digit",...(time?{hour:"2-digit",minute:"2-digit",hourCycle:"h23"}:{})}).format(parsed);}
  catch{return value;}
}
/** Only the existing same-origin authenticated media reference is accepted. */
export const propertyFileMediaId=(value:string)=>/^\/api\/media\?id=([a-f0-9-]{36})$/.exec(value)?.[1];
export const validPropertyFile=(value:string)=>!value||!!propertyFileMediaId(value);

function propertyRefs(props:readonly Property[]|undefined) {
  const ids:string[]=[];
  for(const p of props??[]) {
    // All values are checked, including the legacy primary field, so neither
    // storage nor a forged array can bypass media ownership or archive checks.
    for(const value of [p.value,...(p.values??[])]) {
      const id=propertyFileMediaId(value);
      if(id)ids.push(id);
    }
    ids.push(...propertyRefs(p.children));
  }
  return ids;
}
export function propertyMediaIds(nodes:readonly Pick<Node,"props">[]) {
  return [...new Set(nodes.flatMap(n=>propertyRefs(n.props)))];
}
export function treeMediaIds(nodes:readonly {image:string;props?:Property[]}[]) {
  return [...new Set(nodes.flatMap(n=>[propertyFileMediaId(n.image),...propertyRefs(n.props)].filter((id):id is string=>!!id)))];
}
export function remapTreeMedia<T extends {image:string;props?:Property[]}>(node:T,ids:ReadonlyMap<string,string>):T {
  function replace(value:string){const id=propertyFileMediaId(value);return id&&ids.has(id)?"/api/media?id="+ids.get(id):value;}
  function props(values:Property[]):Property[]{return values.map(p=>({...p,value:replace(p.value),...(p.values!==undefined?{values:p.values.map(replace)}:{}),children:props(p.children)}));}
  return {...node,image:replace(node.image),...(node.props?{props:props(node.props)}:{})};
}
