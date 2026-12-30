import {normalizeRichText} from "../../domain/trees/rich-text";
import {projectRichTemplate} from "../../domain/trees/rich-template";
import type { Tree } from "../../domain/trees/model";
import type { PortableSettings } from "../../shared/preferences/portable-settings";

/** Imported copies receive new IDs. Resolve known typed field references only,
 * and never attach an unknown reference to a similarly named target field. */
export function adaptTreeSettings(
  bundle: PortableSettings,
  destination: Pick<Tree, "nodes" | "propertyDefinitions">,
  nodeMap: ReadonlyMap<string,string> = new Map(),
  propertyMap: ReadonlyMap<string,string> = new Map(),
): PortableSettings {
  const validNodes = new Set(destination.nodes.map(n => n.id));
  const validProperties = new Set<string>();
  const visit = (defs: NonNullable<Tree["propertyDefinitions"]>) => {
    for (const def of defs) { validProperties.add(def.id); visit(def.children); }
  };
  visit(destination.propertyDefinitions ?? []);
  const nodeId = (id: unknown) => {
    if (typeof id !== "string") return null;
    const mapped = nodeMap.get(id) ?? id;
    return validNodes.has(mapped) ? mapped : null;
  };
  const fieldContexts = new Set(["key","field","pinned","hidden","pinnedOrder","freeOrder","fields","exportColumns","widths","formats","filters","value-sort-orders"]);
  const expressionContexts = new Set(["expression","template","templates","result"]);
  function remap(value: unknown, context = "", inherited = ""): unknown {
    if (typeof value === "string") {
      const field = (ref: string) => {
        const id = ref.slice(2), mapped = propertyMap.get(id) ?? id;
        if (!validProperties.has(mapped)) throw Error("Incompatible property reference");
        return "p:" + mapped;
      };
      if (fieldContexts.has(context) && /^p:[^\s{}]+$/.test(value)) return field(value);
      if (!expressionContexts.has(context) && inherited !== "templates") return value;
      return value.replace(/\{\{\s*(p:[^{}\s]+)\s*\}\}/g, (_, ref) => "{{" + field(ref) + "}}");
    }
    if (Array.isArray(value)) return value.map(v=>remap(v,context,inherited));
    if (value && typeof value === "object"){
      const raw=value as Record<string,unknown>;
      const result=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k.startsWith("p:") && fieldContexts.has(context)?remap(k,context):k,remap(v,k,context)]));
      for(const [textKey,richKey] of [["expression","richText"],["template",context==="export"?"templateRichText":"richText"]]){
        const source=raw[textKey],target=result[textKey];
        if(typeof source!=="string"||typeof target!=="string"||source===target)continue;
        const doc=normalizeRichText(raw[richKey],source);
        if(doc){const projected=projectRichTemplate(source,doc,(_field,token)=>String(remap(token,textKey)));if(projected.text===target)result[richKey]=projected;else delete result[richKey];}
      }
      return result;
    }
    return value;
  }
  const values: Record<string,unknown> = {};
  for (const [key,value] of Object.entries(bundle.values)) {
    if (key === "view" && value && typeof value === "object" && !Array.isArray(value)) {
      const v = value as Record<string,unknown>;
      values[key] = {...v,
        ...(Object.hasOwn(v,"selected")?{selected:nodeId(v.selected)}:{}),
        ...(Object.hasOwn(v,"scope")?{scope:nodeId(v.scope)}:{}),
        ...(Array.isArray(v.expanded)?{expanded:v.expanded.map(nodeId).filter(Boolean)}:{}),
      };
      continue;
    }
    // Never import personal progress or arbitrary node records as preferences.
    if (["favorites","quizAnswers"].includes(key)) continue;
    if((key==="richExpressions"||key==="richExpressionFallbacks")&&Array.isArray(value)){
      // Preserve source text/marks for repair when one definition references an
      // unavailable property; don't discard other independently portable rows.
      // Rendering still requires every referenced destination key to be valid.
      values[key]=value.map(item=>{try{return remap(item,key);}catch{return structuredClone(item);}});
      continue;
    }
    try { values[key] = remap(value,key); } catch { /* skip incompatible setting group */ }
  }
  let session = bundle.session;
  if (session) {
    try { session = remap(session) as PortableSettings["session"]; }
    catch { session = undefined; }
  }
  const {session:_,...rest} = bundle;
  return {...rest,values,...(session?{session}:{})};
}
