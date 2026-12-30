import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToString} from 'react-dom/server';
import {act,create} from 'react-test-renderer';
import {mockOpenPopoverDocument} from './helpers/ui-controls.mjs';
import {readFileSync} from 'node:fs';
import postcss from 'postcss';
import FilePropertyInput from '../src/features/tree-editor/components/fields/FilePropertyInput.tsx';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
import {validPropertyDate,validPropertyFile,propertyDateValue,treeMediaIds,remapTreeMedia} from '../src/domain/properties/typed-property-values.ts';
import {validateDefinitions,normalizeProperties} from '../src/domain/properties/tree-properties.ts';
import {compileLogicFilter} from '../src/domain/filtering/advanced-filter.ts';
import {compileFilter,defaultRule} from '../src/domain/filtering/filtering.ts';
import {isNodeAuditDateColumn,nodeAuditDateFilterValue} from '../src/domain/trees/node-audit-columns.ts';
import {createTreeNodeComparator} from '../src/features/tree-editor/tree-sort.ts';
import {encodeLibraryArchive,decodeLibraryArchive,mediaPath} from '../src/domain/library/library-archive.ts';
import DatePropertyInput from '../src/shared/ui/DatePropertyInput.tsx';
import {propertyTypes,propertyTypeGroups,propertyTypeLabels,propertyTypeGroupLabels} from '../src/domain/properties/property-types.ts';
import {propertyTypeOptions} from '../src/shared/ui/PropertyTypeOptions.tsx';
import {propertyTreeDefinitions,propertyMeta,makePropertyTree,propertyRowKey} from '../src/domain/properties/property-tree.ts';
import {dictionary} from '../src/shared/i18n/translations.ts';
import KeyboardPopover from '../src/shared/ui/KeyboardPopover.tsx';
import {PropertyValueFields} from '../src/features/tree-editor/components/fields/properties.tsx';
import {FilterValueInput} from '../src/features/tree-editor/components/toolbar/FilterControl.tsx';
const id='01234567-0123-0123-0123-012345678900', link='/api/media?id='+id;
const defs=validateDefinitions([{id:'d',name:'Date',type:'date',options:[],children:[]},{id:'f',name:'Document',type:'file',options:[],children:[]}]);
const node=(date='2024-02-29T13:45',file=link)=>({id:'node',name:'Node',kind:'item',parentId:null,order:0,image:'',description:'',color:'#123456',props:[{id:'d',name:'Date',value:date,children:[]},{id:'f',name:'Document',value:file,children:[]}]});
test('property types share one distinct ordered grouping in all three languages',()=>{
 assert.deepEqual(propertyTypeGroups.flatMap(g=>g.types),[...propertyTypes]);
 assert.deepEqual(propertyTreeDefinitions().find(d=>d.id===propertyMeta.type).options,[...propertyTypes]);
 assert.equal(new Set(propertyTypes).size,9);
 for(const language of ['ar','de','en']){
  const t=m=>dictionary[m]?.[language]??m;
  const groups=propertyTypeOptions(t);
  assert.deepEqual(groups.map(g=>g.props.label),propertyTypeGroups.map(g=>t(g.label)));
  assert.deepEqual(groups.flatMap(g=>g.props.children.map(item=>item.props.value)),[...propertyTypes]);
  assert.deepEqual(groups.flatMap(g=>g.props.children.map(item=>item.props.children)),propertyTypes.map(type=>t(propertyTypeLabels[type])));
  assert.equal(Object.keys(propertyTypeGroupLabels(t)).length,9);
 }
});
test('date and file values validate without timezone shifts or arbitrary URLs',()=>{
 for(const v of ['','0001-01-01','2024-02-29','2024-02-29T23:59']) assert(validPropertyDate(v),v);
 for(const v of ['0000-01-01','2026-02-29','2024-02-30','2024-04-31','2024-02-29T24:00','2024-02-29T00:60','2024-02-29T12:00Z']) assert(!validPropertyDate(v),v);
 assert.equal(propertyDateValue('2024-02-29T13:45','de-DE'),'29.02.2024, 13:45');
 assert(validPropertyFile(link)); assert(!validPropertyFile('https://evil.example/'+id));
 assert.equal(normalizeProperties([node()],defs)[0].props[0].value,'2024-02-29T13:45');
 assert.throws(()=>normalizeProperties([node('2026-02-29')],defs));
 assert.throws(()=>normalizeProperties([node('2024-01-01','https://evil.example/file')],defs));
 assert.throws(()=>validateDefinitions([{...defs[1],defaultMode:'constant',defaultValue:link}]));
 assert.equal(validateDefinitions([{...defs[0],defaultMode:'constant',defaultValue:'2024-02-29'}])[0].defaultValue,'2024-02-29');
});
test('date ranges include whole boundary days, partial bounds and precise minutes',()=>{
 const range=(value,upperValue)=>compileFilter({...defaultRule('date'),value,upperValue},'date');
 const today=range('2024-02-29','2024-02-29');
 for(const v of ['2024-02-29','2024-02-29T00:00','2024-02-29T23:59']) assert(today.test(v));
 assert(!today.test('2024-03-01'));assert(!today.test(''));
 assert(range('','2024-02-29').test('2024-02-29T23:59'));
 assert(range('2024-02-29','').test('2025-01-01'));
 const timed=range('2024-02-29T12:10','2024-02-29T12:12');
 assert(timed.test('2024-02-29T12:10'));assert(timed.test('2024-02-29T12:12'));assert(!timed.test('2024-02-29T12:13'));
 assert(range('2023-02-29','').error);
 const advanced=compileLogicFilter({expressions:[],result:'{{p:d}} >= "2024-02-29" AND {{p:d}} <= "2024-02-29"'},['p:d']);
 assert.equal(advanced.error,null);assert(advanced.test(()=> '2024-02-29T23:59'));assert(!advanced.test(()=> '2024-03-01'));

 for(const dir of [1,-1]){
   const cmp=createTreeNodeComparator({sort:{key:'p:d',dir},language:'de',groupedShortcutView:false,fieldInfo:()=>({type:'date',options:[]}),cell:n=>n.props[0].value,filterValue:n=>n.props[0].value,auditFor:()=>undefined});
   const values=['2024-02-29T12:12','','2024-02-29','2023-01-01'].map(v=>node(v)).sort(cmp).map(n=>n.props[0].value);
   assert.deepEqual(values,dir===1?['2023-01-01','2024-02-29','2024-02-29T12:12','']:['2024-02-29T12:12','2024-02-29','2023-01-01','']);
 }
});
test('real property editor and date filter render calendar and optional minute controls',async()=>{
 const date=renderToString(React.createElement(DatePropertyInput,{value:'2024-02-29T13:45',onValueChange(){},label:'Date',t:s=>s}));
 assert(date.includes('type="date"'));assert(date.includes('type="time"'));assert(date.includes('step="60"'));
 const html=renderToString(React.createElement(PropertyValueFields,{definitions:defs,value:node('2024-02-29','').props,onChange(){}}));
 assert(html.includes('type="date"'));assert(html.includes('type="time"'));assert(html.includes('type="file"'));
 const filter=renderToString(React.createElement(FilterValueInput,{rule:defaultRule('date'),type:'date',options:[],label:'Date',onChange(){}}));
 assert.equal((filter.match(/date-property-trigger/g)||[]).length,2);assert(filter.includes("date-range-filter"));assert(filter.includes("date-range-separator"));assert(!filter.includes("numeric-range-filter"));assert(!filter.includes('type="time"'));
 let editor,value='';await act(async()=>{editor=create(React.createElement(DatePropertyInput,{value:'2024-02-29',onValueChange:v=>value=v,label:'Date',t:s=>s}));});
 const clock=editor.root.findAllByType('input').find(i=>i.props.type==='time');
 await act(async()=>clock.props.onChange({target:{value:'13:46'}}));assert.equal(value,'2024-02-29T13:46');
 await act(async()=>editor.unmount());
 const restore=mockOpenPopoverDocument();
 try {
  await act(async()=>{editor=create(React.createElement(FilterValueInput,{rule:defaultRule('date'),type:'date',options:[],label:'Date',onChange:r=>value=r.value}));});
  const trigger=editor.root.findAllByType('button').find(b=>b.props.className?.includes('date-property-trigger'));
  await act(async()=>trigger.props.onClick({defaultPrevented:false}));
  assert(editor.root.findAllByType('button').find(b=>b.props.className?.includes('date-property-trigger')).props['aria-expanded']);
  // Radix Presence cannot mount into a DOM-free renderer. Verify the real
  // open trigger state and the exact native controls passed to its popover.
  const nativeMarkup=renderToString(editor.root.findAllByType(KeyboardPopover)[0].props.children);
  assert(nativeMarkup.includes('type="date"'));assert(nativeMarkup.includes('type="time"'));
  await act(async()=>editor.unmount());
 } finally {restore();}
 const request=globalThis.fetch;
 try {
   globalThis.fetch=async (url,options)=>{assert.equal(url,'/api/media');assert.equal(options.method,'POST');assert.equal(options.body.get('file').name,'file.pdf');return new Response(JSON.stringify({url:link}),{status:200});};
   await act(async()=>{editor=create(React.createElement(FilePropertyInput,{value:'',onValueChange:v=>value=v,label:'File',t:s=>s}));});
   await act(async()=>editor.root.findByType('input').props.onChange({currentTarget:{files:[new File(['%PDF-1'],'file.pdf')],value:''}}));
   assert.equal(value,link);await act(async()=>editor.unmount());
 } finally {globalThis.fetch=request;}

});
test('custom property filling puts the name, required marker and unchanged type in one logical row',()=>{
 const schema=validateDefinitions([
  {id:'group',name:'Group',type:'heading',options:[],children:[{id:'count',name:'Count',type:'number',required:true,options:[],children:[]}]},
  {id:'text',name:'Very long property name for a narrow nested field',type:'multiline',options:[],children:[],multiple:true},
  {id:'link',name:'Website',type:'link',options:[],children:[]},
 ]);
 const html=renderToString(React.createElement(PropertyValueFields,{definitions:schema,value:[],onChange(){}}));
 assert.equal((html.match(/class="property-value-title"/g)||[]).length,4);
 assert.equal((html.match(/class="muted property-type"/g)||[]).length,4);
 assert.match(html,/<span class="property-value-title"><span class="property-value-name"><bdi>Count<\/bdi><span aria-hidden="true" class="required-mark"> \*<\/span><\/span><span class="muted property-type">[^<]+<\/span><\/span><input[^>]*aria-label="Count"/);
 assert.match(html,/<div class="multiple-property-field"><span class="property-value-title">/);
 assert.match(html,/<bdi>Website<\/bdi><\/span><span class="muted property-type">[^<]+<\/span><\/span>/);
 const css=postcss.parse(readFileSync('src/shared/styles/controls.css','utf8'));
 const get=selector=>{let declarations;css.walkRules(rule=>{if(rule.selector===selector)declarations=Object.fromEntries(rule.nodes.filter(n=>n.type==='decl').map(n=>[n.prop,n.value]));});return declarations;};
 assert.equal(get('.property-value-title').display,'flex');
 assert.equal(get('.property-value-title')['align-items'],'baseline');
 assert.equal(get('.property-value-name')['min-inline-size'],'0');
 assert.equal(get('.property-value-name')['overflow-wrap'],'anywhere');
 assert.equal(get('.property-value-title > .property-type')['overflow-wrap'],'anywhere');
 assert.equal(get('.property-type')['font-size'],'0.8rem');
});
test('compact date range has isolated one-row sizing and preserves numeric range layout',()=>{
 const css=postcss.parse(readFileSync('src/features/tree-editor/styles/table-tools.css','utf8'));
 const shared=postcss.parse(readFileSync('src/shared/styles/controls.css','utf8'));
 const get=(root,selector)=>{let rules;root.walkRules(rule=>{if(rule.selector===selector)rules=Object.fromEntries(rule.nodes.filter(n=>n.type==='decl').map(n=>[n.prop,n.value]));});return rules;};
 assert.equal(get(css,'.numeric-range-filter').display,'flex');
 assert.equal(get(css,'.numeric-range-filter > input')['flex'],'1 1 0');
 assert.equal(get(css,'.numeric-range-filter > span')['flex'],'none');
 assert.equal(get(css,'.date-range-filter').display,'grid');
 assert.equal(get(css,'.date-range-filter')['grid-template-columns'],'minmax(0,1fr) auto minmax(0,1fr)');
 assert.equal(get(css,'.date-range-filter > .date-property-trigger')['block-size'],'32px');
 assert.equal(get(shared,'.date-property-input')['grid-template-columns'],'minmax(0, 3fr) minmax(0, 2fr)');
 assert.equal(get(shared,'.date-property-trigger.field-menu-trigger')['min-inline-size'],'0');
});
test('audit timestamps filter by visible local date and sort by exact immutable time',()=>{
 const first=new Date(2026,1,1,23,59,1).getTime(), second=new Date(2026,1,1,23,59,59).getTime();
 assert(isNodeAuditDateColumn('nodeCreatedAt'));assert(isNodeAuditDateColumn('nodeUpdatedAt'));assert(!isNodeAuditDateColumn('nodeCreatedBy'));
 assert.equal(nodeAuditDateFilterValue({createdAt:first},'nodeCreatedAt'),'2026-02-01T23:59');
 assert.equal(nodeAuditDateFilterValue({updatedAt:second},'nodeUpdatedAt'),'2026-02-01T23:59');
 assert.equal(nodeAuditDateFilterValue({},'nodeUpdatedAt'),'');
 assert(compileFilter({...defaultRule('date'),value:'2026-02-01',upperValue:'2026-02-01'},'date').test(nodeAuditDateFilterValue({createdAt:second},'nodeCreatedAt')));
 const auditTree=makePropertyTree({id:'tree',name:'Tree',owner:'u',type:'content',nodes:[],propertyDefinitions:[]},'content',true,m=>m);
 for(const key of ['nodeCreatedAt','nodeUpdatedAt']){
  const row=auditTree.nodes.find(n=>propertyRowKey(n)===key);
  assert.equal(row.props.find(p=>p.id===propertyMeta.type).value,'date');
  assert.equal(row.props.find(p=>p.id===propertyMeta.readonly).value,'yes');
 }
 const values={first:{createdAt:first},second:{createdAt:second}};
 const cmp=createTreeNodeComparator({sort:{key:'nodeCreatedAt',dir:1},language:'de',groupedShortcutView:false,fieldInfo:()=>({type:'date',options:[]}),cell:()=>'',filterValue:()=>'',auditFor:id=>values[id]});
 assert.deepEqual([{id:'second'},{id:'empty'},{id:'first'}].sort(cmp).map(n=>n.id),['first','second','empty']);
});
test('library archive preserves attachment bytes and remaps nested file references',()=>{
 const original=node();assert.deepEqual(treeMediaIds([original]),[id]);
 const newId='01234567-0123-0123-0123-012345678901',replacement=remapTreeMedia(original,new Map([[id,newId]]));
 assert.equal(replacement.props[1].value,'/api/media?id='+newId);
 const manifest={format:'aghsan-library',version:1,folders:[],types:[],trees:[{id:'t',name:'tree',color:null,order:0,type:'content',folder:null,definitions:defs,nodes:[original]}],media:[{id,mime:'application/pdf',filename:'file.pdf'}]};
 const file=new Uint8Array([37,80,68,70,45,49]);
 const archive=decodeLibraryArchive(encodeLibraryArchive(manifest,{[mediaPath(id)]:file}));
 assert.equal(archive.archive.trees[0].nodes[0].props[1].value,link);
 assert.deepEqual(archive.files[mediaPath(id)],file);
 assert.throws(()=>decodeLibraryArchive(encodeLibraryArchive({...manifest,media:[]},{})));
 const secondId='01234567-0123-0123-0123-012345678902',secondLink='/api/media?id='+secondId;
 const multi={...original,props:original.props.map(p=>p.id==='f'?{...p,values:[link,secondLink]}:p)};
 assert.deepEqual(treeMediaIds([multi]),[id,secondId]);
 const multiManifest={...manifest,trees:[{...manifest.trees[0],definitions:[defs[0],{...defs[1],multiple:true}],nodes:[multi]}],media:[...manifest.media,{id:secondId,mime:'application/pdf',filename:'file-two.pdf'}]};
 const fileTwo=new Uint8Array([37,80,68,70,45,50]);
 const multiArchive=decodeLibraryArchive(encodeLibraryArchive(multiManifest,{[mediaPath(id)]:file,[mediaPath(secondId)]:fileTwo}));
 assert.deepEqual(multiArchive.archive.trees[0].nodes[0].props[1].values,[link,secondLink]);
 assert.deepEqual(multiArchive.files[mediaPath(secondId)],fileTwo);
 assert.throws(()=>decodeLibraryArchive(encodeLibraryArchive({...multiManifest,media:[manifest.media[0]]},{[mediaPath(id)]:file})));
 const multiReplacement=remapTreeMedia(multi,new Map([[id,newId],[secondId,id]]));
 assert.equal(multiReplacement.props[1].value,'/api/media?id='+newId);
 assert.deepEqual(multiReplacement.props[1].values,['/api/media?id='+newId,link]);
});
test("presence buttons render explicit labels on all filter types in Arabic English and German",async()=>{
 const FilterPresenceChoices=(await import("../src/features/tree-editor/components/toolbar/FilterPresenceChoices.tsx")).default;
 const {Preferences}=await import("../src/features/preferences/preferences.tsx");
 const {catalog}=await import("../src/shared/i18n/translations.ts");
 const priorDocument=globalThis.document;globalThis.document={documentElement:{dataset:{}}};
 try { for(const language of ["ar","en","de"])for(const type of ["text","number","date","select","selectText","tree"]){
   const initial=defaultRule(type);
   let next,ui;await act(()=>{ui=create(React.createElement(Preferences,{initialLanguage:language},React.createElement(FilterPresenceChoices,{rule:initial,type,onChange:r=>next=r})))});
   try{
     const has=ui.root.findByProps({"data-filter-presence":"notEmpty"});
     const no=ui.root.findByProps({"data-filter-presence":"empty"});
     assert.equal(has.findByType("bdi").children.join(""),catalog.hasAValue[language]);
     assert.equal(no.findByType("bdi").children.join(""),catalog.filterHasNoValue[language]);
     await act(()=>has.props.onClick());assert.equal(next.operator,"notEmpty");
     await act(()=>no.props.onClick());assert.equal(next.operator,"empty");
   }finally{await act(()=>ui.unmount());}
 } }finally{if(priorDocument)globalThis.document=priorDocument;else delete globalThis.document;}
});
test("link type stores an optional caption separately from the safe URL and rejects unsafe or duplicate targets",async()=>{
 const {encodePropertyLink,readPropertyLink,validPropertyLink,validatedPropertyLink,propertyLinkDisplay,propertyLinkSearchValues}=await import("../src/domain/properties/link-property-value.ts");
 const {propertyValueIdentity,duplicatePropertyValueIndices}=await import("../src/domain/properties/multiple-property-values.ts");
 const {localizedPropertyValue}=await import("../src/domain/properties/localized-tree-properties.ts");
 const {LinkPropertyValue,default:LinkPropertyInput}=await import("../src/features/tree-editor/components/fields/LinkPropertyInput.tsx");
 const raw=encodePropertyLink("https://example.com/a?b=1","Open me");
 assert.deepEqual(readPropertyLink(raw),{url:"https://example.com/a?b=1",label:"Open me"});
 assert.equal(propertyLinkDisplay(raw),"Open me");
 assert.deepEqual(propertyLinkSearchValues(raw),["Open me","https://example.com/a?b=1"]);
 assert(validPropertyLink(""));assert(validPropertyLink("  "));assert(validPropertyLink("https://example.com"));
 assert(validPropertyLink("www.example.com/a"));assert(validPropertyLink("example.com"));
 assert.equal(validatedPropertyLink("www.example.com/a").href,"https://www.example.com/a");
 assert.equal(validatedPropertyLink("example.com:8080/a").href,"https://example.com:8080/a");
 for(const value of ["/relative", "//example.com", "ftp://example.com", "mailto:a@example.com", "javascript:example.com", "example.com@evil.com", "example.com /test"])assert(!validPropertyLink(value),value);
 assert(!validPropertyLink("javascript:alert(1)"));assert(!validPropertyLink(encodePropertyLink("data:text/html,hi","bad")));
 assert(!validPropertyLink(encodePropertyLink("","caption only")));
 assert(!validPropertyLink("https://alice:secret@example.com"));
 const def=validateDefinitions([{id:"link",name:"Website",type:"link",options:[],children:[]}])[0];
 const n={...node(),props:[{id:"link",name:"Website",value:raw,children:[]}]};
 assert.equal(normalizeProperties([n],[def])[0].props[0].value,raw);
 assert.equal(localizedPropertyValue(n,n.props[0],"de","link"),"Open me");
 assert.throws(()=>normalizeProperties([{...n,props:[{...n.props[0],value:"javascript:alert(1)"}]}],[def]));
 assert.equal(propertyValueIdentity("https://example.com",def),propertyValueIdentity(encodePropertyLink("https://example.com/","title"),def));
 assert.equal(propertyValueIdentity("example.com",def),propertyValueIdentity("https://example.com/",def));
 assert.deepEqual(duplicatePropertyValueIndices(["https://example.com",encodePropertyLink("https://example.com/","alias")],def),[1]);
 const markup=renderToString(React.createElement(LinkPropertyValue,{value:raw}));assert.match(markup,/href="https:\/\/example.com\/a\?b=1".*target="_blank".*rel="noopener noreferrer"/);assert.match(markup,/Open me/);
 assert.doesNotMatch(renderToString(React.createElement(LinkPropertyValue,{value:"javascript:alert(1)"})),/<a /);
 const inputs=renderToString(React.createElement(LinkPropertyInput,{label:"Website",value:raw,onChange(){}}));
 assert.match(inputs,/inputMode="url"/i);assert.match(inputs,/Open me/);assert.match(inputs,/https:\/\/example.com\/a\?b=1/);
});
test("link values survive native JSON and localized export and appear as real hyperlinks in Excel",async()=>{
 const {encodePropertyLink}=await import("../src/domain/properties/link-property-value.ts");
 const {validateNodes}=await import("../src/domain/trees/model.ts");
 const {exportObject,formatNode,exportedLinkProperties}=await import("../src/features/export/export-data.ts");
 const {createExcel}=await import("../src/features/export/excel.ts");
 const {localizeExport}=await import("../src/features/export/localize-export.ts");
 const raw=encodePropertyLink("https://example.com/","Home");
 const defs=validateDefinitions([{id:"link",name:"Website",type:"link",options:[],children:[],defaultMode:"constant",defaultValue:raw}]);
 const n={...node(),props:[{id:"link",name:"Website",value:raw,children:[]}]};const tree={name:"Test",id:"tree",nodes:[n],type:"content",propertyDefinitions:defs};
 assert.equal(validateNodes(exportObject(tree).nodes)[0].props[0].value,raw);
 const localized=localizeExport(tree,{code:"de",direction:"ltr",base:"de"},true);
 assert.equal(localized.nodes[0].props[0].value,raw);assert.equal(localized.propertyDefinitions[0].defaultValue,raw);
 assert.equal(formatNode(n,"{{p:link}}",0,undefined,undefined,undefined,undefined,exportedLinkProperties(tree)),"Home (https://example.com/)");
 const prior=globalThis.window;globalThis.window={location:{origin:"https://example.invalid"}};
 try{
  const blob=await createExcel(tree,["p:link"],false,"en");
  const {default:ExcelJS}=await import("exceljs");const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(await blob.arrayBuffer());
  const sheet=workbook.worksheets[0];assert.deepEqual(sheet.getCell("A2").value,{text:"Home",hyperlink:"https://example.com/"});
  const header=sheet.getRow(1).values;const propsIndex=header.indexOf("__props");assert(propsIndex>0);assert.equal(JSON.parse(sheet.getRow(2).getCell(propsIndex).value)[0].value,raw);
 }finally{if(prior)globalThis.window=prior;else delete globalThis.window;}
});
