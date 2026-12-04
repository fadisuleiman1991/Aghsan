import {dataColors} from './colors';
import type {PropertyDefinition} from './tree-properties';
export type Property={id:string;name:string;value:string;translations?:Record<string,string>;children:Property[]};
export type Node={id:string;parentId:string|null;kind:'category'|'item';name:string;color:string;image:string;description:string;props:Property[];order:number;done?:boolean};
export type Tree={color?:string|null;id:string;owner:string;folder:string|null;name:string;type:string;visibility:string;pending:number;nodes:Node[];version:number;updated:number;propertyDefinitions?:PropertyDefinition[]};
export const baseTypes=[{id:'tasks',name:'مهام',icon:'✓',color:dataColors.tasks,semantics:'tasks'},{id:'content',name:'محتوى',icon:'▤',color:dataColors.node,semantics:'content'},{id:'properties',name:'خصائص',icon:'◇',color:dataColors.properties,semantics:'properties'},{id:'knowledge',name:'معرفة',icon:'✦',color:dataColors.knowledge,semantics:'knowledge'}];
type Index={byId:Map<string,Node>;byParent:Map<string|null,Node[]>};
const indexes=new WeakMap<Node[],Index>();
export function nodeIndex(nodes:Node[]):Index{let index=indexes.get(nodes);if(index)return index;const byId=new Map<string,Node>(),byParent=new Map<string|null,Node[]>();for(const n of nodes){byId.set(n.id,n);const siblings=byParent.get(n.parentId)||[];siblings.push(n);byParent.set(n.parentId,siblings)}for(const siblings of byParent.values())siblings.sort((a,b)=>(a.kind==='category'?0:1)-(b.kind==='category'?0:1)||a.order-b.order||a.name.localeCompare(b.name));index={byId,byParent};indexes.set(nodes,index);return index;}
export function children(nodes:Node[],parentId:string|null){return nodeIndex(nodes).byParent.get(parentId)||[];}
export function descendants(nodes:Node[],id:string){const result=new Set<string>(),stack=[id];const index=nodeIndex(nodes);while(stack.length){const current=stack.pop()!;if(result.has(current))continue;result.add(current);for(const n of index.byParent.get(current)||[])stack.push(n.id)}return result;}
export function flatten(nodes:Node[],parent:string|null=null,depth=0):{node:Node;depth:number}[]{const index=nodeIndex(nodes),result:{node:Node;depth:number}[]=[],stack=(index.byParent.get(parent)||[]).slice().reverse().map(node=>({node,depth}));const seen=new Set<string>();while(stack.length){const row=stack.pop()!;if(seen.has(row.node.id))continue;seen.add(row.node.id);result.push(row);const list=index.byParent.get(row.node.id)||[];for(let i=list.length-1;i>=0;i--)stack.push({node:list[i],depth:row.depth+1})}return result;}
export function visibleOutline(nodes:Node[],scope:string|null,expanded:Set<string>,query=''){
 const index=nodeIndex(nodes);let keep:Set<string>|null=null;
 if(query){keep=new Set();for(const n of nodes)if((n.name+' '+n.description+' '+JSON.stringify(n.props)).toLowerCase().includes(query.toLowerCase())){let id:string|null=n.id;while(id&&!keep.has(id)){keep.add(id);id=index.byId.get(id)?.parentId||null}}}
 const result:{node:Node;depth:number}[]=[],stack=children(nodes,scope).slice().reverse().map(node=>({node,depth:0}));while(stack.length){const row=stack.pop()!;if(keep&&!keep.has(row.node.id))continue;result.push(row);if(query||expanded.has(row.node.id)){const list=children(nodes,row.node.id);for(let i=list.length-1;i>=0;i--)stack.push({node:list[i],depth:row.depth+1})}}return result;
}
export function validateNodes(input:unknown):Node[]{
 if(!Array.isArray(input))throw Error('بيانات الشجرة غير صالحة.');
 const ids=new Set<string>();
 const prop=(p:any,depth=0):Property=>{if(depth>12||!p||typeof p.name!=='string'||p.name.length>200||typeof p.value!=='string'||p.value.length>10000||!Array.isArray(p.children)||p.children.length>100)throw Error('خاصية غير صالحة.');return {id:String(p.id).slice(0,100),name:p.name,value:p.value,...(p.translations?{translations:validateTranslations(p.translations)}:{}),children:p.children.map((c:any)=>prop(c,depth+1))}};
 const nodes:Node[]=input.map((v:any,i)=>{if(!v||typeof v.id!=='string'||!v.id||v.id.length>100||ids.has(v.id)||!['category','item'].includes(v.kind)||typeof v.name!=='string'||!v.name.trim()||v.name.length>200||typeof v.description!=='string'||v.description.length>20000||!Array.isArray(v.props)||v.props.length>100)throw Error('بيانات عقدة غير صالحة.');ids.add(v.id);const image=String(v.image||'');if(image&&!/^\/api\/media\?id=[a-f0-9-]{36}$/.test(image))throw Error('ارفع الصورة من التطبيق.');return {id:v.id,parentId:v.parentId===null?null:String(v.parentId),kind:v.kind,name:v.name.trim(),description:v.description,color:/^#[0-9a-f]{6}$/i.test(v.color)?v.color:dataColors.node,image,props:v.props.map((p:any)=>prop(p)),order:Number.isFinite(v.order)?v.order:i,done:!!v.done}});
 const byId=new Map(nodes.map(n=>[n.id,n]));const done=new Set<string>();
 for(const n of nodes){if(n.parentId){const p=byId.get(n.parentId);if(!p)throw Error('الأصل غير موجود.');if(n.kind==='category'&&p.kind==='item')throw Error('لا يمكن وضع صنف تحت عنصر.');}}
 for(const start of nodes){if(done.has(start.id))continue;const path:string[]=[],seen=new Set<string>();let current:Node|undefined=start;while(current&&!done.has(current.id)){if(seen.has(current.id))throw Error('لا يمكن إنشاء دورة داخل الشجرة.');seen.add(current.id);path.push(current.id);current=current.parentId?byId.get(current.parentId):undefined;}for(const id of path)done.add(id);}
 return nodes;
}

export function treeColor(value:unknown):string|null {
 if(value===undefined||value===null||value==='')return null;
 if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error('لون الشجرة غير صالح.');
 return value.toLowerCase();
}

export function nodePath(nodes:Node[],id:string|null):Node[]{
 const index=nodeIndex(nodes),path:Node[]=[],seen=new Set<string>();
 let node=id?index.byId.get(id):undefined;
 while(node&&!seen.has(node.id)){path.push(node);seen.add(node.id);node=node.parentId?index.byId.get(node.parentId):undefined;}
 return path.reverse();
}

export function validateTranslations(value:unknown):Record<string,string>{
 if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length>20)throw Error('ترجمات غير صالحة.');
 const result:Record<string,string>={};
 for(const [key,text] of Object.entries(value)){if(!/^[a-z]{2,3}(?:-[A-Za-z]{2,8})?$/.test(key)||typeof text!=="string"||text.length>10000)throw Error('ترجمات غير صالحة.');result[key]=text;}
 return result;
}
