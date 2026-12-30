import { semanticLimits, semanticText, isRecord } from "../../domain/external-sources/semantic-classification";
import { descendants, validateNodes, type Node } from "../../domain/trees/model";
import { type ContextField, assistantPropertyTypes } from "./property-plan";
import { readStructureContext,type StructureContext } from "./structure-context";
import { safeTextLink } from "../../domain/trees/rich-text";
import type { Language } from "../i18n/locales";
import { messages } from "../i18n/translations";

export const assistantLimits = { ...semanticLimits, nodes: 100, messageChars: 2000, operations: 30 } as const;
type ContextNode = Pick<Node, "id" | "parentId" | "kind" | "name" | "color">;
export type AssistantInput = { message: string; language: Language; scope: string | null; nodes: ContextNode[]; definitions?: ContextField[]; structure?:StructureContext; suppliedLinks?:Record<string,string> };
function invalid(): never { throw Error(messages.assistantTrialInvalid); }
function exact(value: Record<string, unknown>, fields: string[]) {
  return Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key));
}
/** Only the selected branch, or explicitly selected whole tree. No property
 * values, descriptions, attachments, links, quiz answers, or other nodes. */
export function assistantContext(nodes: Node[], scope: string | null): ContextNode[] {
  if (scope && !nodes.some(n => n.id === scope && !n.shortcutTo)) invalid();
  const ids = scope ? descendants(nodes, scope) : null;
  const scoped = nodes.filter(n => (!ids || ids.has(n.id)) && !n.shortcutTo);
  if (scoped.length > assistantLimits.nodes) throw Error(messages.aiContextTooLarge);
  return scoped.map(n => ({
    id: n.id, parentId: n.id === scope ? null : n.parentId, kind: n.kind,
    name: n.name, color: n.color,
  }));
}
export function assistantInput(value: unknown): AssistantInput {
  if (!isRecord(value) || !exact(value, ["consent","treeId","mode","message","language","scope","nodes",...(Object.hasOwn(value,"definitions")?["definitions"]:[]),...(Object.hasOwn(value,"structure")?["structure"]:[])]) ||
    value.consent !== true || value.mode !== "ai" ||
    typeof value.message !== "string" || !value.message.trim() || value.message.length > assistantLimits.messageChars ||
    !["ar","en","de"].includes(value.language as string) ||
    !(value.scope === null || (typeof value.scope === "string" && !!value.scope)) ||
    !Array.isArray(value.nodes) || value.nodes.length > assistantLimits.nodes ||
    new TextEncoder().encode(JSON.stringify(value)).length > assistantLimits.requestBytes) invalid();
  const nodes = value.nodes.map(n => {
    if (!isRecord(n) || !exact(n,["id","parentId","kind","name","color"]) ||
      !(n.parentId === null || typeof n.parentId === "string") ||
      typeof n.color !== "string" || !/^#[0-9a-f]{6}$/i.test(n.color)) invalid();
    return { ...n, image: "", description: "", props: [] };
  });
  const clean = validateNodes(nodes);
  const scope = value.scope as string | null;
  if (scope && (!clean.some(n=>n.id===scope && n.parentId===null) || descendants(clean,scope).size!==clean.length)) invalid();
  // Only HTTP(S) addresses explicitly typed in THIS request are eligible.
  // Never send the actual address, path, query token or existing links to the model.
  const suppliedLinks:Record<string,string>={};
  const replaced=value.message.replace(/https?:\/\/[^\s<>"'«»]+/giu,raw=>{
    const url=safeTextLink(raw);if(!url)invalid();
    const existing=Object.entries(suppliedLinks).find(([,known])=>known===url);
    if(existing)return existing[0];
    if(Object.keys(suppliedLinks).length>=5)invalid();
    const alias="suppliedUrl"+(Object.keys(suppliedLinks).length+1);suppliedLinks[alias]=url;return alias;
  });
  const message = semanticText(replaced, assistantLimits.messageChars);
  if (!message) invalid();
  let definitions:ContextField[]=[];
  if(value.definitions!==undefined){
    if(!Array.isArray(value.definitions)||value.definitions.length>40)invalid();
    const seen=new Set<string>();
    definitions=value.definitions.map(d=>{
      if(!isRecord(d)||!exact(d,["id","name","label","type","options","multiple","translatable","editable","restricted",...(Object.hasOwn(d,"schemaEditable")?["schemaEditable"]:[])])||
        typeof d.id!=="string"||!d.id||d.id.length>100||seen.has(d.id)||typeof d.name!=="string"||!d.name.trim()||d.name.length>200||
        typeof d.label!=="string"||d.label.length>500||!([...assistantPropertyTypes,"heading","file","link"] as unknown[]).includes(d.type)||
        !Array.isArray(d.options)||d.options.length>50||d.options.some(o=>typeof o!=="string"||!o.trim()||o.length>200)||
        [d.multiple,d.translatable,d.editable,d.restricted].some(v=>typeof v!=="boolean")||(Object.hasOwn(d,"schemaEditable")&&typeof d.schemaEditable!=="boolean"))invalid();
      seen.add(d.id);return d as unknown as ContextField;
    });
  }
  return { message, scope, definitions,...(Object.keys(suppliedLinks).length?{suppliedLinks}:{}),...(value.structure!==undefined?{structure:readStructureContext(value.structure,clean,scope)}:{}), language: value.language as Language,
    nodes: clean.map(({id,parentId,kind,name,color})=>({id,parentId,kind,name,color})) };
}
