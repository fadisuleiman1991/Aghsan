import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';

registerHooks({resolve(s, c, next) {
  if (s.startsWith('.') && !/\.[a-z]+$/i.test(s)) {
    const u = new URL(s + '.ts', c.parentURL);
    if (existsSync(fileURLToPath(u))) return {url:u.href, shortCircuit:true};
  }
  return next(s, c);
}});
const { localizeExport } = await import('../src/features/export/localize-export.ts');
const { validateDefinitions } = await import('../src/domain/properties/tree-properties.ts');
const { validateNodes } = await import('../src/domain/trees/model.ts');
const { exportObject, toTxt } = await import('../src/features/export/export-data.ts');
const translation = (source, de) => ({ source, values: { de } });
const def = (id, name, type, extra = {}) => ({id, name, type, children:[], options:[], ...extra});
const property = (id, name, value) => ({id, name, value, children:[]});
const tree = { name:'My tree', localizedName:{source:'My tree',variants:{de:'Mein Baum'}},
  propertyDefinitions:[
    def('select','Status','select',{options:['Open','Closed'],defaultMode:'constant',defaultValue:'Open',
      dataTranslations:[translation('Open','Offen'),translation('Closed','Geschlossen')]}),
    def('text','Note','text',{dataTranslations:[translation('Note','Notiz')]}),
    def('score','Points','number'),
  ],
  nodes:[{id:'one', parentId:null, kind:'item', name:'Hello', description:'No translation',
    props:[property('select','Status','Open'), property('text','Note','Draft'), property('score','Points','35')],
    quiz:{kind:'singleChoice', points:1,prompt:'Who?',choices:['First','Second'],correct:'1',correctExplanation:'',wrongExplanation:''},
    color:'#112233',order:0,image:'',
    dataTranslations:[translation('Hello','Hallo'),translation('Draft','Entwurf'),translation('First','Erster')],
  }],
};
const german={code:'de',direction:'ltr',base:'de'};
test('export language uses saved variants and source fallback without changing canonical data', () => {
  const snapshot = structuredClone(tree);
  const output = localizeExport(tree, german, true);
  assert.deepEqual(tree, snapshot);
  assert.equal(output.name,'Mein Baum');
  assert.equal(output.nodes[0].name,'Hallo');
  assert.equal(output.nodes[0].description,'No translation');
  assert.deepEqual(output.nodes[0].props.map(p=>[p.name,p.value]),[['Status','Offen'],['Notiz','Entwurf'],['Points','35']]);
  assert.deepEqual(output.nodes[0].quiz.choices,['Erster','Second']);
  assert.equal(output.nodes[0].quiz.correct,'1');
  assert.equal(validateNodes(output.nodes)[0].name,'Hallo');
  assert.equal(validateDefinitions(output.propertyDefinitions)[0].defaultValue,'Offen');
  assert.match(toTxt(output,{template:'{{name}}: {{p:text}}',imageMode:'link'},'https://example.test'),/Hallo: Entwurf/);
  assert.equal(exportObject(output).name,'Mein Baum');
  const multi=structuredClone(tree);
  multi.propertyDefinitions[0].multiple=true;
  multi.nodes[0].props[0].values=['Open','Closed'];
  multi.propertyDefinitions[1].multiple=true;
  multi.nodes[0].props[1].values=['Draft','Hello'];
  const localized=localizeExport(multi,german,true);
  assert.deepEqual(localized.nodes[0].props[0].values,['Offen','Geschlossen']);
  assert.deepEqual(localized.nodes[0].props[1].values,['Entwurf','Hallo']);
  assert.equal(localized.nodes[0].props[0].value,'Offen');
  assert.deepEqual(multi.nodes[0].props[0].values,['Open','Closed']);
});
test('a private pack can provide display text and keeps an absent translation unchanged', () => {
  const output = localizeExport(tree,{code:'fr',direction:'ltr',base:'en',dictionary:{Hello:'Bonjour'}});
  assert.equal(output.nodes[0].name,'Bonjour');
  assert.equal(output.nodes[0].description,'No translation');
});

test('localized export retains distinct source identities if translated multi values collide',async()=>{
 const multi=structuredClone(tree);
 multi.propertyDefinitions[1].multiple=true;
 multi.nodes[0].props[1].values=['Draft','Hello'];
 multi.nodes[0].dataTranslations=[translation('Draft','Gleich'),translation('Hello','Gleich')];
 const localized=localizeExport(multi,german,true);
 assert.deepEqual(localized.nodes[0].props[1].values,['Draft','Hello']);
 const {normalizeProperties}=await import('../src/domain/properties/tree-properties.ts');
 assert.doesNotThrow(()=>normalizeProperties(validateNodes(localized.nodes),validateDefinitions(localized.propertyDefinitions)));
});
