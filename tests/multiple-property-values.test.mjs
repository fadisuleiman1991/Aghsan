import test from 'node:test';
import assert from 'node:assert/strict';
import {propertyValues,withPropertyValues,maxPropertyValues,duplicatePropertyValueIndices,repairExistingMultipleValues,preserveMultipleDraftRows} from '../src/domain/properties/multiple-property-values.ts';
import {validateDefinitions,normalizeProperties,inferDefinitions,mergePropertySchemas,projectProperties,resolveProperties} from '../src/domain/properties/tree-properties.ts';
import {validateNodes} from '../src/domain/trees/tree-validation.ts';
import {missingRequiredProperties} from '../src/domain/properties/property-applicability.ts';
import {localizedPropertyValue,localizedPropertyValues} from '../src/domain/properties/localized-tree-properties.ts';
import {nodeTranslationFields,updateNodeTranslation} from '../src/domain/trees/manual-data-translations.ts';
import {makePropertyTree,applyPropertyTree,propertyMeta,propertyRowKey,canonicalPropertySource,restoreLockedPropertyRows} from '../src/domain/properties/property-tree.ts';
const property=(id,value='',extra={})=>({id,name:id,value,children:[],...extra});
const definition=(id,type,extra={})=>({id,name:id,type,options:[],children:[],...extra});
const node=(props=[])=>({id:'node',name:'Node',kind:'item',parentId:null,order:0,image:'',description:'',color:'#123456',props});
const tree=(defs,nodes)=>({id:'tree',name:'Tree',owner:'u',folder:null,type:'content',visibility:'private',pending:0,version:1,updated:1,propertyDefinitions:defs,nodes});
test('multiple property values preserve ordered typed data and old scalar compatibility',()=>{
 const defs=validateDefinitions([definition('text','text',{multiple:true}),definition('number','number',{multiple:true}),definition('choice','select',{multiple:true,options:['A','B']}),definition('date','date',{multiple:true}),definition('file','file',{multiple:true}),definition('single','multiline')]);
 const refs=['/api/media?id=01234567-0123-0123-0123-012345678900','/api/media?id=01234567-0123-0123-0123-012345678901'];
 const p=[property('text','old scalar'),withPropertyValues(property('number'),['','2','-1.5','3']),withPropertyValues(property('choice'),['B','A']),withPropertyValues(property('date'),['2026-03-01T10:00','2027-01-02']),withPropertyValues(property('file'),refs),property('single','one\ntwo')];
 const saved=normalizeProperties(validateNodes([node(p)]),defs)[0];
 assert.deepEqual(saved.props[0].values,['old scalar']);assert.deepEqual(saved.props[1].values,['2','-1.5','3']);assert.equal(saved.props[1].value,'2');
 assert.deepEqual(saved.props[2].values,['B','A']);assert.deepEqual(saved.props[3].values,['2026-03-01T10:00','2027-01-02']);assert.deepEqual(saved.props[4].values,refs);
 assert.equal(saved.props[5].values,undefined);assert.equal(saved.props[5].value,'one\ntwo');assert.deepEqual(normalizeProperties(validateNodes([saved]),defs)[0].props,saved.props);
 const inferred=inferDefinitions([node([withPropertyValues(property('legacy'),['A','B'])])]);assert.equal(inferred[0].multiple,true);assert.deepEqual(propertyValues(property('scalar','value')),['value']);
});
test('multiple property validation rejects malformed arrays and each invalid typed value',()=>{
 const defs=validateDefinitions([definition('number','number',{multiple:true}),definition('choice','select',{multiple:true,options:['A']}),definition('date','date',{multiple:true})]);
 const malformed=[{value:'a',values:['b']},{value:'a',values:['a',5]},{value:'a',values:['a',...Array(maxPropertyValues).fill('b')]}];
 for(const p of malformed)assert.throws(()=>validateNodes([node([property('number','',p)])]));
 assert.throws(()=>normalizeProperties([node([withPropertyValues(property('number'),['1','not a number'])])],defs));
 assert.throws(()=>normalizeProperties([node([withPropertyValues(property('choice'),['A','B'])])],defs));
 assert.throws(()=>normalizeProperties([node([withPropertyValues(property('date'),['2026-01-01','2026-02-29'])])],defs));
 for(const d of [definition('heading','heading',{multiple:true}),definition('computed','number',{multiple:true,defaultMode:'childrenSum'}),definition('formula','text',{multiple:true,defaultMode:'expression',defaultValue:'name'}),definition('readOnly','text',{multiple:true,readOnly:true,defaultMode:'constant',defaultValue:'x'})])assert.throws(()=>validateDefinitions([d]));
 assert.throws(()=>validateDefinitions([definition('number','number',{multiple:true}),definition('result','number',{defaultMode:'expression',defaultValue:'{{p:number}} + 1'})]));
 const required=validateDefinitions([definition('text','text',{multiple:true,required:true})]);assert.equal(missingRequiredProperties(node([withPropertyValues(property('text'),['','x'])]),required).length,0);assert.equal(missingRequiredProperties(node([withPropertyValues(property('text'),['',' '])]),required).length,1);
});
test('schema edits disable multiplicity only after reducing values and preserve nested values',()=>{
 const defs=validateDefinitions([definition('group','heading',{children:[definition('child','text',{multiple:true,defaultMode:'constant',defaultValue:'preset'})]})]);
 const rows=normalizeProperties([node([property('group','',{children:[withPropertyValues(property('child'),['x','y'])]})])],defs);
 const scalar=validateDefinitions([definition('group','heading',{children:[definition('child','text')]})]);
 assert.throws(()=>normalizeProperties(projectProperties(rows,scalar),scalar));assert.throws(()=>mergePropertySchemas(scalar,defs,rows));
 const reduced=normalizeProperties([node([property('group','',{children:[withPropertyValues(property('child'),['x'])]})])],scalar);assert.equal(reduced[0].props[0].children[0].value,'x');assert.equal(reduced[0].props[0].children[0].values,undefined);
 const original=tree(defs,rows), projected=makePropertyTree(original,'content',true,m=>m);const child=projected.nodes.find(n=>n.id==='child');
 assert.equal(child.props.find(p=>p.id===propertyMeta.multiple).value,'yes');
 const altered={...projected,nodes:projected.nodes.map(n=>n.id===child.id?{...n,props:n.props.map(p=>p.id===propertyMeta.multiple?{...p,value:'no'}:p)}:n)};assert.throws(()=>applyPropertyTree(original,altered));
 const fresh=makePropertyTree(canonicalPropertySource(),'content',false,m=>m);const oldDraft={...fresh,nodes:fresh.nodes.filter(n=>propertyRowKey(n)!=='p:'+propertyMeta.multiple)};assert.equal(restoreLockedPropertyRows(fresh,oldDraft).length,fresh.nodes.length);
});
test('each multiple textual value is translatable without copying another value translation',()=>{
 const d=definition('word','text',{multiple:true,translatable:true}), original=node([withPropertyValues(property('word'),['one','two'])]);original.props[0].translations={de:'eins'};
 const n=updateNodeTranslation(original,'two','de','zwei');assert.deepEqual(localizedPropertyValues(n,n.props[0],'de','text',undefined,d),['eins','zwei']);assert.equal(localizedPropertyValue(n,n.props[0],'de','text',undefined,d),'eins · zwei');
 const fields=nodeTranslationFields(n,[d]).filter(f=>f.key.startsWith('property'));assert.deepEqual(fields.map(f=>f.source),['one','two']);assert.equal(new Set(fields.map(f=>f.key)).size,2);
});

test('canonical duplicate values are rejected per property and legacy repetitions are repaired losslessly',()=>{
 const cases=[
  [definition('text','text',{multiple:true}),['É','É','é'],[1]],
  [definition('multiline','multiline',{multiple:true}),['one\r\ntwo','one\ntwo','other'],[1]],
  [definition('number','number',{multiple:true}),['1','1.0','1e0','-0','0','2'],[1,2,4]],
  [definition('date','date',{multiple:true}),['2027-01-01','2027-01-01T00:00','2027-01-01'],[2]],
  [definition('choice','select',{multiple:true,options:['A','B']}),['A','B','A'],[2]],
  [definition('mixed','selectText',{multiple:true,options:['A']}),['A','free',' free '],[2]],
  [definition('file','file',{multiple:true}),['/api/media?id=01234567-0123-0123-0123-012345678900','/api/media?id=01234567-0123-0123-0123-012345678901','/api/media?id=01234567-0123-0123-0123-012345678900'],[2]]
 ];
 for(const [d,values,indices] of cases){
  assert.deepEqual(duplicatePropertyValueIndices(values,d),indices);
  const defs=validateDefinitions([d]);const raw=node([withPropertyValues(property(d.id),values)]);
  assert.throws(()=>normalizeProperties([raw],defs));
  const recovered=resolveProperties({property_schema:JSON.stringify(defs)},[raw]).nodes[0];
  const distinct=values.filter((_,i)=>!indices.includes(i));
  assert.deepEqual(recovered.props[0].values,distinct);
  assert.deepEqual(raw.props[0].values,values,'legacy read must not mutate record');
  assert.deepEqual(repairExistingMultipleValues([raw],defs)[0].props[0].values,distinct);
  assert.equal(normalizeProperties([recovered,{...recovered,id:'second'}],defs).length,2,'same values in different nodes remain valid');
 }
 const d=definition('text','text',{multiple:true});
 assert.deepEqual(duplicatePropertyValueIndices(['','',' ','a','A'],d),[]);
 const raw=[withPropertyValues(property('text'),['one',''])];
 assert.deepEqual(preserveMultipleDraftRows(normalizeProperties([node(raw)],[d])[0].props,raw,[d])[0].values,['one','']);
});

test('a blank canonical property can display and search language-specific meanings without a German value',()=>{
 const d=definition('meaning','text',{translatable:true});
 const source=node([property('meaning','',{translations:{ar:'كلمة',en:'word'}})]);
 const clean=normalizeProperties(validateNodes([source]),validateDefinitions([d]))[0];
 assert.equal(clean.props[0].value,'');
 for(const [language,expected] of [['ar','كلمة'],['en','word'],['de','']]){
  assert.equal(localizedPropertyValue(clean,clean.props[0],language,'text',undefined,d),expected);
  assert.deepEqual(localizedPropertyValues(clean,clean.props[0],language,'text',undefined,d),expected?[expected]:[]);
 }
 assert.deepEqual(propertyValues(clean.props[0]),[]);
 assert.deepEqual(localizedPropertyValues(clean,property('meaning'),'de','text',undefined,d),[]);
 const other=definition('opposite','text',{translatable:true});
 const withTwo=node([clean.props[0],property('opposite','',{translations:{ar:'ضد',en:'opposite'}})]);
 const manual=nodeTranslationFields(withTwo,[d,other],true).filter(f=>f.key.startsWith('property.'));
 assert.deepEqual(manual.map(f=>[f.key,f.source]),[['property.meaning',''],['property.opposite','']]);
 assert.equal(nodeTranslationFields(withTwo,[d,other]).filter(f=>f.key.startsWith('property.')).length,0);
 const updated=updateNodeTranslation(withTwo,'','en','meaning','meaning');
 assert.equal(updated.props[0].translations.en,'meaning');
 assert.equal(updated.props[1].translations.en,'opposite');
 assert.equal(updated.dataTranslations,undefined);
 const erased=updateNodeTranslation(updated,'','en','','meaning');
 assert.equal(erased.props[0].translations.en,undefined);
 assert.equal(erased.props[0].translations.ar,'كلمة');

});
