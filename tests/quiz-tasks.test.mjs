import { registerHooks } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { create, act } from 'react-test-renderer';
registerHooks({
  resolve(s, c, next) {
    if (s.startsWith('.') && !/\.[a-z]+$/i.test(s)) {
      for (const ext of ['.ts', '.tsx']) {
        const url = new URL(s + ext, c.parentURL);
        if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
      }
    }
    return next(s, c);
  },
  load(url, c, next) {
    if (url.startsWith('file:') && /\.tsx?$/.test(url) && !url.includes('node_modules')) {
      const fileName = fileURLToPath(url);
      const source = ts.transpileModule(readFileSync(fileName,'utf8'), {
        fileName, compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
      }).outputText;
      return { format: 'module', source, shortCircuit: true };
    }
    return next(url, c);
  },
});
const { baseTypes, validateNodes } = await import('../src/domain/trees/model.ts');
const { emptyQuiz, quizResults, configuredQuiz, scoreAnswer, choiceSelectionIndices, encodeChoiceSelection, meetsQuizPassMinimum } = await import('../src/domain/trees/quiz.ts');
const { taskStatus } = await import('../src/domain/trees/tasks.ts');
const { exportObject } = await import('../src/features/export/export-data.ts');
const make = (id, parentId, kind='item', quiz) => ({
  id,parentId,kind,quiz,name:id,description:'',image:'',color:'#123456',props:[],order:0,
});
const value={...emptyQuiz,points:2.5,prompt:'Half?',correct:'0.5'};
const choice={...emptyQuiz,points:1,prompt:'Pick B',kind:'choice',choices:['A','B','C'],correct:'1'};

test('scores aggregate exactly once through items and categories, independent of order', () => {
  const nodes=validateNodes([
    make('constructor','inner','item',value),make('inner','outer','item',choice),
    make('outer',null,'category',choice),make('other',null,'item',choice),
  ]);
  assert.equal(nodes[2].quiz,undefined);
  assert.deepEqual(quizResults(nodes,{}).total,{score:0,possible:4.5,answered:0,questions:3});
  const result=quizResults(nodes,{constructor:'٠٫٥',inner:'2',other:'1'});
  assert.deepEqual(result.scores.get('inner'),{score:2.5,possible:3.5,answered:2,questions:2});
  assert.deepEqual(result.scores.get('outer'),result.scores.get('inner'));
  assert.deepEqual(result.total,{score:3.5,possible:4.5,answered:3,questions:3});
  assert.equal(quizResults(nodes,{inner:'2',other:'1'}).total.score,1);
});
test('incomplete questions, invalid choice, text and zero are handled predictably', () => {
  assert.equal(configuredQuiz(make('id',null,'item',{...choice,choices:['','B']})),undefined);
  assert.equal(scoreAnswer(choice,'99'),undefined);
  assert.equal(scoreAnswer(choice,'0'),false);
  assert.equal(scoreAnswer({...value,correct:' Blauer  Himmel '},'blauer Himmel'),true);
  assert.equal(scoreAnswer({...value,correct:'0'},'0'),true);
  assert.equal(scoreAnswer(value,' '),undefined);
  assert.throws(() => validateNodes([make('bad',null,'item',{...value,points:-2})]));
});
test('legacy done and new task states round-trip without losing question authoring data', () => {
  const nodes=validateNodes([
    {...make('legacy',null),done:true},
    {...make('blocked',null,'item',value),status:'blocked',done:true},
  ]);
  assert.equal(taskStatus(nodes[0]),'done');
  assert.equal(taskStatus(nodes[1]),'blocked');
  assert.equal(nodes[1].done,false);
  const out=exportObject({type:'quiz',name:'Quiz',nodes});
  assert.deepEqual(validateNodes(out.nodes).sort((a,b)=>a.id.localeCompare(b.id)),nodes.sort((a,b)=>a.id.localeCompare(b.id)));
  assert.deepEqual(baseTypes.slice(0,4).map(t=>t.id),['content','tasks','quiz','knowledge']);
  assert.ok(baseTypes.some(t=>t.id==='properties'));
});

const multi={...choice,prompt:'Pick A and C',choices:['A','B','C',''],correct:'2,0'};
test('multiple correct answers grade the exact set and old single indices remain valid', () => {
  assert.deepEqual(choiceSelectionIndices('2,0,2',multi.choices),[0,2]);
  assert.deepEqual(choiceSelectionIndices('2,3',multi.choices),[]);
  assert.deepEqual(choiceSelectionIndices('2,nonsense',multi.choices),[]);
  assert.deepEqual(choiceSelectionIndices('2,-1',multi.choices),[]);
  assert.equal(encodeChoiceSelection([2,0,2]),'0,2');
  assert.equal(encodeChoiceSelection([1]),'1');
  assert.equal(scoreAnswer(choice,'1'),true);
  assert.equal(scoreAnswer(choice,'1,2'),false);
  assert.equal(scoreAnswer(multi,'0,2'),true);
  assert.equal(scoreAnswer(multi,'2,0'),true);
  assert.equal(scoreAnswer(multi,'0'),false);
  assert.equal(scoreAnswer(multi,'0,1,2'),false);
  assert.equal(scoreAnswer(multi,''),undefined);
  assert.equal(scoreAnswer(multi,'0,3'),undefined);
  const normalized=validateNodes([make('root',null),make('multi','root','item',multi)]);
  assert.equal(normalized[1].quiz.correct,'0,2');
  assert.equal(validateNodes([make('legacy',null,'item',choice)])[0].quiz.correct,'1');
  assert.deepEqual(quizResults(normalized,{multi:'2,0'}).scores.get('root'),
    {score:1,possible:1,answered:1,questions:1});
  assert.equal(configuredQuiz(make('bad',null,'item',{...multi,correct:'0,3'})),undefined);
});

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const { WorkspaceContext } = await import('../src/workspace/context.tsx');
const { default: NodeTypeFields } = await import('../src/features/tree-editor/components/NodeTypeFields.tsx');
const { default: QuizFace } = await import('../src/features/tree-editor/components/QuizFace.tsx');
const { NodeTypeProvider } = await import('../src/features/tree-editor/components/NodeTypeProvider.tsx');
const { SettingsStore, useSettings } = await import('../src/features/preferences/settings-store.tsx');
const { translateText } = await import('../src/shared/i18n/i18n.ts');
const activeType=baseTypes.find(type=>type.id==='quiz');
const $tr=(key)=>translateText(key,'en');
const quizTree={id:'quiz-tree',type:'quiz',nodes:[make('q',null,'item',multi)]};
const ws={activeType,$tr,tree:quizTree,user:null};
const checkboxes=(root)=>root.findAllByType('input').filter(i=>i.props.type==='checkbox');

test('question editor uses one aligned checkbox per option, and deletion remaps chosen indices', async () => {
  let draft, renderer;
  const Probe=()=>{
    const [current,setDraft]=React.useState(quizTree.nodes[0]);draft=current;
    return React.createElement(WorkspaceContext.Provider,{value:ws},
      React.createElement(NodeTypeFields,{draft:current,setDraft}));
  };
  await act(async()=>{renderer=create(React.createElement(Probe));});
  const rows=renderer.root.findAllByProps({className:'quiz-choice-editor'});
  assert.equal(rows.length,4);
  assert(rows.every(row=>row.findAllByType('input').length===2 && row.findAllByType('button').length===1));
  assert.deepEqual(checkboxes(renderer.root).map(input=>input.props.checked),[true,false,true,false]);
  assert.equal(checkboxes(renderer.root)[3].props.disabled,true);
  await act(async()=>checkboxes(renderer.root)[1].props.onChange({target:{checked:true}}));
  assert.equal(draft.quiz.correct,'0,1,2');
  await act(async()=>renderer.root.findByProps({'aria-label':'Remove choice 1'}).props.onClick());
  assert.deepEqual(draft.quiz.choices,['B','C','']);
  assert.equal(draft.quiz.correct,'0,1');
  await act(async()=>checkboxes(renderer.root)[0].props.onChange({target:{checked:false}}));
  assert.equal(draft.quiz.correct,'1');
  await act(async()=>renderer.unmount());
});

test('quiz cards persist toggled choices, mark all correct/wrong options on read-only back, and clear the last choice', async () => {
  const priorFetch=globalThis.fetch, priorStorage=globalThis.localStorage;
  const store=new Map([['aghsan-settings:guest',JSON.stringify({'tree:quiz-tree:quizAnswers':{q:'0'}})]]);
  globalThis.fetch=async()=>new Response(JSON.stringify({owner:null,values:{}}));
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const node=quizTree.nodes[0];
  const Probe=()=>{
    const {load}=useSettings();
    React.useEffect(()=>{void load(null);},[load]);
    return React.createElement(WorkspaceContext.Provider,{value:ws},
      React.createElement(NodeTypeProvider,null,
        React.createElement('main',null,
          React.createElement('section',{id:'front'},React.createElement(QuizFace,{node,back:false})),
          React.createElement('section',{id:'back'},React.createElement(QuizFace,{node,back:true})))));
  };
  let renderer;
  const fields=(id)=>checkboxes(renderer.root.findByProps({id}));
  const change=async(index,checked)=>act(async()=>fields('front')[index].props.onChange({target:{checked}}));
  const saved=()=>JSON.parse(store.get('aghsan-settings:guest'))['tree:quiz-tree:quizAnswers'].q;
  try {
    await act(async()=>{renderer=create(React.createElement(SettingsStore,null,React.createElement(Probe)));});
    assert.deepEqual(fields('front').map(input=>input.props.checked),[true,false,false]);
    assert(fields('front').every(input=>!input.props.disabled));
    assert(fields('back').every(input=>input.props.disabled));
    await change(2,true);
    assert.equal(saved(),'0,2');
    assert.deepEqual(fields('front').map(input=>input.props.checked),[true,false,true]);
    await change(1,true);
    assert.equal(saved(),'0,1,2');
    assert.deepEqual(renderer.root.findByProps({id:'back'}).findAllByType('label').map(label=>label.props['data-answer-outcome']),['correct','incorrect','correct']);
    await change(0,false);
    await change(1,false);
    await change(2,false);
    assert.equal(saved(),undefined);
    assert.deepEqual(fields('front').map(input=>input.props.checked),[false,false,false]);
  } finally {
    if(renderer) await act(async()=>renderer.unmount());
    globalThis.fetch=priorFetch;
    if(priorStorage===undefined) delete globalThis.localStorage; else globalThis.localStorage=priorStorage;
  }
});

test('category minimums roll up without double-counting a branch covered by its own minimum', () => {
  const cat=(id,parent,quizPassMinimum)=>({...make(id,parent,'category'),quizPassMinimum});
  const nodes=validateNodes([
    cat('root',null),cat('a','root',2.5),cat('nested','a',1),cat('b','root',1),
    cat('zero',null,0),make('q','nested','item',value),make('r','b','item',choice),
    {...make('ordinary',null),quizPassMinimum:3},
  ]);
  assert.equal(nodes.at(-1).quizPassMinimum,undefined);
  assert.throws(()=>validateNodes([cat('bad',null,-1)]));
  assert.throws(()=>validateNodes([cat('bad',null,'3')]));
  assert.equal(quizResults([make('q',null,'item',value)],{}).totalMinimum,undefined);
  const results=quizResults([...nodes].reverse(),{q:'0.5',r:'1'});
  assert.equal(results.minimums.get('a'),2.5);
  assert.equal(results.minimums.get('nested'),1);
  assert.equal(results.minimums.get('root'),3.5);
  assert.equal(results.minimums.get('zero'),0);
  assert.equal(results.totalMinimum,3.5);
  assert.equal(results.total.score,3.5);
  assert.equal(meetsQuizPassMinimum(results.total.score,results.totalMinimum),true);
  assert.equal(meetsQuizPassMinimum(0.1+0.2,0.3),true);
  assert.equal(meetsQuizPassMinimum(0.3,0.1+0.2),true);
  assert.equal(meetsQuizPassMinimum(3.49,3.5),false);
  const restored=validateNodes(exportObject({...quizTree,nodes}).nodes);
  assert.equal(restored.find(n=>n.id==='a').quizPassMinimum,2.5);
  assert.equal(restored.find(n=>n.id==='zero').quizPassMinimum,0);
});

test('the category editor saves or clears the minimum; results show pass/fail with color at the boundary', async () => {
  const TreeProgress=(await import('../src/features/tree-editor/components/TreeProgress.tsx')).default;
  const root=make('root',null,'category');
  const section=make('section','root','category');
  const cat={...make('cat','section','category'),quizPassMinimum:1};
  const item=make('q','cat','item',choice);
  const localTree={...quizTree,nodes:[item,cat,section,root]};
  const wsCase={...ws,tree:localTree,modal:null};
  const priorFetch=globalThis.fetch, priorStorage=globalThis.localStorage;
  const store=new Map();
  globalThis.fetch=async()=>new Response(JSON.stringify({owner:null,values:{}}));
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  let renderer,draft,settings;
  const Probe=()=>{
    settings=useSettings();
    React.useEffect(()=>{void settings.load(null);},[settings.load]);
    const [current,setDraft]=React.useState(cat); draft=current;
    return React.createElement(WorkspaceContext.Provider,{value:wsCase},
      React.createElement(NodeTypeProvider,null,
        React.createElement('main',null,
          React.createElement(NodeTypeFields,{draft:current,setDraft}),
          React.createElement(TreeProgress))));
  };
  try {
    await act(async()=>{renderer=create(React.createElement(SettingsStore,null,React.createElement(Probe)));});
    const minimum=renderer.root.findByType('input');
    assert.equal(minimum.props.value,1);
    await act(async()=>minimum.props.onChange({target:{valueAsNumber:0}}));
    assert.equal(draft.quizPassMinimum,0);
    await act(async()=>minimum.props.onChange({target:{valueAsNumber:NaN}}));
    assert.equal(draft.quizPassMinimum,undefined);
    await act(async()=>renderer.root.findByProps({'aria-label':'Show result'}).props.onClick());
    const outcomes=(tone)=>renderer.root.findAll(node=>node.type==='strong' && node.props['data-answer-outcome']===tone).map(node=>node.children.join(''));
    const rows=renderer.root.findAllByProps({className:'quiz-category-result'});
    assert.deepEqual(rows.map(row=>row.props['data-depth']),[0,1,2]);
    assert.deepEqual(rows.map(row=>row.props.style['--ui-quiz-category-depth']),[0,1,2]);
    assert.deepEqual(rows.map(row=>row.findByType('dt').findByType('bdi').children.join('')),['root','section','cat']);
    assert.deepEqual(outcomes('incorrect'),['Failed','Failed','Failed','Failed']);
    await act(async()=>settings.set('tree:quiz-tree:quizAnswers',{q:'1'}));
    assert.deepEqual(outcomes('correct'),['Passed','Passed','Passed','Passed']);
    assert.deepEqual(outcomes('incorrect'),[]);
  } finally {
    if(renderer) await act(async()=>renderer.unmount());
    globalThis.fetch=priorFetch;
    if(priorStorage===undefined) delete globalThis.localStorage; else globalThis.localStorage=priorStorage;
  }
});

test('the optional example seeds ten localized, gradeable questions in two editable categories', async () => {
  const {initialQuizNodes}=await import('../src/domain/trees/quiz-example.ts');
  for(const lang of ['ar','en','de']){
    const t=(key,...values)=>translateText(key,lang,...values);
    const nodes=validateNodes(initialQuizNodes(true,'quiz',baseTypes,t));
    const questions=nodes.filter(n=>n.kind==='item');
    assert.equal(questions.length,10);
    assert.deepEqual(nodes.filter(n=>n.kind==='category').map(cat=>questions.filter(n=>n.parentId===cat.id).length),[5,5]);
    assert.equal(new Set(nodes.map(n=>n.id)).size,12);
    assert(questions.every(n=>configuredQuiz(n)&&n.quiz.correctExplanation));
    assert.deepEqual(new Set(questions.map(n=>n.quiz.kind)),new Set(['value','singleChoice','choice']));
    assert(questions.some(n=>n.quiz.kind==='choice'&&n.quiz.correct.includes(',')));
    assert.equal(quizResults(nodes,{}).totalMinimum,6);
    const answers=Object.fromEntries(questions.map(n=>[n.id,n.quiz.correct]));
    assert.deepEqual(quizResults(nodes,answers).total,{score:10,possible:10,answered:10,questions:10});
  }
  assert.deepEqual(initialQuizNodes(false,'quiz',baseTypes,$tr),[]);
  assert.deepEqual(initialQuizNodes(true,'tasks',baseTypes,$tr),[]);
  assert.equal(initialQuizNodes(true,'custom-quiz',[{id:'custom-quiz',semantics:'quiz'}],$tr).length,12);
  assert.notEqual(initialQuizNodes(true,'quiz',baseTypes,$tr)[0].id,initialQuizNodes(true,'quiz',baseTypes,$tr)[0].id);
});

test('all tree types offer optional examples and preserve opt-in while switching types', async () => {
  const TreeDialog=(await import('../src/features/tree-editor/components/TreeDialog.tsx')).default;
  let received,renderer;
  const types=[...baseTypes,{id:'my-tasks',semantics:'tasks',name:'Custom tasks'}];
  function Probe(){
    const [newTree,setNewTree]=React.useState({name:'Example',type:'content',folder:''});
    const value={modal:'tree',createTree:(_,include)=>{received=include;},$tr,newTree,setNewTree,
      types,typeName:(type)=>$tr(type.name),folders:[],busy:false};
    return React.createElement(WorkspaceContext.Provider,{value},React.createElement(TreeDialog));
  }
  await act(async()=>{renderer=create(React.createElement(Probe));});
  try {
    const pick=async(type)=>act(async()=>renderer.root.findAllByType('select')[0].props.onChange({target:{value:type}}));
    const submit=()=>renderer.root.findByType('form').props.onSubmit({});
    assert.equal(checkboxes(renderer.root)[0].props.checked,false);
    for(const {id} of types){
      await pick(id);
      const [checkbox]=checkboxes(renderer.root);
      assert.equal(checkbox.props.checked,false);
      assert(renderer.root.findByProps({id:checkbox.props['aria-describedby']}).children.join('').trim());
      submit();assert.equal(received,false);
    }
    await pick('content');
    await act(async()=>checkboxes(renderer.root)[0].props.onChange({target:{checked:true}}));
    await pick('tasks');
    assert.equal(checkboxes(renderer.root)[0].props.checked,true);
    submit();assert.equal(received,true);
    await pick('my-tasks');
    assert.equal(checkboxes(renderer.root)[0].props.checked,true);
    submit();assert.equal(received,true);
    await act(async()=>checkboxes(renderer.root)[0].props.onChange({target:{checked:false}}));
    submit();assert.equal(received,false);
  } finally { await act(async()=>renderer.unmount()); }
});

test('each example has valid localized, independent nodes and useful per-type data',async()=>{
  const {initialTreeExample,treeExampleCopy}=await import('../src/domain/trees/tree-example.ts');
  const {flatten,visibleOutline}=await import('../src/domain/trees/model.ts');
  const {normalizeProperties,validateDefinitions,propertyValue}=await import('../src/domain/properties/tree-properties.ts');
  for(const lang of ['ar','en','de']){
    const t=(key,...values)=>translateText(key,lang,...values);
    for(const type of baseTypes){
      const blank=initialTreeExample(false,type.id,baseTypes,t);
      assert.deepEqual(blank,{nodes:[],propertyDefinitions:[]});
      const {nodes,propertyDefinitions}=initialTreeExample(true,type.id,baseTypes,t);
      assert.notEqual(translateText(treeExampleCopy(type.id,baseTypes).hint,"en"),translateText(treeExampleCopy(type.id,baseTypes).hint,"de"));
      const checked=normalizeProperties(validateNodes(nodes),validateDefinitions(propertyDefinitions));
      assert(checked.length>=6);
      assert(checked.every(n=>n.name.trim()));
      assert.equal(flatten(checked).length,checked.length);
      const other=initialTreeExample(true,type.id,baseTypes,t);
      assert(!other.nodes.some(otherNode=>nodes.some(node=>node.id===otherNode.id)));
      if(type.id==='tasks'){
        assert.deepEqual(new Set(checked.filter(n=>n.kind==='item').map(n=>n.status)),new Set(['todo','inProgress','blocked','done']));
        assert.equal(checked.filter(n=>n.done).length,1);
        const roots=checked.filter(n=>!n.parentId).map(n=>n.id);
        assert.equal(visibleOutline(checked,null,new Set(roots)).filter(row=>row.node.kind==='item').length,4);
      }
      if(type.id==='properties'){
        const [quantity,storage]=propertyDefinitions;
        assert.equal(propertyValue(checked[0].props,quantity.id),'25');
        assert.equal(new Set(checked.filter(n=>n.kind==='item').map(n=>propertyValue(n.props,storage.id))).size,2);
      }
      if(type.id==='content'||type.id==='knowledge'){
        assert(flatten(checked).some(({depth})=>depth===2));
        assert(checked.some(n=>n.description));
      }
      if(type.id==='quiz') assert.equal(checked.filter(n=>n.quiz).length,10);
    }
  }
  assert.equal(treeExampleCopy('not-a-type',baseTypes),null);
  const custom=[{id:'my-workflow',semantics:'tasks'}];
  assert(initialTreeExample(true,'my-workflow',custom,$tr).nodes.some(n=>n.status==='blocked'));
});

test('single choice rejects a multi-answer key or selection without changing older multiple-choice data', () => {
  const single={...choice,kind:'singleChoice'};
  const node=make('s',null,'item',single);
  assert.equal(validateNodes([node])[0].quiz.kind,'singleChoice');
  assert.equal(scoreAnswer(single,'1'),true);
  assert.equal(scoreAnswer(single,'0'),false);
  assert.equal(scoreAnswer(single,'0,1'),undefined);
  assert.equal(configuredQuiz({...node,quiz:{...single,correct:'0,1'}}),undefined);
  assert.throws(()=>validateNodes([{...node,quiz:{...single,correct:'0,1'}}]));
  assert.equal(validateNodes([make('old',null,'item',choice)])[0].quiz.kind,'choice');
  assert.equal(scoreAnswer(choice,'0,1'),false);
});

test('the single-answer editor and cards use exclusive radio groups and replace the saved choice', async () => {
  const single={...choice,kind:'singleChoice'};
  const node=make('s',null,'item',single);
  const localTree={...quizTree,nodes:[node]};
  const wsCase={...ws,tree:localTree};
  const priorFetch=globalThis.fetch, priorStorage=globalThis.localStorage;
  const store=new Map();
  globalThis.fetch=async()=>new Response(JSON.stringify({owner:null,values:{}}));
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  let renderer,draft;
  const radios=(id)=>renderer.root.findByProps({id}).findAllByType('input').filter(input=>input.props.type==='radio');
  function Probe(){
    const {load}=useSettings();
    React.useEffect(()=>{void load(null);},[load]);
    const [current,setDraft]=React.useState(node);draft=current;
    return React.createElement(WorkspaceContext.Provider,{value:wsCase},
      React.createElement(NodeTypeProvider,null,React.createElement('main',null,
        React.createElement('section',{id:'single-editor'},React.createElement(NodeTypeFields,{draft:current,setDraft})),
        React.createElement('section',{id:'single-front'},React.createElement(QuizFace,{node,back:false})),
        React.createElement('section',{id:'single-back'},React.createElement(QuizFace,{node,back:true})))));
  }
  try{
    await act(async()=>{renderer=create(React.createElement(SettingsStore,null,React.createElement(Probe)));});
    const editor=renderer.root.findByProps({id:'single-editor'});
    assert.deepEqual(editor.findAllByType('option').map(option=>option.props.value),['value','singleChoice','choice']);
    for(const id of ['single-editor','single-front','single-back']){
      assert.equal(radios(id).length,3);
      assert.equal(new Set(radios(id).map(input=>input.props.name)).size,1);
    }
    assert.equal(new Set(['single-editor','single-front','single-back'].map(id=>radios(id)[0].props.name)).size,3);
    await act(async()=>radios('single-editor')[0].props.onChange({target:{checked:true}}));
    assert.equal(draft.quiz.correct,'0');
    assert.deepEqual(radios('single-editor').map(input=>input.props.checked),[true,false,false]);
    for(const i of [0,1]){
      await act(async()=>radios('single-front')[i].props.onChange({target:{checked:true}}));
      const saved=JSON.parse(store.get('aghsan-settings:guest'))['tree:quiz-tree:quizAnswers'].s;
      assert.equal(saved,String(i));
      assert.equal(radios('single-front').filter(input=>input.props.checked).length,1);
    }
    assert.deepEqual(radios('single-back').map(input=>input.props.checked),[false,true,false]);
    assert(radios('single-back').every(input=>input.props.disabled));
  } finally{
    if(renderer) await act(async()=>renderer.unmount());
    globalThis.fetch=priorFetch;
    if(priorStorage===undefined) delete globalThis.localStorage; else globalThis.localStorage=priorStorage;
  }
});

test('answer controls and text follow the live interface direction, not the language of their content', async () => {
  const {Preferences,usePreferences}=await import('../src/features/preferences/preferences.tsx');
  const currentChoice=make('mixed',null,'item',{...choice,choices:['Berlin!','برلين!','Bonn?'],correct:'1',correctExplanation:'Genau!'});
  const currentValue=make('typed',null,'item',{...value,correct:'Berlin!',wrongExplanation:'الجواب غير صحيح.'});
  const localTree={...quizTree,nodes:[currentChoice,currentValue]};
  const previous={fetch:globalThis.fetch,localStorage:globalThis.localStorage,document:globalThis.document};
  const store=new Map([['aghsan-settings:guest',JSON.stringify({'tree:quiz-tree:quizAnswers':{typed:'فرانكفورت؟'}})]]);
  globalThis.fetch=async()=>new Response(JSON.stringify({owner:null,values:{}}));
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  globalThis.document={documentElement:{dir:'rtl',lang:'ar',dataset:{}},title:''};
  let renderer,preferences;
  function Probe(){
    preferences=usePreferences();
    const {load}=useSettings();
    React.useEffect(()=>{void load(null);},[load]);
    const wsCase={...ws,tree:localTree,$tr:preferences.t};
    const block=(id,component)=>React.createElement('section',{id,key:id},component);
    return React.createElement(WorkspaceContext.Provider,{value:wsCase},
      React.createElement(NodeTypeProvider,null,React.createElement('main',null,
        block('choice-front',React.createElement(QuizFace,{node:currentChoice,back:false})),
        block('choice-back',React.createElement(QuizFace,{node:currentChoice,back:true})),
        block('value-front',React.createElement(QuizFace,{node:currentValue,back:false})),
        block('value-back',React.createElement(QuizFace,{node:currentValue,back:true})),
        block('choice-editor',React.createElement(NodeTypeFields,{draft:currentChoice,setDraft(){}})),
        block('value-editor',React.createElement(NodeTypeFields,{draft:currentValue,setDraft(){}})))));
  }
  try{
    await act(async()=>{renderer=create(React.createElement(Preferences,null,React.createElement(Probe)));});
    const section=(id)=>renderer.root.findByProps({id});
    for(const [language,dir] of [['ar','rtl'],['de','ltr'],['en','ltr'],['ar','rtl']]){
      await act(async()=>preferences.setLanguage(language));
      assert.equal(document.documentElement.dir,dir);
      for(const id of ['choice-front','choice-back']){
        const texts=section(id).findAllByProps({className:'quiz-option'}).map(label=>label.findByType('bdi'));
        assert.deepEqual(texts.map(text=>text.children.join('')),['Berlin!','برلين!','Bonn?']);
        assert(texts.every(text=>text.props.dir===dir));
      }
      assert.equal(section('value-front').findByType('input').props.dir,dir);
      assert.equal(section('value-back').findByType('input').props.dir,dir);
      assert.equal(section('value-back').findAllByType('bdi').find(text=>text.children.includes('فرانكفورت؟')).props.dir,dir);
      for(const id of ['choice-editor','value-editor']){
        const fields=section(id).findAllByType('input').filter(input=>['Berlin!','برلين!','Bonn?'].includes(input.props.value));
        assert(fields.length>0&&fields.every(input=>input.props.dir===dir));
      }
    }
  } finally{
    if(renderer) await act(async()=>renderer.unmount());
    for(const [key,value] of Object.entries(previous)){
      if(value===undefined) delete globalThis[key]; else globalThis[key]=value;
    }
  }
});
