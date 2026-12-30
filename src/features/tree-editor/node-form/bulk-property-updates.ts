import type {Node,Property,Tree} from '../../../domain/trees/model';
import type {PropertyDefinition} from '../../../domain/properties/tree-properties';
import {definitionColumns,inferDefinitions} from '../../../domain/properties/tree-properties';
import {propertyApplies} from '../../../domain/properties/property-applicability';
import {populatedPropertyValues,propertyValueIdentity} from '../../../domain/properties/multiple-property-values';
import {nodeTranslationFields} from '../../../domain/trees/manual-data-translations';
import {validateTreeTextTranslations,type TreeTextTranslation} from '../../../domain/trees/translated-tree-text';
import {hasQuizOptions,normalizeQuiz} from '../../../domain/trees/quiz';
import {canonicalNodePath} from '../../../domain/trees/unique-node-path';
import {validateTreeCandidate} from '../../../domain/trees/validate-tree-candidate';
import {messages as m} from '../../../shared/i18n/translations';
import {imageTargets} from './bulk-image-attachments';
export type Value=string|number|boolean|null|(string|number|boolean)[];
export type UpdateRow=Record<string,Value>;
const norm=(s:string)=>s.normalize('NFC').trim();
const limit=2000;
function record(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==='object'&&!Array.isArray(value);}
function validValue(x:unknown):x is Value{return x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x)||Array.isArray(x)&&x.every(v=>typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v));}
function validateRows(input:unknown):UpdateRow[]{
  if(!Array.isArray(input)||!input.length||input.length>limit)throw Error(m.bulkUpdateInvalidData);
  return input.map(row=>{if(!record(row)||Object.keys(row).length>101||!Object.values(row).every(validValue)||Object.keys(row).some(k=>!k.trim()))throw Error(m.bulkUpdateInvalidData);return Object.fromEntries(Object.entries(row)) as UpdateRow;});
}
function delimited(text:string,delimiter:string){
  const data:string[][]=[];let row:string[]=[],value='',quoted=false,closed=false;
  const push=()=>{row.push(value);value='';closed=false;};const end=()=>{push();data.push(row);row=[];};
  for(let i=0;i<text.length;i++){
    const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){value+='"';i++;}else if(c==='"'){quoted=false;closed=true;}else value+=c;continue;}
    if(c==='"'&&!value&&!closed){quoted=true;continue;}if(c===delimiter){push();continue;}if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;end();continue;}if(closed||c==='"')throw Error(m.bulkUpdateInvalidData);value+=c;
  }
  if(quoted)throw Error(m.bulkUpdateInvalidData);if(value||row.length||closed)end();
  const headers=data.shift()?.map(norm)??[];if(!headers.length||headers.some(h=>!h)||new Set(headers).size!==headers.length)throw Error(m.bulkUpdateInvalidData);
  return validateRows(data.filter(r=>r.some(v=>v!=='' )).map(r=>{if(r.length!==headers.length)throw Error(m.bulkUpdateInvalidData);return Object.fromEntries(headers.map((h,i)=>[h,r[i]]));}));
}
export function parseBulkUpdates(source:string):UpdateRow[]{
  const text=source.replace(/^\ufeff/,'').replace(/(?:\r?\n)+$/,'');if(!text.trim()||text.length>8_000_000)throw Error(m.bulkUpdateInvalidData);
  if(text.trimStart()[0]==='['||text.trimStart()[0]==='{'){
    let raw:unknown;try{raw=JSON.parse(text);}catch{throw Error(m.bulkUpdateInvalidData);}
    return validateRows(record(raw)?raw.rows:raw);
  }
  const first=text.split(/\r?\n/,1)[0];return delimited(text,first.includes('\t')?'\t':first.includes(';')&&!first.includes(',')?';':',');
}
export async function readBulkUpdateFile(file:File){
  if(file.size>8_000_000)throw Error(m.bulkUpdateInvalidData);
  if(!/\.xlsx$/i.test(file.name))return parseBulkUpdates(await file.text());
  const ExcelJS=(await import('exceljs')).default;const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(await file.arrayBuffer());
  const sheet=workbook.worksheets.find(s=>!s.name.startsWith('_'));if(!sheet||sheet.rowCount>limit+1||sheet.columnCount>101)throw Error(m.bulkUpdateInvalidData);
  const headers=Array.from({length:sheet.columnCount},(_,i)=>norm(sheet.getCell(1,i+1).text));if(headers.some(h=>!h)||new Set(headers).size!==headers.length)throw Error(m.bulkUpdateInvalidData);
  const rows=[];for(let i=2;i<=sheet.rowCount;i++){const cells=headers.map((_,j)=>sheet.getCell(i,j+1).text);if(cells.some(Boolean))rows.push(Object.fromEntries(headers.map((h,j)=>[h,cells[j]])));}return validateRows(rows);
}
export function updateFields(tree:Tree){
  const defs=tree.propertyDefinitions??inferDefinitions(tree.nodes);
  const quiz=tree.type==='quiz'||tree.nodes.some(node=>node.kind==='item'&&!!node.quiz);
  const quizFields=quiz?[{key:'quizPrompt',label:m.quizPrompt,name:m.quizPrompt},{key:'quizOptions',label:m.quizOptions,name:m.quizOptions}]:[];
  return [{key:'name',label:m.name,name:m.name},{key:'description',label:m.description,name:m.description},{key:'color',label:m.color,name:m.color},{key:'image',label:m.nodeImage,name:m.nodeImage},{key:'dataTranslations',label:m.bulkUpdateTranslations,name:m.bulkUpdateTranslations},...quizFields,...definitionColumns(defs).filter(({definition:d})=>!d.readOnly&&d.defaultMode!=='childrenSum').map(({key,label,definition})=>({key,label,name:definition.name}))];
}
export type UpdateMode='replace'|'merge';
const scalar=(v:Value)=>v===null?'':Array.isArray(v)?null:String(v);
function findProperty(props:readonly Property[],id:string):Property|undefined{for(const p of props){if(p.id===id)return p;const child=findProperty(p.children,id);if(child)return child;}}
function setProperty(props:Property[],defs:PropertyDefinition[],id:string,value:Value,node:Node,mode:UpdateMode):Property[]{
  for(const d of defs){
    const previous=props.find(p=>p.id===d.id);if(d.id!==id&&!definitionColumns(d.children).some(c=>c.definition.id===id))continue;
    if(!propertyApplies(d,node))throw Error(m.bulkUpdateInvalidProperty);
    let next:Property={...previous,id:d.id,name:d.name,value:previous?.value??'',children:previous?.children??[]};
    if(d.id===id){
      if(d.type==='heading'||d.readOnly||d.defaultMode==='childrenSum')throw Error(m.bulkUpdateInvalidProperty);
      if(Array.isArray(value)&&!d.multiple)throw Error(m.bulkUpdateInvalidProperty);
      let entries=value===null?[]:Array.isArray(value)?value.map(String):[String(value)];
      if(d.multiple&&mode==='merge'&&value!==null){
        const seen=new Set<string>();
        entries=[...populatedPropertyValues(previous),...entries].filter(v=>{
          const identity=propertyValueIdentity(v,d);
          if(identity===undefined||seen.has(identity))return false;
          seen.add(identity);return true;
        });
      }
      const old=populatedPropertyValues(previous);
      if(old.length===entries.length&&old.every((v,i)=>v===entries[i]))return props;
      next={...next,value:entries[0]??'',...(d.multiple?{values:entries}:{}),...(previous?.value===entries[0]?{}:{translations:undefined})};
    }else next.children=setProperty(next.children,d.children,id,value,node,mode);
    return previous?props.map(p=>p.id===d.id?next:p):[...props,next];
  }throw Error(m.bulkUpdateInvalidProperty);
}
/** Correct OCR text without making a new quiz question or editing its grading.
 * Choice arrays are positional, never merged, split heuristically, sorted or
 * deduplicated. A serialized JSON array is also usable in CSV/XLSX cells. */
export function orderedQuizChoices(value:Value,before:readonly string[]):string[]{
  let input:unknown=value;
  if(typeof value==='string'){
    try{input=JSON.parse(value);}catch{throw Error(m.bulkUpdateQuizChoices);}
  }
  if(!Array.isArray(input)||input.length!==before.length||input.some(v=>typeof v!=='string'))throw Error(m.bulkUpdateQuizChoices);
  const choices=(input as string[]).map(v=>v.trim());
  const old=before.map(v=>v.trim());
  for(let i=0;i<choices.length;i++){
    // Preserve the actual answer slots, including any legacy empty placeholder.
    if(!!choices[i]!==!!old[i])throw Error(m.bulkUpdateQuizChoices);
    // A previous unique text showing up elsewhere is a detected reordering,
    // not an OCR spelling correction. Keep its original answer index.
    const first=old.indexOf(choices[i]);
    if(choices[i]&&first>=0&&old.lastIndexOf(choices[i])===first&&first!==i)throw Error(m.bulkUpdateQuizChoices);
  }
  return choices;
}
export function quizChoicePreview(choices:readonly string[]){return choices.map((v,i)=>(i+1)+'. '+(v||'—')).join(' · ');}


/** Import translated variants without replacing the source strings, matching only
 * translatable text already present on the same node. */
export function translatedVariants(node:Node,definitions:PropertyDefinition[],value:Value,mode:UpdateMode):TreeTextTranslation[]{
  if(typeof value!=='string')throw Error(m.bulkUpdateTranslationInvalid);
  let input:unknown;
  try{input=JSON.parse(value);}catch{throw Error(m.bulkUpdateTranslationInvalid);}
  const rows=validateTreeTextTranslations(input);
  const fields=new Set(nodeTranslationFields(node,definitions).map(f=>f.source.trim()));
  if(!rows.length||rows.some(row=>!fields.has(row.source)||!Object.keys(row.values).length))throw Error(m.bulkUpdateTranslationInvalid);
  const before=new Map((node.dataTranslations??[]).map(row=>[row.source,row.values]));
  for(const row of rows)before.set(row.source,mode==='merge'?{...before.get(row.source),...row.values}:row.values);
  return validateTreeTextTranslations([...before].map(([source,values])=>({source,values})));
}
export function translationPreview(rows:TreeTextTranslation[]|undefined){return (rows??[]).map(row=>Object.entries(row.values).map(([lang,value])=>lang+': '+value).join(' · ')).join(' | ');}

export type Mapping={column:string;field:string};
export function planPropertyUpdates(tree:Tree,rows:UpdateRow[],matchColumn:string,mapping:Mapping[],mode:UpdateMode='merge',clearOmitted=false){
  const defs=tree.propertyDefinitions??inferDefinitions(tree.nodes);const targetPaths=imageTargets(tree.nodes);const nodes=tree.nodes.filter(n=>!n.shortcutTo);const pathById=new Map(targetPaths.map(t=>[t.id,t.path]));const fields=new Map(updateFields(tree).map(f=>[f.key,f]));
  const errors=new Map<number,string>();const previews:{row:number;path:string;changes:{field:string;before:string;after:string}[]}[]=[];const changed=new Map<string,Node>();
  const selected=mapping.filter(x=>x.field&&x.column!==matchColumn).sort((a,b)=>Number(a.field==='dataTranslations')-Number(b.field==='dataTranslations'));
  if(!matchColumn||!selected.length||selected.some(x=>!fields.has(x.field))||new Set(selected.map(x=>x.field)).size!==selected.length)return {errors:new Map([[0,m.bulkUpdateInvalidMapping]]),previews,nodes:tree.nodes};
  const seen=new Set<string>();
  const matchIndex=new Map<string,Node[]>();
  for(const node of nodes){
    const key=canonicalNodePath(pathById.get(node.id)??'');
    if(key)matchIndex.set(key,[...(matchIndex.get(key)??[]),node]);
  }
  rows.forEach((row,i)=>{try{
    const raw=row[matchColumn];const marker=raw===undefined?null:scalar(raw);if(!marker?.trim())throw Error(m.bulkImageUnmatched);
    const found=matchIndex.get(canonicalNodePath(marker))??matchIndex.get(canonicalNodePath(marker.replace(/\s*\/\s*/g,' › ')))??[];
    if(found.length!==1)throw Error(m.bulkImageUnmatched);const n=found[0];if(seen.has(n.id))throw Error(m.bulkUpdateDuplicateTarget);seen.add(n.id);
    let next={...n};const changes=[];
    for(const {column,field} of selected){
      // Missing/blank cells never clear data implicitly. Replace-mode users
      // may explicitly choose to clear mapped fields, with a before/after preview.
      const supplied=Object.hasOwn(row,column);
      const rawValue=supplied?row[column]:undefined;
      const blank=rawValue===undefined||rawValue==='';
      if(blank&&!(mode==='replace'&&clearOmitted))continue;
      const value=blank?null:rawValue!;
      if(field.startsWith('p:')){
        const id=field.slice(2);const beforeValues=populatedPropertyValues(findProperty(next.props,id));next.props=setProperty(next.props,defs,id,value,n,mode);const afterValues=populatedPropertyValues(findProperty(next.props,id));if(JSON.stringify(beforeValues)!==JSON.stringify(afterValues))changes.push({field:fields.get(field)!.label,before:beforeValues.join(' | '),after:afterValues.join(' | ')});
      }else if(field==='dataTranslations'){
        // A missing or null translation cell never erases an unrelated language.
        if(value===null)continue;
        const variants=translatedVariants(next,defs,value,mode);
        if(JSON.stringify(variants)!==JSON.stringify(next.dataTranslations??[])){
          changes.push({field:fields.get(field)!.label,before:translationPreview(next.dataTranslations),after:translationPreview(variants)});
          next={...next,dataTranslations:variants};
        }
      }else if(field==='quizPrompt'||field==='quizOptions'){
        const quiz=next.quiz;
        if(!quiz||next.kind!=='item')throw Error(m.bulkUpdateInvalidProperty);
        if(field==='quizPrompt'){
          if(typeof value!=='string'||!value.trim())throw Error(m.bulkUpdateInvalidProperty);
          const prompt=value.trim();
          normalizeQuiz({...quiz,prompt});
          if(prompt!==quiz.prompt){changes.push({field:fields.get(field)!.label,before:quiz.prompt,after:prompt});next={...next,quiz:{...quiz,prompt}};}
        }else{
          if(!hasQuizOptions(quiz.kind))throw Error(m.bulkUpdateInvalidProperty);
          const choices=orderedQuizChoices(value,quiz.choices);
          normalizeQuiz({...quiz,choices});
          if(JSON.stringify(choices)!==JSON.stringify(quiz.choices)){
            changes.push({field:fields.get(field)!.label,before:quizChoicePreview(quiz.choices),after:quizChoicePreview(choices)});
            next={...next,quiz:{...quiz,choices}};
          }
        }
      }else if(field==='name'||field==='description'||field==='color'||field==='image'){
        const val=scalar(value);if(val===null||field==='name'&&!val.trim()||field==='color'&&!/^#[0-9a-f]{6}$/i.test(val))throw Error(m.bulkUpdateInvalidProperty);
        if(next[field]!==val){changes.push({field:fields.get(field)!.label,before:next[field],after:val});next={...next,[field]:val,...(field==='name'?{temporaryLevel:undefined}:{})};}
      }
    }
    if(changes.length){changed.set(n.id,next);previews.push({row:i+1,path:pathById.get(n.id)!,changes});}
  }catch(error){errors.set(i+1,error instanceof Error?error.message:m.bulkUpdateInvalidProperty);}});
  let result=tree.nodes.map(n=>changed.get(n.id)??n);
  if(!errors.size&&changed.size){try{result=validateTreeCandidate({nodes:result,definitions:defs,nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes,baseline:tree.nodes,priorDefinitions:tree.propertyDefinitions,priorNodeLevels:tree.nodeLevels,priorRelationTypes:tree.relationTypes}).nodes;}catch(error){errors.set(0,error instanceof Error?error.message:m.bulkUpdateInvalidProperty);}}
  return {errors,previews,nodes:errors.size?tree.nodes:result};
}
