import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyPreferenceReset,parsePreferenceReset,preferenceResetItems} from '../src/shared/preferences/reset-preferences.ts';
import {defaultCardFaces} from '../src/domain/trees/card-faces.ts';
test('selected preference groups cannot reset any protected or unselected values',()=>{
  const values={'account:locale':{language:'ar'},'account:displayProfile':{primaryName:'Owner'},'meta:library':{},'language-pack:fr':{},'tree:t:columns':{},'tree:t:quizExam':{passed:1},'tree:t:logicExpressions':[{name:'X',expression:'TRUE'}],'tree:t:views':[{name:'V'}],'tree:other:columns':{},'tree:t:favorites':['a']};
  assert.deepEqual(applyPreferenceReset(values,['columns'],'t'),Object.fromEntries(Object.entries(values).filter(([k])=>k!=='tree:t:columns')));
  assert.deepEqual(applyPreferenceReset(values,preferenceResetItems),{'account:displayProfile':{primaryName:'Owner'},'meta:library':{},'language-pack:fr':{}});
  assert.equal(parsePreferenceReset([]),null);assert.equal(parsePreferenceReset(undefined),null);assert.equal(parsePreferenceReset(['locale'],'t'),null);
});
test('card layout reset preserves expression library; expression reset removes references without deleting saved layouts',()=>{
  const expression={id:'saved',name:'Saved',expression:'{{name}}'};
  const cardFaces={...defaultCardFaces,front:[{key:'card-expr:saved',showName:true,expression:''},{key:'name',showName:false,expression:''}],expressionLibrary:[expression]};
  const values={'tree:t:cardFaces':cardFaces,'tree:t:views':[{id:'v',name:'V',formats:{cardFaces}}]};
  const layout=applyPreferenceReset(values,['cardLayout']);
  assert.deepEqual(layout['tree:t:cardFaces'].expressionLibrary,[expression]);
  assert.deepEqual(layout['tree:t:cardFaces'].front,defaultCardFaces.front);
  assert.deepEqual(layout['tree:t:views'],values['tree:t:views']);
  const expressions=applyPreferenceReset(values,['expressions']);
  assert.deepEqual(expressions['tree:t:cardFaces'].expressionLibrary,[]);
  assert.deepEqual(expressions['tree:t:cardFaces'].front.map(f=>f.key),['name']);
  assert.equal(expressions['tree:t:views'][0].name,'V');
  assert.deepEqual(expressions['tree:t:views'][0].formats.cardFaces.front.map(f=>f.key),['name']);
  assert.deepEqual(values['tree:t:cardFaces'].expressionLibrary,[expression]);
});
