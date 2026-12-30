import { dataColors } from "../../shared/theme/colors";
import { isTaskStatus } from "../../domain/trees/tasks";
import { addImportIssue, mergeImportIssues, type ImportIssue } from "./import-safety";
import { propertyValues,hasDuplicatePropertyValues } from "../../domain/properties/multiple-property-values";
import { findNodeProperty } from "../../domain/properties/localized-tree-properties";
import { normalizeExamPlan, type ExamPlan } from "../../domain/trees/quiz-exam-plan";
import { parsePortableSettings, type PortableSettings } from "../../shared/preferences/portable-settings";
import {
  normalizeRelationTypes,
  validateNodeRelations,
  type RelationType,
} from "../../domain/trees/node-relations";
import {
  normalizeNodeLevels,
  validateRankedTree,
  type NodeLevel,
} from "../../domain/trees/node-levels";
import {validateTreeTextTranslations} from "../../domain/trees/translated-tree-text";
import { catalog, messages } from "../../shared/i18n/translations";
import { validateNodes, flatten, treeColor } from "../../domain/trees/model";
import { validateTaskStages, type TaskStages } from "../../domain/trees/task-stages";
import type { Node } from "../../domain/trees/model";
import {
  inferDefinitions,
  normalizeProperties,
  validateDefinitions,
} from "../../domain/properties/tree-properties";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { detectMapping, recordsToNodes, normalizeImage, importPathAliases } from "./import-mapping";
import type { ImportSettings } from "./import-mapping";
import { textToNodes } from "./import-text";
import {rawPropertyPaths,type ImportPresence} from "./import-match";
import {canonicalListName} from "../../domain/trees/unique-list-name";
export type ImportSource = {
  format: string;
  columns: string[];
  records?: Record<string, unknown>[];
  nodes?: Node[];
  text?: string;
  definitions?: PropertyDefinition[];
  taskStages?: TaskStages;
  examPlan?: ExamPlan;
  nodeLevels?: NodeLevel[];
  relationTypes?: RelationType[];
  color?: string | null;
  warnings: string[];
  issues?: ImportIssue[];
  images: Record<string, string>;
  metadata: boolean;
  settings?: PortableSettings;
  settingsOnly?: boolean;
  archiveMedia?: import("./data-import-zip").ArchiveMedia;
  matchedPathUpdate?: boolean;
  imagePathRows?: import("./image-path-archive").ImagePathRow[];
};
const columnsOf = (records: Record<string, unknown>[]) => [
  ...new Set(records.flatMap((r) => Object.keys(r))),
];
export function detectFormat(name: string, mime = "") {
  const extension = name.split(".").at(-1)?.toLowerCase() || "";
  const extensions: Record<string, string> = {
    json: "json",
    yaml: "yaml",
    yml: "yaml",
    txt: "txt",
    csv: "csv",
    tsv: "tsv",
    docx: "word",
    xlsx: "excel",
    pdf: "pdf",
    jpg: "image",
    jpeg: "image",
    png: "image",
    webp: "image",
  };
  const mimes: Record<string, string> = {
    "application/json": "json",
    "application/yaml": "yaml",
    "text/yaml": "yaml",
    "application/x-yaml": "yaml",
    "text/plain": "txt",
    "text/csv": "csv",
    "text/tab-separated-values": "tsv",
    "application/pdf": "pdf",
    "image/jpeg": "image",
    "image/png": "image",
    "image/webp": "image",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "word",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "excel",
  };
  return extensions[extension] || mimes[mime.split(";")[0].trim().toLowerCase()] || "";
}
export function checkDataGraph(data: unknown) {
  const seen = new WeakSet<object>(),
    stack = [data];
  while (stack.length) {
    const value = stack.pop();
    if (value && typeof value === "object") {
      if (seen.has(value)) throw Error(messages.yamlReferencesUnsupported);
      seen.add(value);
      for (const child of Object.values(value)) stack.push(child);
    }
  }
}
function hasPathUpdates(columns:string[],envelope:boolean){
  return columns.some(key=>importPathAliases.includes(key.toLocaleLowerCase()))&&
    (envelope||columns.some(key=>["quizPrompt","quizOptions","dataTranslations"].includes(key)));
}
export async function readImportSource(
  file: File,
  format: string,
  settings: ImportSettings,
  options: {
    ocrLanguage?: string;
    forceOcr?: boolean;
    useAghsanAttachment?: boolean;
    progress?: (message: string) => void;
  } = {},
): Promise<ImportSource> {
  if (file.size > 32 * 1024 * 1024) throw Error(messages.theFileExceeds32Mb);
  format = format === "auto" ? detectFormat(file.name, file.type) : format;
  if (!format) throw Error(messages.chooseFileTypeManually);
  const source: ImportSource = {
    format,
    columns: [],
    warnings: [],
    issues: [],
    images: {},
    metadata: false,
  };
  if (format === "json" || format === "yaml") {
    let data: any;
    if (format === "json") data = JSON.parse(await file.text());
    else {
      const yaml = await import("js-yaml");
      data = yaml.load(await file.text(), { schema: yaml.JSON_SCHEMA });
      checkDataGraph(data);
    }
    if (data?.format === "aghsan-settings-v1") {
      if (format !== "json") throw Error(messages.chooseFileTypeManually);
      source.settings = parsePortableSettings(data, "tree");
      source.settingsOnly = true;
      return source;
    }
    if (data?.format === "aghsan-v1" && data.settings !== undefined) {
      source.settings = parsePortableSettings(data.settings, "tree");
    }
    const rows = Array.isArray(data)
      ? data
      : Array.isArray(data?.nodes)
        ? data.nodes
        : Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data?.rows)
            ? data.rows
          : data && typeof data === "object"
            ? [data]
            : null;
    if (
      !rows ||
      (!rows.length && data?.format !== "aghsan-v1") ||
      rows.some((r: unknown) => !r || typeof r !== "object" || Array.isArray(r))
    )
      throw Error(messages.importRecordsRequired);
    source.records = rows;
    source.columns = columnsOf(rows);
    source.matchedPathUpdate=hasPathUpdates(source.columns,Array.isArray(data?.rows));
    if (data?.format === "aghsan-v1") {
      // The old JSON/YAML export used the same format marker even for a
      // deliberate selection of columns. Missing columns uniformly on all
      // rows are a partial export, not permission to hide corrupt metadata.
      const nativeFields=["id","parentId","name","kind","description","props"];
      const omitted=nativeFields.filter(field=>rows.length>0&&rows.every((row:any)=>!Object.hasOwn(row,field)));
      const partial=omitted.length>0 && rows.every((row:any)=>nativeFields.every(field=>omitted.includes(field)||Object.hasOwn(row,field)));
      if(partial){
        // Known typed metadata is still validated: a partial projection is
        // not an escape hatch for malformed definitions/relations.
        try {
          if(data.propertyDefinitions!==undefined) validateDefinitions(data.propertyDefinitions);
          normalizeNodeLevels(data.nodeLevels); normalizeRelationTypes(data.relationTypes); validateTaskStages(data.taskStages);
        }catch(error){addImportIssue(source.issues!,"block",messages.importSafetyNativeInvalid,file.name,error instanceof Error?error.message:undefined);return source;}
        source.warnings.push(messages.someSourceMetadataIsMissingReviewThe);
        addImportIssue(source.issues!,"repair",messages.importSafetyPartial,file.name,omitted.join(", "),messages.importSafetyPartial);
        return source;
      }
      try {
        const normalized = rows.map((n: any) => {
          const copy = { ...n };
          const affected=String(n.name??n.id??file.name);
          if(n.parentId!==null && (typeof n.parentId!=="string"||!n.parentId))
            addImportIssue(source.issues!,"block",messages.invalidNodeData,affected,n.parentId);
          if(n.status!==undefined&&n.status!==null&&!isTaskStatus(n.status))
            addImportIssue(source.issues!,"block",messages.invalidNodeData,affected,n.status);
          if(n.color!==undefined&&!/^#[0-9a-f]{6}$/i.test(n.color))
            addImportIssue(source.issues!,"repair",messages.importSafetyColor,affected,n.color,dataColors.node);
          if(n.order!==undefined&&!Number.isFinite(n.order))
            addImportIssue(source.issues!,"repair",messages.importSafetyNativeInvalid,affected,n.order,rows.indexOf(n));
          if(n.shortcutTo&&(n.description||n.image||n.props?.length||n.status||n.quiz||n.quizPassMinimum))
            addImportIssue(source.issues!,"block",messages.invalidNodeData,affected,n);
          if(typeof n.name==="string"&&n.name!==n.name.trim())
            addImportIssue(source.issues!,"repair",messages.importSafetyNativeInvalid,affected,n.name,n.name.trim());

          if (
            typeof copy.image === "string" &&
            /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(copy.image)
          ) {
            source.images[String(copy.id)] = copy.image;
            copy.image = "";
          } else if (copy.image)
            copy.image = normalizeImage(copy.image, location.origin) || copy.image;
          return copy;
        });
        source.nodes = validateNodes(normalized);
        source.metadata = true;
        source.definitions =
          data.propertyDefinitions === undefined
            ? undefined
            : validateDefinitions(data.propertyDefinitions);
        source.color = treeColor(data.color);
        source.taskStages = validateTaskStages(data.taskStages);
        source.examPlan = normalizeExamPlan(data.examPlan);
        source.nodeLevels = normalizeNodeLevels(data.nodeLevels);
        validateRankedTree(source.nodes, source.nodeLevels);
        source.relationTypes = normalizeRelationTypes(data.relationTypes);
        validateNodeRelations(source.nodes, source.relationTypes);
      } catch (error) {
        source.nodes = undefined;
        source.nodeLevels = undefined;
        source.examPlan = undefined;
        source.relationTypes = undefined;
        source.metadata = false;
        source.images = {};
        addImportIssue(source.issues!,"block",messages.importSafetyNativeInvalid,file.name,error instanceof Error?error.message:undefined);
      }
    }
    return source;
  }
  if(format==="csv"||format==="tsv"){
    const {parseBulkUpdates}=await import("../tree-editor/node-form/bulk-property-updates");
    source.records=parseBulkUpdates(await file.text());
    source.columns=columnsOf(source.records);
    source.matchedPathUpdate=hasPathUpdates(source.columns,false);
    return source;
  }
  if (format === "excel") {
    const ExcelJS = (await import("exceljs")).default;
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await file.arrayBuffer());
    const sheet = book.worksheets.find((s) => s.name !== "_aghsan_schema");
    if (!sheet) throw Error(messages.noTableInFile);
    const headers: string[] = [];
    sheet.getRow(settings.headerRow).eachCell({ includeEmpty: true }, (cell, col) => {
      const base = cell.text.trim() || "Column " + col;
      headers[col - 1] = headers.includes(base) ? base + " #" + col : base;
    });
    const records: Record<string, unknown>[] = [];
    sheet.eachRow((row, i) => {
      if (i <= settings.headerRow) return;
      const record: Record<string, unknown> = {};
      headers.forEach((key, col) => {
        record[key] = row.getCell(col + 1).text;
      });
      if (headers.includes("__id") && !record.__id) {
        if (Object.values(record).some(value=>String(value??"").trim())&&!Object.values(record).some(value=>Object.values(catalog.exportTotal).includes(String(value))))
          addImportIssue(source.issues!,"block",messages.invalidNodeData,file.name+" / "+i,record);
        return;
      }
      records.push(record);
    });
    source.records = records;
    source.columns = headers;
    source.matchedPathUpdate=hasPathUpdates(headers,false);
    const nativeSheet=book.getWorksheet("_aghsan_schema");
    if (nativeSheet || (headers.includes("__id") && headers.includes("__parent"))) {
      try {
        const { importTree } = await import("./office");
        source.nodes = await importTree(file, "excel", {
          onDefinitions: (d) => (source.definitions = d),
          issues: source.issues,
        });
        source.metadata = true;
      } catch (error) {
        source.nodes=undefined;
        source.definitions=undefined;
        source.metadata=false;
        addImportIssue(source.issues!,"block",messages.importSafetyNativeInvalid,file.name,error instanceof Error?error.message:undefined);
      }
    }
    return source;
  }
  if (format === "word") {
    const { importTree } = await import("./office");
    source.nodes = await importTree(file, "word", {
      onImage: (id, data) => (source.images[id] = data),
      issues: source.issues,
    });
    source.text = flatten(source.nodes)
      .map(
        ({ node, depth }) =>
          " ".repeat(depth * settings.indent) +
          (node.kind === "item" ? "- " : "") +
          (node.description || node.name) +
          (node.kind === "category" ? ":" : ""),
      )
      .join("\n");
    source.warnings.push(messages.structureIsInferredFromWordHeadingsAnd);
    return source;
  }
  if (format === "txt") {
    const text=await file.text();
    const first=text.split(/\r?\n/,1)[0].replace(/^\ufeff/,"");
    const header=first.split(/[;,\t]/).map(s=>s.trim().replace(/^"|"$/g,"").toLocaleLowerCase());
    const looksTable=header.length>1&&header.some(key=>importPathAliases.includes(key));
    let envelope=false;
    if(/^\s*[\[{]/.test(text)){
      try{const parsed=JSON.parse(text);envelope=Array.isArray(parsed?.rows)||Array.isArray(parsed)&&parsed.some(row=>row&&Object.keys(row).some(key=>importPathAliases.includes(key.toLocaleLowerCase())));}catch{}
    }
    if(envelope)return readImportSource(new File([text],file.name,{type:"application/json"}),"json",settings,options);
    if(looksTable){
      const {parseBulkUpdates}=await import("../tree-editor/node-form/bulk-property-updates");
      source.records=parseBulkUpdates(text);
      source.columns=columnsOf(source.records);
      source.matchedPathUpdate=hasPathUpdates(source.columns,envelope);
    }else source.text=text;
    return source;
  }
  const { readDocument } = await import("./import-documents");
  source.nodes = await readDocument(file, format, {
    ...options,
    columns: settings.documentColumns,
    headingSize: settings.headingSize,
    rtl: settings.rtl,
    onText: (text) => (source.text = text),
  });
  source.warnings.push(messages.pdfAndImageImportIsApproximateReview);
  return source;
}
export function previewImport(
  source: ImportSource,
  settings: ImportSettings,
  destinationDefinitions?: PropertyDefinition[],
  matchMode = false,
) {
  if(source.issues?.some(issue=>issue.severity==="block"))
    throw Error(source.issues.find(issue=>issue.severity==="block")!.original || messages.importSafetyNativeInvalid);
  const issues = [...(source.issues??[])];
  const warnings = [...source.warnings],
    images: Record<string, string> = {};
  let nodes: Node[];
  let definitions: PropertyDefinition[] | undefined;
  let parsedTextTemplate = false;
  const presence:ImportPresence=Object.create(null);
  if (source.metadata && settings.useMetadata && source.nodes) {
    nodes = structuredClone(source.nodes);
    definitions = source.definitions;
    Object.assign(images, source.images);
    const rawById=new Map(source.records?.map(row=>[String(row.id??row.__id??""),row])??[]);
    for(const node of nodes){
      const raw=rawById.get(node.id);
      let properties=rawPropertyPaths(node.props);
      let fields=raw&&source.format!=="excel"?Object.keys(raw):[];
      if(raw&&source.format==="excel"){
        const mapping=detectMapping(source.columns);
        fields=["description","color","image","kind","quiz","quizPassMinimum","status","taskStageId","done"].filter(field=>{
          const column=(mapping as any)[field]||"__"+field;
          return raw[column]!==undefined&&raw[column]!=="";
        });
        if(Object.hasOwn(raw,"__props")){
          const rest=Object.keys(raw).filter(key=>/^__props[1-9]\d*$/.test(key)).sort((a,b)=>Number(a.slice(7))-Number(b.slice(7)));
          const json=String(raw.__props??"")+rest.map(key=>String(raw[key]??"")).join("");
          properties=json?rawPropertyPaths(JSON.parse(json)):[];
        }else properties=properties.filter(path=>path.length===1&&raw[path[0]]!==undefined&&raw[path[0]]!=="");
      }
      presence[node.id]={fields,properties};
    }
  } else if (source.records) {
    if(source.metadata&&!settings.useMetadata)
      addImportIssue(issues,"repair",messages.importSafetyPartial,"JSON / XLSX",messages.someSourceMetadataIsMissingReviewThe,messages.importSafetyPartial);
    let mapping=settings.mapping||detectMapping(source.columns);
    let records=source.records;
    const pathColumn=source.columns.find(key=>(matchMode||mapping.name===key)&&importPathAliases.includes(key.toLocaleLowerCase()));
    if(pathColumn){
      const built=new Map<string,{row:Record<string,unknown>;explicit:boolean}>();
      function key(parts:string[]){return JSON.stringify(parts.map(canonicalListName));}
      const pathName="__aghsan_path_name",pathId="__aghsan_path_id",pathParent="__aghsan_path_parent";
      if(source.columns.some(c=>[pathName,pathId,pathParent].includes(c)))throw Error(messages.invalidNodeData);
      for(const row of records){
        const marker=row[pathColumn];
        if(typeof marker!=="string"||!marker.trim())throw Error(messages.bulkImageUnmatched);
        const parts=marker.split("›").map(x=>x.trim());
        if(parts.some(x=>!x))throw Error(messages.bulkImageUnmatched);
        for(let i=1;i<=parts.length;i++){
          const path=parts.slice(0,i),id=key(path),explicit=i===parts.length;
          const prior=built.get(id);
          if(explicit&&prior?.explicit)throw Error(messages.bulkUpdateDuplicateTarget+" / "+marker);
          if(!prior||explicit)built.set(id,{explicit,row:{...(explicit?row:{}),[pathName]:path.at(-1),[pathId]:prior?.row[pathId]??crypto.randomUUID(),[pathParent]:i>1?built.get(key(path.slice(0,-1)))!.row[pathId]:""}});
        }
      }
      records=[...built.values()].map(item=>item.row);
      mapping={...mapping,name:pathName,id:pathId,parentId:pathParent,depth:"",properties:mapping.properties.filter(k=>k!==pathColumn)};
    }
    const pathEdits=matchMode&&pathColumn?["name","quizPrompt","quizOptions","dataTranslations"].filter(key=>source.columns.includes(key)):[];
    if(pathEdits.length)mapping={...mapping,properties:mapping.properties.filter(key=>!pathEdits.includes(key))};
    const translationsColumn=matchMode&&!pathColumn&&source.columns.includes("dataTranslations")?"dataTranslations":undefined;
    if(translationsColumn)mapping={...mapping,properties:mapping.properties.filter(key=>key!==translationsColumn)};
    const selected=new Set([...Object.values(mapping).flat().filter(v=>typeof v==="string"),"__id","__parent",...(pathColumn?[pathColumn,settings.mapping?.name??""]:[]),...(translationsColumn?[translationsColumn]:[]),...pathEdits]);
    // Only non-empty fields omitted by an actual mapping are consequential.
    for(const key of source.columns.filter(key=>!selected.has(key))){
      if(source.records.some(row=>row[key]!==undefined&&row[key]!==null&&String(row[key]).trim()))
        addImportIssue(issues,"repair",messages.importSafetyOmittedField,key,key,messages.importSafetySkipped);
    }
    nodes = recordsToNodes(
      records,
      mapping,
      location.origin,
      warnings,
      images,
      issues,
      matchMode?presence:undefined,
    );
    if(pathColumn&&source.matchedPathUpdate)for(const node of nodes)if(presence[node.id])presence[node.id].strictExisting=true;
    if(pathEdits.length){
      const validRows=records.filter(row=>String(row[mapping.name]??"").trim());
      nodes.forEach((node,index)=>{
        const row=validRows[index];
        const edits:NonNullable<ImportPresence[string]["pathEdits"]>={};
        for(const field of pathEdits as ("name"|"quizPrompt"|"quizOptions"|"dataTranslations")[]){
          if(!Object.hasOwn(row,field)||field==="dataTranslations"&&row[field]===null||row[field]===""||field==="name"&&String(row[field]).trim()===node.name)continue;
          const value=row[field];
          edits[field]=field==="dataTranslations"&&Array.isArray(value)?JSON.stringify(value):value as any;
        }
        if(Object.keys(edits).length&&presence[node.id])presence[node.id].pathEdits=edits;
      });
    }
    if(translationsColumn){
      const validRows=records.filter(row=>String(row[mapping.name]??"").trim());
      nodes=nodes.map((node,index)=>{
        const value=validRows[index]?.[translationsColumn];
        if(value==null||value==="")return node;
        return {...node,dataTranslations:validateTreeTextTranslations(typeof value==="string"?JSON.parse(value):value)};
      });
    }
  } else if (source.nodes && source.format === "word" && settings.template === "{{name}}") {
    nodes = structuredClone(source.nodes);
    Object.assign(images, source.images);
    for(const node of nodes)presence[node.id]={fields:[...(node.description?["description"]:[]),...(node.image?["image"]:[])],properties:rawPropertyPaths(node.props)};
  } else {
    nodes = textToNodes(source.text || "", {
      template: settings.template,
      indent: settings.indent,
      origin: location.origin,
      issues,
      presence,
    });
    parsedTextTemplate = true;
  }
  if (!definitions) {
    // Text templates may name an existing field or paste its export ID. Use
    // that field's real type when importing into a tree; structured input
    // still owns its schema and plain text to a new tree still infers types.
    const destination = parsedTextTemplate || matchMode ? destinationDefinitions || [] : [];
    // Explicit stable IDs address fields at any depth. Name tokens retain the
    // original root-field grammar; nested names alone can be ambiguous.
    const byId = new Map<string, PropertyDefinition[]>();
    const index = (fields: PropertyDefinition[], parents: PropertyDefinition[] = []) => {
      for (const field of fields) {
        const path = [...parents, field];
        byId.set(field.id, path);
        index(field.children, path);
      }
    };
    index(destination);
    const byName = new Map(destination.map((d) => [d.name, [d]]));
    const existing = (name: string) => byId.get(name) || byName.get(name);
    const matchDestination =
      !!destination.length && nodes.some((n) => n.props.some((p) => existing(p.name)));
    const inferred = inferDefinitions(
      matchDestination
        ? nodes.map((n) => ({ ...n, props: n.props.filter((p) => !existing(p.name)) }))
        : nodes,
    );
    if(source.archiveMedia){
      function markFile(defs:PropertyDefinition[],props:Node["props"][]){
        for(const d of defs){const found=props.flat().filter(p=>p.name===d.name||p.id===d.id);
          const values=found.flatMap(p=>propertyValues(p)).filter(Boolean);
          if(values.length&&values.every(v=>Object.hasOwn(source.archiveMedia!,v)))d.type="file";
          markFile(d.children,found.map(p=>p.children));
        }
      }
      markFile(inferred,nodes.map(n=>n.props));
    }
    if (matchDestination) {
      for (const d of inferred) d.id = crypto.randomUUID();
      nodes = nodes.map((n) => {
        const props: Node["props"] = [];
        const assigned = new Set<string>();
        for (const p of n.props) {
          const path = existing(p.name);
          if (!path) { props.push(p); continue; }
          let siblings = props;
          for (const [i, d] of path.entries()) {
            let item = siblings.find((field) => field.id === d.id);
            if (!item) {
              item = { id: d.id, name: d.name, value: "", children: [] };
              siblings.push(item);
            }
            if (i === path.length - 1) {
              if(matchMode&&presence[n.id]){
                const propertyPath=presence[n.id].properties.findIndex(path=>path.length===1&&path[0]===p.name);
                if(propertyPath>=0)presence[n.id].properties[propertyPath]=path.map(d=>d.name);
              }
              if (assigned.has(d.id)) throw Error(messages.propertyNamesAndIdsMustBeUnique);
              assigned.add(d.id);
              item.value = p.value;
              if(p.values!==undefined)item.values=[...p.values];
            }
            siblings = item.children;
          }
        }
        return { ...n, props };
      });
    }
    definitions = matchDestination ? [...destination, ...inferred] : inferred;
    nodes = normalizeProperties(nodes, definitions);
    const pending = [...inferred];
    while (pending.length) {
      const d = pending.pop()!;
      pending.push(...d.children);
      if (d.type === "text") {
        const values = nodes.flatMap(n=>propertyValues(findNodeProperty(n.props,d.id))).filter(v=>v.trim());
        if (values.length && values.every((v) => /^-?\d+(\.\d+)?$/.test(v))) d.type = "number";
      }
    }
  }
  // Explicit native metadata may not have passed value normalization yet;
  // generic numeric inference can also make two spellings equivalent.
  if(definitions&&nodes.some(node=>hasDuplicatePropertyValues(node.props,definitions)))
    throw Error(messages.duplicatePropertyValues);
  return {
    nodes,
    definitions,
    images,
    warnings: [...new Set(warnings)],
    issues: mergeImportIssues(issues,source.warnings.filter(w=>w===messages.structureIsInferredFromWordHeadingsAnd||w===messages.pdfAndImageImportIsApproximateReview).map(message=>({severity:"warning" as const,message,affected:source.format}))),
    color: source.color,
    presence,
  };
}
