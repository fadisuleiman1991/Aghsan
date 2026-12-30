import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier)){const resolved=new URL(specifier+'.ts',context.parentURL);if(existsSync(fileURLToPath(resolved)))return {url:resolved.href,shortCircuit:true};}return next(specifier,context)}});
const {planScopedCustomValues,planScopedValues}=await import('../src/domain/permissions/scoped-patch.ts');
const {normalizeProperties}=await import('../src/domain/properties/tree-properties.ts');
const d=(id,type,extra={})=>({id,name:id,type,options:[],children:[],...extra});
const definitions=[d('secret','text'),d('number','number',{required:true}),d('choices','select',{options:['a','b'],multiple:true}),d('link','link'),d('file','file'),d('when','date'),d('derived','number',{readOnly:true,defaultMode:'constant',defaultValue:'7'}),d('heading','heading',{children:[d('nested','text')]})];
const p=(id,value,extra={})=>({id,name:id,value,children:[],...extra});
const base=normalizeProperties([{id:'n',parentId:null,kind:'item',name:'Private name',description:'Private description',color:'#abcdef',image:'',order:0,props:[p('secret','Hidden',{translations:{ar:'Hidden'}}),p('number','5'),p('choices','a',{values:['a']})]}],definitions);
const group={groupId:'g',wholeRole:'none',scopeMode:'scoped',fields:Object.fromEntries(definitions.map(x=>['custom:'+x.id,'edit']).concat([['custom:nested','edit'],['custom:secret','none'],['custom:link','propose']]))};
const patch=(field,value,nodeId='n')=>({nodeId,field:'custom:'+field,value});
const plan=(rows,intent='edit',groups=[group])=>planScopedCustomValues(base,definitions,groups,rows,intent);
test('typed patches preserve hidden values and tree identity, handle missing nested fields and collect exact file reference',()=>{
 const path='/api/media?id=12345678-1234-1234-1234-123456789abc';
 const result=plan([patch('number','8'),patch('choices',['b','a']),patch('nested','text'),patch('file',path),patch('when','2028-02-29')]);
 const n=result.nodes[0];assert.equal(n.name,base[0].name);assert.equal(n.description,base[0].description);
 assert.deepEqual(n.props.find(x=>x.id==='secret'),base[0].props.find(x=>x.id==='secret'));
 assert.equal(n.props.find(x=>x.id==='number').value,'8');
 assert.deepEqual(n.props.find(x=>x.id==='choices').values,['b','a']);
 assert.equal(n.props.find(x=>x.id==='heading').children[0].value,'text');
 assert.deepEqual(result.mediaIds,[path.split('=')[1]]);
 assert.equal(base[0].props.find(x=>x.id==='number').value,'5');
});
test('rejects unauthorized writes, forgery, duplicates, invalid typed values, required clearing and computed changes',()=>{
 for(const rows of [[patch('secret','stolen')],[patch('derived','8')],[patch('number','')],[patch('number','not number')],[patch('choices',['a','a'])],[patch('choices',['c'])],[patch('when','2027-02-29')],[patch('file','https://outside.example')],[patch('link','https://example.test')],[patch('number','6'),patch('number','7')],[{...patch('number','6'),name:'forged'}],[patch('number','6','missing')]])assert.throws(()=>plan(rows));
 assert.throws(()=>plan([patch('link','javascript:alert(1)')],'propose'));
 assert.equal(plan([patch('link','https://example.test')],'propose').nodes[0].props.find(p=>p.id==='link').value,'https://example.test');
});

test('builtin writes reject structural/unknown fields and require coupled task permission',()=>{
 const n={...base[0],name:'Old',done:false,status:'inProgress',taskStageId:'stage-12345678-1234-1234-1234-123456789abc'};
 const edit=(rows,fields)=>planScopedValues([n],definitions,[{...group,fields:{...group.fields,...fields}}],rows,'edit');
 const b=(field,value)=>({nodeId:'n',field:'builtin:'+field,value});
 assert.throws(()=>edit([b('name','')],{'builtin:name':'edit'}));
 assert.throws(()=>edit([b('parentId','other')],{'builtin:parentId':'edit'}));
 assert.throws(()=>edit([b('status','done')],{'builtin:status':'edit'}));
 assert.throws(()=>edit([b('status','done')],{'builtin:status':'edit','builtin:done':'edit'}));
 assert.throws(()=>edit([b('status','done'),b('done',false)],{'builtin:status':'edit','builtin:done':'edit','builtin:taskStageId':'edit'}));
 const result=edit([b('status','done'),b('name','New'),b('description','Next')],{'builtin:status':'edit','builtin:done':'edit','builtin:taskStageId':'edit','builtin:name':'edit','builtin:description':'edit'});
 assert.equal(result.nodes[0].status,'done');assert.equal(result.nodes[0].done,true);assert.equal(result.nodes[0].taskStageId,undefined);
 assert.equal(result.nodes[0].name,'New');assert.equal(result.nodes[0].description,'Next');
});
