import type {Node} from "../../domain/trees/model";
import type {PropertyDefinition} from "../../domain/properties/tree-properties";
import {treeSortColumns} from "./sort-priority";
import type {TreeSort} from "./fixed-value-order";
export type MultiSortOccurrence={id:string;key:string;index:number;value:string;display:string;otherValues:string[];otherRawValues?:string[]};
export type MultiOccurrenceRow={node:Node;depth:number;parentId?:string|null;occurrence?:MultiSortOccurrence;primary?:boolean};
export type MultiSortValue={value:string;display:string};
export type CompareOccurrences=(a:Node,b:Node,aOccurrence?:MultiSortOccurrence,bOccurrence?:MultiSortOccurrence)=>number;
/** First applicable multi-valued sort key repeats rows; no Cartesian product. */
export function multiSortKey(sort:TreeSort|null,definitions:ReadonlyMap<string,PropertyDefinition>) {
 return treeSortColumns(sort).find(({key})=>key.startsWith("p:")&&definitions.get(key.slice(2))?.multiple)?.key;
}
export function nodeOccurrences(node:Node,key:string|undefined,values:(node:Node,key:string)=>readonly MultiSortValue[]):{node:Node;occurrence?:MultiSortOccurrence}[] {
 if(!key)return [{node}];
 const list=values(node,key);
 return list.length<2?[{node}]:list.map((entry,index)=>({
  node,occurrence:{id:JSON.stringify([node.id,key,index]),key,index,value:entry.value,display:entry.display,
   get otherValues(){return list.filter((_,i)=>i!==index).map(v=>v.display)},
   get otherRawValues(){return list.filter((_,i)=>i!==index).map(v=>v.value)}}
 }));
}
/** View-only projection. Canonical rows and IDs stay unchanged. */
export function projectMultiSortRows(rows:readonly MultiOccurrenceRow[],key:string|undefined,
 values:(node:Node,key:string)=>readonly MultiSortValue[],compare:CompareOccurrences|undefined,
 preserveHierarchy=false):MultiOccurrenceRow[] {
 if(!key)return rows as MultiOccurrenceRow[];
 const occurrences=rows.flatMap(row=>nodeOccurrences(row.node,key,values).map(({occurrence})=>({...row,occurrence})));
 if(preserveHierarchy||!compare)return occurrences;
 return occurrences.sort((a,b)=>compare(a.node,b.node,a.occurrence,b.occurrence));
}
/** Sort visible sibling groups. Descendants follow only the first occurrence. */
export function projectMultiSortOutline(rows:readonly MultiOccurrenceRow[],key:string|undefined,
 values:(node:Node,key:string)=>readonly MultiSortValue[],compare:CompareOccurrences|undefined,preserveOrder=false):MultiOccurrenceRow[] {
 if(!key||!compare)return projectMultiSortRows(rows,key,values,compare,true);
 const groups=new Map<string|null,MultiOccurrenceRow[]>(),stack:MultiOccurrenceRow[]=[];
 for(const row of rows){
   while(stack.length&&stack.at(-1)!.depth>=row.depth)stack.pop();
   const parent=stack.at(-1)?.node.id??null;
   const group=groups.get(parent)??[];group.push(row);groups.set(parent,group);stack.push(row);
 }
 const result:MultiOccurrenceRow[]=[];const primary=new Set<string>();
 // Iterative traversal avoids exhausting the stack in very deep outlines.
 const frames=[{rows:projectMultiSortRows(groups.get(null)??[],key,values,compare,preserveOrder),index:0}];
 while(frames.length){
   const frame=frames.at(-1)!;
   if(frame.index>=frame.rows.length){frames.pop();continue;}
   const row=frame.rows[frame.index++],first=!primary.has(row.node.id);
   primary.add(row.node.id);result.push({...row,primary:first});
   if(first&&groups.has(row.node.id))frames.push({rows:projectMultiSortRows(groups.get(row.node.id)!,key,values,compare,preserveOrder),index:0});
 }
 return result;
}
export function projectMultiSortLevel(nodes:readonly Node[],key:string|undefined,values:(node:Node,key:string)=>readonly MultiSortValue[],
 compare:CompareOccurrences|undefined,preserveOrder=false) {
 return projectMultiSortRows(nodes.map(node=>({node,depth:0})),key,values,compare,preserveOrder).map(({node,occurrence})=>({node,occurrence}));
}

/** A flat outline repeats values but only the first occurrence owns row actions. */
export function markPrimaryOccurrences(rows:readonly MultiOccurrenceRow[]):MultiOccurrenceRow[]{
 const seen=new Set<string>();
 return rows.map(row=>{const primary=!seen.has(row.node.id);seen.add(row.node.id);return {...row,primary};});
}
