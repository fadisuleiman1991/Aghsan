import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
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
const { baseTypes, flatten, validateNodes } = await import('../src/domain/trees/model.ts');
const { emptyQuiz, quizResults, configuredQuiz, scoreAnswer, choiceSelectionIndices, encodeChoiceSelection, meetsQuizPassMinimum } = await import('../src/domain/trees/quiz.ts');
const { taskStatus } = await import('../src/domain/trees/tasks.ts');
const { orderedTaskStages, groupTaskStages, validateTaskStages, assignTaskStage, currentTaskStage, taskStageTitle, reorderTaskStage, insertTaskStage, deleteTaskStage, restoreRemovedTaskStages, moveTasksToStage, readTaskStages, emptyTaskStages } = await import('../src/domain/trees/task-stages.ts');
const taskBoardColumns = (nodes, limit) => groupTaskStages(nodes, orderedTaskStages(), limit);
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

mockMenuDocument();
const { default: FieldMenu } = await import("../src/shared/ui/FieldMenu.tsx");
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const { WorkspaceContext } = await import('../src/workspace/context.tsx');
const { default: NodeTypeFields } = await import('../src/features/tree-editor/components/fields/NodeTypeFields.tsx');
const { default: QuizFace } = await import('../src/features/tree-editor/components/cards/QuizFace.tsx');
const { NodeTypeProvider } = await import('../src/features/tree-editor/components/fields/NodeTypeProvider.tsx');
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
  const TreeProgress=(await import('../src/features/tree-editor/components/toolbar/TreeProgress.tsx')).default;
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
    await act(async()=>renderer.root.findByProps({'aria-label':'Statistics'}).props.onClick());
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

test('the optional example seeds eighteen localized, gradeable questions in two editable categories', async () => {
  const {initialQuizNodes}=await import('../src/domain/trees/quiz-example.ts');
  for(const lang of ['ar','en','de']){
    const t=(key,...values)=>translateText(key,lang,values);
    const nodes=validateNodes(initialQuizNodes(true,'quiz',baseTypes,t));
    const questions=nodes.filter(n=>n.kind==='item');
    assert.equal(questions.length,18);
    assert.deepEqual(nodes.filter(n=>n.kind==='category').map(cat=>questions.filter(n=>n.parentId===cat.id).length),[9,9]);
    assert.equal(new Set(nodes.map(n=>n.id)).size,20);
    assert(questions.every(n=>configuredQuiz(n)&&n.quiz.correctExplanation));
    assert.deepEqual(new Set(questions.map(n=>n.quiz.kind)),new Set(['value','singleChoice','choice']));
    assert(questions.some(n=>n.quiz.kind==='choice'&&n.quiz.correct.includes(',')));
    assert.equal(quizResults(nodes,{}).totalMinimum,6);
    const answers=Object.fromEntries(questions.map(n=>[n.id,n.quiz.correct]));
    assert.deepEqual(quizResults(nodes,answers).total,{score:18,possible:18,answered:18,questions:18});
  }
  assert.deepEqual(initialQuizNodes(false,'quiz',baseTypes,$tr),[]);
  assert.deepEqual(initialQuizNodes(true,'tasks',baseTypes,$tr),[]);
  assert.equal(initialQuizNodes(true,'custom-quiz',[{id:'custom-quiz',semantics:'quiz'}],$tr).length,20);
  assert.notEqual(initialQuizNodes(true,'quiz',baseTypes,$tr)[0].id,initialQuizNodes(true,'quiz',baseTypes,$tr)[0].id);
});

test('all tree types offer optional examples and preserve opt-in while switching types', async () => {
  const TreeDialog=(await import('../src/features/tree-editor/components/tree-settings/TreeDialog.tsx')).default;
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
    const pick=async(type)=>act(async()=>renderer.root.findAllByType(FieldMenu)[0].props.onValueChange(type));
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
    const t=(key,...values)=>translateText(key,lang,values);
    for(const type of baseTypes){
      const blank=initialTreeExample(false,type.id,baseTypes,t);
      assert.deepEqual(blank,{nodes:[],propertyDefinitions:[]});
      const {nodes,propertyDefinitions}=initialTreeExample(true,type.id,baseTypes,t);
      assert.notEqual(translateText(treeExampleCopy(type.id,baseTypes).hint,"en"),translateText(treeExampleCopy(type.id,baseTypes).hint,"de"));
      const checked=normalizeProperties(validateNodes(nodes),validateDefinitions(propertyDefinitions));
      assert.equal(checked.length,20);
      assert(checked.every(n=>n.name.trim()));
      assert.equal(flatten(checked).length,checked.length);
      const other=initialTreeExample(true,type.id,baseTypes,t);
      assert(!other.nodes.some(otherNode=>nodes.some(node=>node.id===otherNode.id)));
      if(type.id==='tasks'){
        assert.deepEqual(new Set(checked.filter(n=>n.kind==='item').map(n=>n.status)),new Set(['todo','inProgress','blocked','done']));
        assert.equal(checked.filter(n=>n.done).length,4);
        const roots=checked.filter(n=>!n.parentId).map(n=>n.id);
        assert.equal(visibleOutline(checked,null,new Set(roots)).filter(row=>row.node.kind==='item').length,17);
      }
      if(type.id==='properties'){
        const [quantity,storage]=propertyDefinitions;
        assert.equal(propertyValue(checked[0].props,quantity.id),'131');
        assert.equal(new Set(checked.filter(n=>n.kind==='item').map(n=>propertyValue(n.props,storage.id))).size,2);
      }
      if(type.id==='content'||type.id==='knowledge'){
        assert(flatten(checked).some(({depth})=>depth===2));
        assert(checked.some(n=>n.description));
      }
      if(type.id==='quiz') assert.equal(checked.filter(n=>n.quiz).length,18);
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
    assert.deepEqual(optionsOf(editor.findByType(FieldMenu)),['value','singleChoice','choice']);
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
  globalThis.document = menuDocument({documentElement:{dir:'rtl',lang:'ar',dataset:{}},title:''});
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

test('task board groups nested tasks by progress in outline order, not file or title order', () => {
  const nodes = validateNodes([
    {...make('A after', 'branch', 'item'), order: 2},
    {...make('Z before', 'branch', 'item'), order: 1},
    {...make('root done', null, 'item'), done: true},
    {...make('blocked', 'sub', 'item'), status: 'blocked', done: true},
    {...make('progress', 'branch', 'item'), status: 'inProgress'},
    make('branch', null, 'category'), make('sub', 'branch', 'category'),
    {...make('Other todo', null, 'item'), order: 2},
  ]);
  const ordered = flatten(nodes).map(({node}) => node);
  const summary = columns => Object.fromEntries(columns.map(({stage,nodes,total}) => [stage.id,[nodes.map(n=>n.id),total]]));
  assert.deepEqual(summary(taskBoardColumns(ordered)), {
    todo: [['Z before','A after','Other todo'],3], inProgress: [['progress'],1],
    done: [['root done'],1], blocked: [['blocked'],1],
  });
  assert.deepEqual(summary(taskBoardColumns(ordered, 2)), {
    todo: [[],3], inProgress: [['progress'],1], done: [[],1], blocked: [['blocked'],1],
  });
  const shifted = ordered.map(node => node.id === 'Z before' ? {...node, status:'done', done:true} : node);
  assert.deepEqual(summary(taskBoardColumns(shifted)).done, [['Z before','root done'],2]);
  assert.deepEqual(summary(taskBoardColumns(flatten(nodes, 'sub').map(r => r.node))).blocked, [['blocked'],1]);
});

test('extra stages are positioned only beside in progress and keep semantic status and tree order', () => {
  const before = { id: 'stage-21c3830e-8281-4667-a364-bac0d532bcb9', name: ' Review ' };
  const after = { id: 'stage-7619b364-b3b3-4f3a-ad30-d22cd4e0633a', name: 'Testing' };
  const config = validateTaskStages({labels:{todo:'Backlog', done:'Released'},before:[before],after:[after]});
  const stages = orderedTaskStages(config);
  assert.deepEqual(stages.map(s => s.id), ['todo', before.id, 'inProgress', after.id, 'done', 'blocked']);
  assert.equal(stages[1].name, 'Review');
  assert.equal(taskStageTitle(stages[0], k => k), 'Backlog');
  const originals = [make('B', null), make('A', null)].map(n => assignTaskStage(n, stages[1]));
  const column = groupTaskStages(validateNodes(originals), stages).find(c => c.stage.id === before.id);
  assert.deepEqual(column.nodes.map(n => n.id), ['B','A']);
  assert.ok(column.nodes.every(n => n.status === 'inProgress'));
  const finished = assignTaskStage(column.nodes[0], stages[4]);
  assert.equal(finished.taskStageId, undefined);
  assert.equal(finished.done, true);
  assert.equal(currentTaskStage(column.nodes[0], orderedTaskStages()).id, 'inProgress');
  assert.throws(() => validateTaskStages({...config, after:[before]}));
  assert.throws(() => validateTaskStages({...config, before:[{id:'done',name:'Override'}]}));
});

test('basic stages stay fixed; custom stages can move around In progress between To do and Done', () => {
  const review = { id: 'stage-21c3830e-8281-4667-a364-bac0d532bcb9', name: 'Review' };
  const draft = insertTaskStage(emptyTaskStages, review);
  assert.deepEqual(orderedTaskStages(draft).map(s => s.id), ['todo', 'inProgress', review.id, 'done', 'blocked']);
  for (const [from, to] of [['done','todo'], [review.id,'todo'], [review.id,'done'], [review.id,'blocked']]) {
    assert.equal(reorderTaskStage(draft, from, to), draft);
  }
  const moved = reorderTaskStage(draft, review.id, 'inProgress');
  const persisted = readTaskStages(JSON.stringify(validateTaskStages(moved)));
  assert.deepEqual(orderedTaskStages(persisted).map(s => s.id), ['todo', review.id, 'inProgress', 'done', 'blocked']);
  const old = { ...draft, order: ['done', review.id, 'todo', 'inProgress', 'blocked'] };
  assert.deepEqual(orderedTaskStages(readTaskStages(JSON.stringify(old))).map(s => s.id),
    ['todo', review.id, 'inProgress', 'done', 'blocked']);
  assert.throws(() => validateTaskStages({...moved, order: ['todo','todo','done','blocked',review.id]}));
  assert.throws(() => validateTaskStages({...moved, order: ['todo','done','blocked',review.id]}));
});

test('deleting a custom stage restores its tasks to In progress without deleting or moving nodes', () => {
  const review = { id: 'stage-21c3830e-8281-4667-a364-bac0d532bcb9', name: 'Review' };
  const cfg = insertTaskStage(emptyTaskStages, review);
  const reviewStage = orderedTaskStages(cfg).find(stage => stage.id === review.id);
  const nodes = [assignTaskStage(make('review', 'category'), reviewStage), make('keep', null)];
  const next = deleteTaskStage(cfg, review.id);
  assert.equal(deleteTaskStage(cfg, 'inProgress'), cfg);
  assert.equal(validateTaskStages(next), undefined);
  const [returned, kept] = restoreRemovedTaskStages(nodes, cfg, next);
  assert.deepEqual({...returned}, {...nodes[0], taskStageId: undefined});
  assert.equal(currentTaskStage(returned, orderedTaskStages(next)).id, 'inProgress');
  assert.equal(kept, nodes[1]);
});

test('one multi-card stage change leaves tree parents, order and other cards intact', () => {
  const stages = orderedTaskStages();
  const nodes = [make('group', null, 'category'), make('b','group'), make('a',null), make('c',null)];
  const ids = new Set(['group','b','a']);
  const result = moveTasksToStage(nodes, ids, stages[2], stages);
  assert.deepEqual(result.map(({ id, parentId }) => [id, parentId]), nodes.map(({ id, parentId }) => [id, parentId]));
  assert.equal(result[0], nodes[0]);
  assert.equal(result[3], nodes[3]);
  assert.ok(result.slice(1,3).every(n => n.status === 'done'));
  assert.equal(moveTasksToStage(result, ids, stages[2], stages)[1], result[1]);
});

test('deleting a stage and returning its tasks is one editor undo/redo operation', async () => {
  const { useTreeEditor } = await import('../src/features/tree-editor/hooks/useTreeEditor.ts');
  const review = { id: 'stage-21c3830e-8281-4667-a364-bac0d532bcb9', name: 'Review' };
  const taskStages = insertTaskStage(emptyTaskStages, review);
  const reviewStage = orderedTaskStages(taskStages).find(stage => stage.id === review.id);
  const nodes = [assignTaskStage(make('review', null), reviewStage)];
  const user = { id: 'qa', email: 'qa@example.invalid' };
  let editor, renderer;
  function Probe() {
    editor = useTreeEditor(user, key => assert.fail(key), undefined,
      () => ({ id:'test-task-tree', owner:user.id, nodes, taskStages, propertyDefinitions:[] }));
    return null;
  }
  await act(async () => { renderer = create(React.createElement(Probe)); });
  await act(async () => { assert.equal(editor.commitTaskStages(deleteTaskStage(taskStages, review.id)), true); });
  assert.equal(editor.past.length, 1);
  assert.equal(editor.tree.nodes[0].taskStageId, undefined);
  assert.equal(editor.tree.taskStages, undefined);
  await act(async () => editor.undo());
  assert.equal(editor.tree.nodes[0].taskStageId, review.id);
  assert.equal(orderedTaskStages(editor.tree.taskStages).filter(stage => stage.id === review.id).length, 1);
  await act(async () => editor.redo());
  assert.equal(editor.tree.nodes[0].taskStageId, undefined);
  assert.equal(editor.tree.taskStages, undefined);
  await act(async () => renderer.unmount());
});

test('task status is an icon inside editable card footers and stays a labeled field in the table', async () => {
  const { default: CardActionFooter } = await import('../src/features/tree-editor/components/cards/CardActionFooter.tsx');
  const { default: TaskStatusField } = await import('../src/features/tree-editor/components/tasks/TaskStatusField.tsx');
  const item = { ...make('Task', null), status: 'done' };
  const ctx = { $tr, tree:{id:'task-status', type:'tasks', nodes:[item]}, activeType:{semantics:'tasks'},
    owned:true, user:null, busy:false, multiIds:new Set() };
  const Probe = ({owned}) => React.createElement(SettingsStore, null,
    React.createElement(WorkspaceContext.Provider, {value:{...ctx,owned}},
      React.createElement(NodeTypeProvider, null,
        React.createElement(React.Fragment, null,
          React.createElement(CardActionFooter, {node:item,name:item.name,branchCount:0}),
          React.createElement('div', {id:'table-cell'}, React.createElement(TaskStatusField, {node:item}))))));
  let renderer;
  await act(async () => { renderer = create(React.createElement(Probe,{owned:true})); });
  const button = (root, cls) => root.findAllByType('button').find(element=>element.props.className?.includes(cls));
  const footer = renderer.root.findByProps({'data-task-status-action':true});
  const icon = button(footer, 'card-task-status');
  assert.equal(icon.props['data-task-status'], 'done');
  assert.match(icon.props['aria-label'], /Status: Task/);
  assert.match(icon.props['aria-label'], new RegExp($tr('taskDone') === 'taskDone' ? 'Done|Completed' : $tr('taskDone'), 'i'));
  assert.ok(icon.findByType('svg'));
  const table = renderer.root.findByProps({id:'table-cell'});
  const field = button(table, 'field-menu-trigger node-status');
  assert.ok(Object.hasOwn(field.props,'data-field-menu'));
  assert.ok(field.findByType('span').children[0]);
  assert.equal(button(table, 'card-task-status'), undefined);
  await act(async () => renderer.update(React.createElement(Probe,{owned:false})));
  assert.equal(button(renderer.root,'card-task-status'), undefined);
  await act(async () => renderer.unmount());
});

test('saved examples translate the same nodes, quiz content and select schema between all built-in languages', async () => {
  const { initialTreeExample } = await import('../src/domain/trees/tree-example.ts');
  const { validateDefinitions } = await import('../src/domain/properties/tree-properties.ts');
  const { translatedTreeText } = await import('../src/domain/trees/translated-tree-text.ts');
  const { localizedPropertyValue } = await import('../src/domain/properties/localized-tree-properties.ts');
  const { findTranslation } = await import('../src/domain/trees/manual-data-translations.ts');
  const langs = ['ar', 'en', 'de'];
  function seed(type, lang) {
    const payload = JSON.parse(JSON.stringify(initialTreeExample(true, type, baseTypes,
      (key, ...args) => translateText(key, lang, args))));
    return {
      nodes: validateNodes(payload.nodes),
      definitions: validateDefinitions(payload.propertyDefinitions),
    };
  }
  for (const { id } of baseTypes) {
    const localized = Object.fromEntries(langs.map((lang) => [lang, seed(id, lang)]));
    for (const from of langs) for (const to of langs) {
      const { nodes, definitions } = localized[from];
      const other = localized[to];
      for (const [i, node] of nodes.entries()) {
        const expected = other.nodes[i];
        const translate = (text) => translatedTreeText(node, text, to);
        assert.equal(translate(node.name), expected.name);
        assert.equal(translate(node.description), expected.description);
        if (node.quiz) {
          assert.equal(translate(node.quiz.prompt), expected.quiz.prompt);
          assert.equal(translate(node.quiz.correctExplanation), expected.quiz.correctExplanation);
          assert.deepEqual(node.quiz.choices.map(translate), expected.quiz.choices);
          assert.equal(node.quiz.correct, expected.quiz.correct);
        }
        const storage = node.props.find((prop) => prop.id === 'example-storage');
        if (storage) assert.equal(localizedPropertyValue(node, storage, to, 'select', undefined, definitions[1]),
          expected.props.find((prop) => prop.id === storage.id).value);
      }
      for (const [i, def] of definitions.entries()) {
        assert.equal(findTranslation(def.dataTranslations, def.name, to), other.definitions[i].name);
        assert.deepEqual(def.options.map((option) => findTranslation(def.dataTranslations, option, to)),
          other.definitions[i].options);
      }
    }
  }
});

test('configurable examples honor counts, depth, and the selected tree type', async () => {
  const { treeCreationExample } = await import('../src/domain/trees/tree-example.ts');
  const { validateNodeRelations, normalizeRelationTypes } = await import('../src/domain/trees/node-relations.ts');
  const { validateRankedTree } = await import('../src/domain/trees/node-levels.ts');
  const { validateDefinitions, normalizeProperties } = await import('../src/domain/properties/tree-properties.ts');
  const options = { nodes: 42, depth: 6, properties: 5, relations: 31, shortcuts: 10, valueType: 'mixed' };
  const t = (message, ...args) => translateText(message, 'ar', args);
  for (const type of baseTypes) {
    const example = treeCreationExample(true, type.id, baseTypes, t, options);
    const definitions = validateDefinitions(example.propertyDefinitions);
    const nodes = normalizeProperties(validateNodes(example.nodes), definitions);
    validateRankedTree(nodes);
    validateNodeRelations(nodes, normalizeRelationTypes(example.relationTypes));
    const byId = new Map(nodes.map(node => [node.id, node]));
    assert.equal(nodes.length, 42);
    assert.equal(Math.max(...flatten(nodes).map(row => row.depth)) + 1, 6);
    assert.equal(nodes.filter(node => node.relationTypeId).length, 31);
    assert.equal(nodes.filter(node => node.shortcutTo).length, 10);
    assert(nodes.filter(node => node.shortcutTo).every(node =>
      byId.get(node.shortcutTo)?.kind === 'item' && !byId.get(node.shortcutTo).shortcutTo));
    assert.deepEqual(definitions.map(field => field.type), ['text','number','select','text','number']);
    assert(nodes.filter(node => !node.shortcutTo).every(node => node.props.length === 5));
    assert(nodes[0].dataTranslations[0].values.de);
    if(type.id === 'tasks') assert.equal(new Set(nodes.filter(node => node.status).map(node => node.status)).size, 4);
    if(type.id === 'quiz') assert.equal(nodes.filter(node => node.quiz).length, 27);
  }
  const one = treeCreationExample(true, 'content', baseTypes, t, { ...options, nodes: 1, valueType: 'number' });
  assert.equal(one.nodes.length, 1);
  assert(!one.nodes[0].shortcutTo && !one.nodes[0].relationTypeId);
  assert(one.propertyDefinitions.every(field => field.type === 'number'));
  const large = treeCreationExample(true, 'quiz', baseTypes, t, {
    ...options, nodes: 1000, depth: 12, properties: 20, relations: 999, shortcuts: 980,
  });
  assert.equal(validateNodes(large.nodes).length, 1000);
  assert(new TextEncoder().encode(JSON.stringify(large.nodes)).length < 12_000_000);
  assert.equal(treeCreationExample(false, 'content', baseTypes, t, options).nodes.length, 0);
});

test('default quiz cards use the original title, question controls and marked answer choices', async () => {
  const {default:NodeCard}=await import('../src/features/tree-editor/components/cards/NodeCard.tsx');
  const q = { ...make('lesson', null, 'item', {...choice,prompt:'The prompt',choices:['Wrong answer','Right answer','Another choice'],correct:'1',correctExplanation:'Because it is right.'}),
    description:'Hidden legacy description', image:'/scene.webp' };
  const ctx = {...ws,tree:{...quizTree,nodes:[q]},view:'grid',selected:null,multiIds:new Set(),
    cardFace:'image',drag:{current:null},label:(key)=>key,$tr:(s)=>s};
  function App({back=false,view='grid'}){
    return React.createElement(SettingsStore,null,React.createElement(WorkspaceContext.Provider,{
      value:{...ctx,view,cardFace:back?'description':'image'},
    },React.createElement(NodeTypeProvider,null,React.createElement(NodeCard,{node:q}))));
  }
  for(const view of ['grid','slides']){
    let ui;
    await act(()=>{ui=create(React.createElement(App,{view}));});
    const find=()=>ui.root.findByProps({className:'quiz-face'});
    let face=find();
    assert.equal(face.findByType('legend').findByType('bdi').children[0],'The prompt');
    const live=ui.root.findByProps({className:'card-live-face'});
    assert.equal(live.findByType('img').props.src,'/scene.webp');
    assert.equal(live.findByType('h3').props.title,q.name);
    assert.equal(face.findAllByType('input').length,3);
    await act(()=>ui.unmount());
    await act(()=>{ui=create(React.createElement(App,{view,back:true}));});
    face=find();
    assert.equal(face.findByType('legend').findByType('bdi').children[0], 'The prompt');
    const correct=face.findByProps({'data-answer-outcome':'correct'});
    assert.equal(correct.findByType('bdi').children[0],'Right answer');
    assert(face.findAllByType('bdi').some((item)=>item.children[0]==='Because it is right.'));
    assert(!JSON.stringify(ui.toJSON()).includes('Hidden legacy description'));
    assert.equal(face.findAllByType('img').length,0);
    assert.equal(face.findAllByType('input').length,3);
    await act(()=>ui.unmount());
  }
});
