import type { TableColumns } from "../tree-editor/table-columns";
import { columnRegions, normalizeColumns } from "../tree-editor/table-columns";
import {levelIdFor} from "../../domain/trees/node-levels";
import {expandRichExpressionSource,selectRichExpressionForLevel,type RichExpressionDefinition} from "../../domain/trees/rich-expressions";
import {projectRichTemplate} from "../../domain/trees/rich-template";
import type {RichText} from "../../domain/trees/rich-text";
import {validatedPropertyLink} from "../../domain/properties/link-property-value";
import {definitionColumns} from "../../domain/properties/tree-properties";
import { savedExpressionValue } from "../../domain/filtering/saved-expressions";
import type { SavedExpression } from "../../domain/filtering/advanced-filter";
import type { Node, Tree } from "../../domain/trees/model";
import { nodeDepths } from "../../domain/trees/tree-traversal";
import { exportRows } from "./export-scope";
import { propertyValue } from "../../domain/properties/tree-properties";
import { findNodeProperty } from "../../domain/properties/localized-tree-properties";
import { propertyValues } from "../../domain/properties/multiple-property-values";
export const exportFields = [
  "id",
  "parentId",
  "name",
  "kind",
  "description",
  "color",
  "image",
  "props",
  "order",
  "done",
  "status",
  "quiz",
  "quizPassMinimum",
  "dataTranslations",
];
export type ExportExpressionContext={expressions:readonly SavedExpression[];keys:readonly string[]};
export type ExportSettings = {
  savedExpressionContext?:ExportExpressionContext;
  /** Runtime-only original structural depth, never saved as a preference. */
  sourceDepths?:ReadonlyMap<string,number>;
  orderedRows?: boolean;
  includeShortcuts?: boolean;
  headingColor?: string;
  compact: boolean;
  color: string;
  font: string;
  size: number;
  rtl: boolean;
  sum: boolean;
  language?: "ar" | "en" | "de";
  dataLanguage?: string;
  documentLanguage?: string;
  contentsTitle?: string;
  pageColumns: number;
  pageNumbers: boolean;
  /** Optional layout-only optimization; legacy preferences are off. */
  balanceDocumentColumns?: boolean;
  /** Optional Word/PDF/Excel grouping of direct siblings; off unless explicitly enabled.
   * The original Word-prefixed key is retained for existing saved preferences. */
  wordItemsBeforeCategories?: boolean;
  /** Only takes effect when the pagination optimizer is enabled. Legacy/default on. */
  allowDocumentItemMerging?: boolean;
  toc: boolean;
  template: string;
  /** Stable selected IDs; the old template remains a read-only fallback for
   * levels without matching definitions. Do not copy resolved definitions
   * into the persisted preference: they are resolved at each export. */
  expressionIds?: string[];
  richExpressionLibrary?: readonly RichExpressionDefinition[];
  templateRichText?:RichText;
  levelTemplates?:Record<string,{template:string;richText?:RichText}>;
  imageMode: "link" | "icon";
  excelStyled: boolean;
  /** Independent export configuration; legacy exports still use exportColumns. */
  excelColumns?: TableColumns;
  fields: string[];
};
/** Resolve only currently authorized/available data columns, never stale saved keys. */
export function resolveExcelColumns(keys:readonly string[],legacy:readonly string[],state?:TableColumns) {
  const available=[...new Set(keys)].filter(k=>!k.startsWith("__")&&!k.startsWith("ops:")&&!["__proto__","constructor","prototype"].includes(k));
  const allowed=new Set(available);
  if(!state)return {ordered:[...new Set(legacy)].filter(k=>allowed.has(k)), pinned:[] as string[],widths:{},formats:{},fitContent:false};
  const normalized=normalizeColumns(state,available,[],["depth","nodePosition"]);
  const regions=columnRegions(normalized,available,false);
  return {ordered:[...regions.pinned,...regions.free],pinned:regions.pinned,widths:normalized.widths??{},formats:normalized.formats??{},fitContent:!!normalized.fitContent};
}

export type ExportTemplateOptions=Pick<ExportSettings,"template"|"templateRichText"|"levelTemplates"|"expressionIds"|"richExpressionLibrary"|"sourceDepths">;
export function exportTemplateFor(node:Pick<Node,"kind"|"levelId">,options:ExportTemplateOptions){
  const level=levelIdFor(node);
  const library=options.richExpressionLibrary??[];
  const selected=selectRichExpressionForLevel(options.expressionIds??[],library,level,"export");
  if(selected){const expanded=expandRichExpressionSource(selected,library,level);return {template:expanded.text,richText:expanded.richText};}
  return Object.prototype.hasOwnProperty.call(options.levelTemplates??{},level)?options.levelTemplates![level]:{template:options.template,richText:options.templateRichText};
}
export function exportTemplateHasSavedExpressions(options:Partial<ExportTemplateOptions>){
  return [options.template,...Object.values(options.levelTemplates??{}).map(v=>v.template),...(options.richExpressionLibrary??[]).filter(def=>options.expressionIds?.includes(def.id)).map(def=>def.expression)].some(text=>/\{\{\s*expr:/.test(text??""));
}
export function formatNodeRich(node:Node,options:ExportTemplateOptions,depth=0,origin="https://example.invalid",image?:string,name?:string,saved?:ExportExpressionContext,links?:ReadonlySet<string>):RichText{
  const {template,richText}=exportTemplateFor(node,options);
  return projectRichTemplate(template,richText,key=>formatNode(node,"{{"+key+"}}",options.sourceDepths?.get(node.id)??depth,origin,image,name,saved,links));
}
export function imageUrl(value: string, origin: string) {
  return value ? new URL(value, origin).href : "";
}
export function formatNode(
  node: Node,
  template = "{{name}}",
  depth = 0,
  origin = "https://example.invalid",
  image?: string,
  name?: string,
  saved?:ExportExpressionContext,
  linkProperties?:ReadonlySet<string>,
): string {
  const display=(p:NonNullable<ReturnType<typeof findNodeProperty>>)=>propertyValues(p).map(value=>{
    const link=linkProperties?.has(p.id)?validatedPropertyLink(value):undefined;
    return link?link.label===link.href?link.href:link.label+" ("+link.href+")":value;
  }).join(" · ");
  function value(key:string,formula=false):string {
    if (key === "name" && name !== undefined && !formula) return name;
    if (key === "depth") return String(depth);
    if (key.startsWith("p:")) {
      const p=findNodeProperty(node.props,key.slice(2));
      // Numeric saved-expression semantics remain scalar for compatibility.
      return formula?propertyValue(node.props,key.slice(2)):p?display(p):"";
    }
    if (key === "image") return (formula?undefined:image) ?? imageUrl(node.image, origin);
    if (key === "props") {
      const values: string[] = [];
      const pending = node.props.map((p) => ({ p, path: "" })).reverse();
      while (pending.length) {
        const { p, path } = pending.pop()!;
        const name = path ? path + " / " + p.name : p.name;
        values.push(name + ": " + display(p));
        pending.push(...p.children.map((child) => ({ p: child, path: name })).reverse());
      }
      return values.join("، ");
    }
    return exportFields.includes(key)
      ? String((node as unknown as Record<string, unknown>)[key] ?? "")
      : "";
  }
  return template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g,(_,key:string)=>key.startsWith("expr:")
    ?savedExpressionValue(saved?.expressions??[],key.slice(5),saved?.keys??[],field=>value(field,true)):value(key));
}
export function exportObject(
  tree: Tree,
  fields = exportFields,
  origin = "https://example.invalid",
  orderedRows = false,
  displayValue?: (node:Node,key:string)=>string|undefined,
  sourceDepths?: ReadonlyMap<string,number>,
) {
  const depths = fields.includes("depth") ? sourceDepths ?? nodeDepths(tree.nodes) : undefined;
  return {
    format: "aghsan-v1",
    name: tree.name,
    type: tree.type,
    color: tree.color,
    ...(tree.relationTypes && fields.includes("id") ? { relationTypes: tree.relationTypes } : {}),
    ...(tree.nodeLevels && fields.includes("kind") ? { nodeLevels: tree.nodeLevels } : {}),
    ...(tree.taskStages && fields.includes("status") ? { taskStages: tree.taskStages } : {}),
    ...(fields.includes("props") ? { propertyDefinitions: tree.propertyDefinitions } : {}),
    nodes: exportRows(tree.nodes, orderedRows).map(({ node }) =>
      Object.fromEntries(
        [
          ...new Set([
            ...fields,
            ...(fields.includes("description")&&node.descriptionRichText?["descriptionRichText"]:[]),
            ...(fields.includes("status") && node.taskStageId ? ["taskStageId"] : []),
            ...(fields.includes("kind") && node.levelId ? ["levelId"] : []),
            ...(fields.includes("id") && node.shortcutTo ? ["shortcutTo"] : []),
            ...(fields.includes("id") && node.relationTypeId ? ["relationTypeId"] : []),
            ...(fields.includes("id") && node.allowedChildRelationTypeIds
              ? ["allowedChildRelationTypeIds"]
              : []),
            ...(fields.includes("id") && node.allowedParentRelationTypeIds
              ? ["allowedParentRelationTypeIds"]
              : []),
          ]),
        ]
          .map((key) => [
            key,
            key === "image"
              ? imageUrl(node.image, origin)
              : key === "depth" ? depths?.get(node.id)
              : key.startsWith("p:")
                ? (()=>{const p=findNodeProperty(node.props,key.slice(2));return p?.values!==undefined?[...p.values]:propertyValue(node.props,key.slice(2));})()
                : exportFields.includes(key)||["shortcutTo","relationTypeId","allowedChildRelationTypeIds","allowedParentRelationTypeIds","descriptionRichText","levelId","taskStageId"].includes(key)
                  ? (node as unknown as Record<string, unknown>)[key] : displayValue?.(node,key),
          ])
          .filter(([, v]) => v !== undefined),
      ),
    ),
  };
}
export function toYaml(value: unknown, level = 0): string {
  const pad = "  ".repeat(level),
    scalar = (v: unknown) => JSON.stringify(v);
  if (Array.isArray(value))
    return value.length
      ? value
          .map((v) =>
            v !== null && typeof v === "object"
              ? pad + "-\n" + toYaml(v, level + 1)
              : pad + "- " + scalar(v),
          )
          .join("\n")
      : pad + "[]";
  if (value !== null && typeof value === "object")
    return (
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .map(
          ([k, v]) =>
            pad +
            scalar(k) +
            ":" +
            (v !== null && typeof v === "object" ? "\n" + toYaml(v, level + 1) : " " + scalar(v)),
        )
        .join("\n") || pad + "{}"
    );
  return pad + scalar(value);
}
export function exportedLinkProperties(tree:Tree):ReadonlySet<string>{
  return new Set(definitionColumns(tree.propertyDefinitions??[]).filter(c=>c.definition.type==="link").map(c=>c.definition.id));
}
export function toTxt(
  tree: Tree,
  o: ExportTemplateOptions & Pick<ExportSettings,"imageMode"|"orderedRows"|"savedExpressionContext">,
  origin: string,
) {
  const lines: string[] = [];
  const linkProperties=exportedLinkProperties(tree);
  for (const { node, depth } of exportRows(tree.nodes, o.orderedRows)) {
    if (node.kind === "category" && lines.length) lines.push("");
    lines.push(
      "    ".repeat(depth) +
        (node.kind === "item" ? "- " : "") +
        formatNode(
          node,
          exportTemplateFor(node,o).template,
          o.sourceDepths?.get(node.id)??depth,
          origin,
          o.imageMode === "icon" && node.image ? "🖼" : undefined, undefined, o.savedExpressionContext, linkProperties,
        ).replace(/\r?\n/g, " ") +
        (node.kind === "category" ? ":" : ""),
    );
  }
  return lines.join("\n") + "\n";
}
