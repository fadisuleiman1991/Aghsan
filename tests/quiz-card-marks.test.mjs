import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import React from 'react';
import { create, act } from 'react-test-renderer';
import { test } from 'node:test';
import assert from 'node:assert/strict';

registerHooks({
  resolve(s, c, next) {
    if (s.startsWith('.') && !/\.[a-z]+$/i.test(s)) {
      for (const ext of ['.tsx', '.ts']) {
        const u = new URL(s + ext, c.parentURL);
        if (existsSync(fileURLToPath(u))) return { url: u.href, shortCircuit: true };
      }
    }
    return next(s, c);
  },
  load(url, c, next) {
    if (url.startsWith('file:') && /\.tsx?$/.test(url) && !url.includes('node_modules')) {
      const fileName = fileURLToPath(url);
      return {
        format: 'module',
        source: ts.transpileModule(readFileSync(fileName, 'utf8'), {
          fileName,
          compilerOptions: { target: 99, module: 99, jsx: 4 },
        }).outputText,
        shortCircuit: true,
      };
    }
    return next(url, c);
  },
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { WorkspaceContext } = await import('../src/workspace/context.tsx');
const { default: NodeCard } = await import('../src/features/tree-editor/components/cards/NodeCard.tsx');
const {default: GridView}=await import('../src/features/tree-editor/components/cards/GridView.tsx');
const { NodeTypeProvider } = await import('../src/features/tree-editor/components/fields/NodeTypeProvider.tsx');
const { default: NodeIndicators } = await import('../src/features/tree-editor/components/NodeIndicators.tsx');
const { SettingsStore, useSettings } = await import('../src/features/preferences/settings-store.tsx');
const { defaultCardFaces, defaultCardFacesForTree } = await import('../src/domain/trees/card-faces.ts');
const { baseTypes } = await import('../src/domain/trees/model.ts');
const { emptyQuiz } = await import('../src/domain/trees/quiz.ts');
const { translateText } = await import('../src/shared/i18n/i18n.ts');

const category = {
  id: 'group', parentId: null, kind: 'category', name: 'Group',
  props: [], description: '', image: '', color: '#123456', order: 0,
};
const question = (id, points) => ({
  ...category, id, parentId: 'group', kind: 'item', name: id,
  quiz: { ...emptyQuiz, points, prompt: 'What is two plus two?', correct: '4' },
});
const first = question('first', 2.5), second = question('second', 3.5);
const tree = { id: 'study-tree', type: 'quiz', nodes: [category, first, second] };
const base = {
  tree, activeType: baseTypes.find((type) => type.id === 'quiz'),
  user: null, owned: false, multiIds: new Set(), selected: null, cardFace: 'image',
  $tr: (text) => translateText(text, 'en'), setSelected() {},
};
const number = new Intl.NumberFormat('ar', { maximumFractionDigits: 4 });

function App({ view, inspector = false, staticDetails = false, node = category, standalone = false, context }) {
  const { load } = useSettings();
  React.useEffect(() => { void load(null); }, [load]);
  return React.createElement(
    WorkspaceContext.Provider, { value: { ...base, view, ...context } },
    React.createElement(
      NodeTypeProvider, null, standalone
        ? React.createElement(NodeIndicators, { node })
        : React.createElement(NodeCard, { node, inspector, staticDetails }),
    ),
  );
}
const card = (view, options) => React.createElement(SettingsStore, null, React.createElement(App, { view, ...options }));
const flattenText = (node) => typeof node === 'string' ? node : node.children.map(flattenText).join('');
const visible = (renderer) => renderer.root.findByProps({ className: 'card-live-face' });
const marks = (face, expectedName) => {
  const selector = { className: 'node-score node-score-card' };
  const badge = face.findByProps(selector);
  assert.equal(face.findByProps({ className: 'card-preview-controls' }).findByProps(selector), badge);
  assert.equal(badge.props.title, expectedName);
  assert.equal(flattenText(badge.findByProps({ className: 'node-score-reading' })), expectedName);
  const number = badge.findByType('bdi');
  assert.equal(number.props.dir, 'ltr', 'earned/max numbers must not reverse when the card is RTL');
  assert.equal(number.props['aria-hidden'], 'true');
  return flattenText(number);
};

async function fixture(showBackTitle, run, layout = { ...defaultCardFaces, showBackTitle }) {
  const priorFetch = globalThis.fetch, priorStorage = globalThis.localStorage;
  const store = new Map([['aghsan-settings:guest', JSON.stringify({
    'tree:study-tree:quizAnswers': { first: '4', second: '1' },
    'tree:study-tree:cardFaces': layout,
  })]]);
  globalThis.fetch = async () => new Response(JSON.stringify({ owner: null, values: {} }));
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  try { await run(); }
  finally {
    globalThis.fetch = priorFetch;
    if (priorStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = priorStorage;
  }
}

test('grid and slides show just the max or earned/max in the controls, with an accessible label and no duplicate', async () => {
  // The pinch portal's incoming layer mounts the same GridView/NodeCard
  // content as a real destination, rather than a visually guessed placeholder.
  await fixture(true,async()=>{
    let renderer;
    const value={...base,view:'grid',levelNodes:[category],gridColumns:2,autoGridColumns:2,displayLimit:200,canEdit:true};
    try {
      await act(async()=>{renderer=create(React.createElement(SettingsStore,null,
        React.createElement(WorkspaceContext.Provider,{value},
          React.createElement(NodeTypeProvider,null,React.createElement(GridView,{previewLevel:{nodes:[first,second],taskBoard:false}})))));});
      const cards=renderer.root.findAllByType('article');
      assert.deepEqual(cards.map(card=>card.props['data-node-id']),['first','second']);
      assert(cards.every(card=>card.props.draggable===false));
      assert.equal(renderer.root.findByProps({className:'grid-view'}).props.style.gridTemplateColumns,'repeat(2, minmax(0, 1fr))');
      const distant=Array.from({length:82},(_,index)=>({...first,id:"parent-sibling-"+index}));
      await act(async()=>renderer.update(React.createElement(SettingsStore,null,
        React.createElement(WorkspaceContext.Provider,{value},
          React.createElement(NodeTypeProvider,null,React.createElement(GridView,{previewLevel:{nodes:distant,taskBoard:false,target:"parent-sibling-81"}}))))));
      assert.equal(renderer.root.findAllByType('article').length,82);
      assert.equal(renderer.root.findAllByType('article').at(-1).props['data-node-id'],"parent-sibling-81");
    } finally {if(renderer)await act(async()=>renderer.unmount());}
  });

  for (const showBackTitle of [true, false]) {
    await fixture(showBackTitle, async () => {
      for (const view of ['grid', 'slides']) {
        let renderer;
        try {
          await act(async () => { renderer = create(card(view)); });
          assert.equal(renderer.root.findByType('article').props['data-card-face'], 'front');
          assert.equal(marks(visible(renderer), 'Question points: ' + number.format(6)), number.format(6));
          assert.equal(visible(renderer).findAllByType('h3').length, 1);
          await act(async () => renderer.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
          assert.equal(renderer.root.findByType('article').props['data-card-face'], 'back');
          assert.equal(marks(visible(renderer), 'Score: ' + number.format(2.5) + '. Question points: ' + number.format(6)),
            number.format(2.5) + '/' + number.format(6));
          assert.equal(visible(renderer).findAllByType('h3').length, showBackTitle ? 1 : 0);
          await act(async () => renderer.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
          assert.equal(marks(visible(renderer), 'Question points: ' + number.format(6)), number.format(6));
        } finally {
          if (renderer) await act(async () => renderer.unmount());
        }
      }
    });
  }
});
test('item cards, the inspector and generic tree badges preserve their distinct displays', async () => {
  await fixture(false, async () => {
    let renderer;
    const ratio = 'Score ' + number.format(0) + ' / ' + number.format(3.5);
    try {
      await act(async () => { renderer = create(card('grid', { node: second })); });
      assert.equal(marks(visible(renderer), 'Question points: ' + number.format(3.5)),
        number.format(3.5));
      await act(async () => renderer.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
      assert.equal(marks(visible(renderer), 'Score: ' + number.format(0) + '. Question points: ' + number.format(3.5)),
        number.format(0) + '/' + number.format(3.5));
      for (const options of [{ inspector: true, node: second }, { standalone: true, node: second }]) {
        await act(async () => renderer.update(card('grid', options)));
        assert.equal(renderer.root.findAllByProps({ className: 'node-score node-score-card' }).length, 0);
        assert.equal(flattenText(renderer.root.findByProps({ className: 'node-score' })), ratio);
      }
    } finally {
      if (renderer) await act(async () => renderer.unmount());
    }
  });
});

test('classic quiz reset and prior reset both preserve the old cards, including imported questions', async () => {
  const quiz = { ...first.quiz, kind:'singleChoice', choices:['Three','Four'], correct:'1',
    correctExplanation:'Because two and two make four.' };
  const n = {...first, quiz, description:'Private example description', image:'/example.webp'};
  const classic = defaultCardFacesForTree(true);
  for (const preset of [classic, {...classic, quizLayout:undefined,showFrontTitle:false,showBackTitle:false}])
    await fixture(true, async () => {
      for (const [view, correct] of [['grid','1'], ['slides',''], ['slides','1']]) {
        let ui;
        await act(async () => {ui=create(card(view,{node:{...n,quiz:{...quiz,correct}}}));});
        const cardFront = visible(ui);
        assert.equal(flattenText(cardFront.findByType('h3')), n.name);
        assert.equal(cardFront.findByType('img').props.src, '/example.webp');
        const front = cardFront.findByProps({className:'quiz-face'});
        assert.equal(flattenText(front.findByType('legend')), quiz.prompt);
        assert.equal(front.findAllByType('input').length, 2);
        if (!correct) assert(front.findAllByType('input').every((input) => input.props.disabled));
        await act(async () => ui.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
        const cardBack = visible(ui);
        const back = cardBack.findByProps({className:'quiz-face'});
        assert.equal(flattenText(cardBack.findByType('h3')), n.name);
        assert.equal(flattenText(back.findByType('legend')), quiz.prompt);
        const rows = back.findAllByProps({className:'quiz-option'});
        assert.deepEqual(rows.map(row=>row.props['data-answer-outcome']), [undefined, correct ? 'correct' : undefined]);
        assert(rows.every((row)=>row.findByType('input').props.disabled));
        assert.match(flattenText(back),/Because two and two make four/);
        assert.doesNotMatch(flattenText(cardBack),/Private example description/);
        assert.equal(cardBack.findAllByType('img').length,0);
        await act(async () => ui.unmount());
      }
    },preset);
});

test('full details expose grouped, empty, hidden and legacy properties independently of face settings', async () => {
  const n = {...first,quiz:{...first.quiz,kind:'singleChoice',choices:['Three · literal dot','Four'],correct:'1'},description:'Full description',image:'/examples/day-trip-v1/train.webp',props:[
    {id:'multiline-field',name:'Long text',value:'A long-text value',children:[]},
    {id:'multiline-empty',name:'Empty long text',value:'   ',children:[]},
    {id:'real-group',name:'Category Heading',value:'',children:[{id:'grouped-value',name:'Grouped value',value:'Visible value',children:[]}]},
    {id:'hidden-field',name:'Hidden field',value:'Independent value',children:[
      {id:'known-child',name:'Known child',value:'Child value',children:[]},
      {id:'legacy',name:'Legacy child',value:'Legacy value',children:[]},
    ]},
  ]};
  const alias={...n,id:'alias',name:'Alias',shortcutTo:n.id,image:'',props:[]};
  const fullTree={...tree,nodes:[category,n,second,alias],propertyDefinitions:[
    {id:'hidden-field',name:'Hidden field',type:'tree',children:[
      {id:'known-child',name:'Known child',type:'text',children:[]},
    ]},
    {id:'empty-field',name:'Empty field',type:'text',children:[]},
    {id:'multiline-field',name:'Long text',type:'multiline',children:[]},
    {id:'multiline-empty',name:'Empty long text',type:'multiline',children:[]},
    {id:'real-group',name:'Category Heading',type:'heading',children:[{id:'grouped-value',name:'Grouped value',type:'text',children:[]}]},
  ]};
  await fixture(false, async () => {
    let ui;
    const context={tree:fullTree,cardColumnKeys:['quizPrompt','quizOptions','quizPoints','directChildCount'],
      builtInCardFields:[{key:'directChildCount',name:'Children'}],label:(key)=>key,
      cell:(_node,key)=>key==='quizPrompt'?n.quiz.prompt:key==='quizOptions'?'Three · literal dot · Four':key==='quizPoints'?'2.5':key==='directChildCount'?'0':''};
    await act(async () => {ui=create(card('tree',{inspector:true,staticDetails:true,node:n,context}));});
    const group=(key)=>ui.root.findByProps({'data-full-property-group':key});
    const disclosures = ['general','metadata','treeType','custom'].map(group);
    for (const disclosure of disclosures) {
      assert.equal(disclosure.type, 'details');
      assert.equal(disclosure.props.open, true);
      assert.equal(disclosure.props.name, undefined, 'native disclosures must not close their siblings');
      assert.equal(disclosure.children[0].type, 'summary');
      assert.equal(disclosure.children[0].props.className, 'outline-row property-outline-row');
      assert.equal(disclosure.props['data-property-outline-kind'], 'category');
      assert.equal(disclosure.props['data-property-outline-depth'], 0);
    }
    const row=(groupKey,key)=>group(groupKey).findByProps({'data-full-property-key':key});
    assert.match(flattenText(row('general','description')),/Full description/);
    assert.equal(row('general','description').props['data-property-outline-multiline'],true);
    assert.equal(row('custom','p:multiline-field').props['data-property-outline-multiline'],true);
    assert.equal(row('custom','p:empty-field').props['data-property-outline-multiline'],undefined);
    assert.equal(row('treeType','quizPrompt').props['data-property-outline-multiline'],true);
    assert.equal(row('treeType','quizOptions').props['data-property-outline-multiline'],true);
    assert.deepEqual(row('treeType','quizOptions').findAllByType('li').map(flattenText),['Three · literal dot','Four']);
    assert.equal(row('custom','p:multiline-empty').props['data-property-outline-multiline'],undefined);
    assert.match(flattenText(row('custom','p:multiline-empty')),/—/);
    assert.equal(row('treeType','quizPoints').props['data-property-outline-multiline'],undefined);
    assert.equal(row('general','image').findByType('img').props.src,n.image);
    assert.match(flattenText(row('metadata','shortcutBacklinks')),/Shortcuts to this node/);
    assert.match(flattenText(row('metadata','directChildCount')),/0/);
    assert.match(flattenText(row('treeType','quizPrompt')),/What is two/);
    const categoryHeading=group('ancestor:real-group');
    assert.equal(categoryHeading.props['data-property-outline-kind'],'heading');
    assert.equal(categoryHeading.findAllByProps({className:'property-outline-value'}).length,1,'category only shows a descendant value');
    assert.match(flattenText(categoryHeading),/Visible value/);
    const parent=row('custom','p:hidden-field');
    const child=row('custom','p:known-child');
    const legacy=row('custom','p:legacy');
    assert.equal(parent.type, 'details', 'tree-valued property is independently collapsible');
    assert.equal(parent.props.open,true);
    assert.equal(parent.props.name,undefined);
    assert.equal(parent.props['data-property-outline-kind'],'item');
    assert.equal(parent.props['data-property-outline-depth'],1);
    assert.equal(child.props['data-property-outline-depth'],2);
    assert.equal(legacy.props['data-property-outline-depth'],2);
    assert.equal(child.parent,parent);
    assert.equal(legacy.parent,parent);
    assert.equal(parent.children[0].props.style['--ui-node-indent'],'26px');
    assert.equal(child.props.style['--ui-node-indent'],'48px');
    assert.match(flattenText(parent.children[0]),/Independent value/);
    assert.match(flattenText(child),/Known childChild value/);
    assert.doesNotMatch(flattenText(child),/Hidden field \//,'nested labels are not flattened paths');
    assert.match(flattenText(row('custom','p:empty-field')),/—/);
    assert.match(flattenText(legacy),/Legacy value/);
    assert.equal(ui.root.findAllByProps({'data-full-property-key':'createdBy'}).length,0);
    // Even when the original-link column was not explicitly available, the
    // shortcut target remains an item in the detail tree instead of a loose button.
    let opened = false;
    await act(async () => ui.update(card('tree',{inspector:true,staticDetails:true,node:alias,
      context:{...context,shortcutTarget:()=>n,openNodeShortcut:()=>{opened=true;return true;}}})));
    const original=row('metadata','shortcutOriginal');
    const link=original.findByType('button');
    await act(async()=>link.props.onClick({stopPropagation(){}}));
    assert.equal(opened,true);
    // The full-detail row layout is independent of translated labels and text.
    for (const [locale, options] of [['ar',['ثلاثة','أربعة']],['de',['Drei','Vier']],['en',['Three','Four']]]) {
      await act(async () => ui.update(card('tree',{inspector:true,staticDetails:true,node:{...n,quiz:{...n.quiz,choices:options}},
        context:{...context,$tr:(text)=>translateText(text,locale),
          cell:(node,key)=>key==='quizOptions'?options.join(' · '):context.cell(node,key)}})));
      const choices=row('treeType','quizOptions');
      assert.equal(choices.props['data-property-outline-multiline'],true);
      assert.deepEqual(choices.findAllByType('li').map(flattenText),options);
      assert.equal(row('treeType','quizPoints').props['data-property-outline-multiline'],undefined);
    }
    await act(async () => ui.update(card('tree',{inspector:true,staticDetails:true,node:{...n,description:'',quiz:{...n.quiz,choices:['','  '],prompt:''}},
      context:{...context,cell:(node,key)=>key==='quizOptions'||key==='quizPrompt'?'':context.cell(node,key)}})));
    for (const [groupKey,key] of [['general','description'],['treeType','quizOptions'],['treeType','quizPrompt']]) {
      const empty=row(groupKey,key);
      assert.equal(empty.props['data-property-outline-multiline'],undefined);
      assert.match(flattenText(empty),/—/);
    }
    const {makePropertyTree,makeTypePropertySource,propertyMeta}=await import('../src/domain/properties/property-tree.ts');
    const {messages,catalog}=await import('../src/shared/i18n/translations.ts');
    const source=makeTypePropertySource({id:'hybrid-type',name:'Hybrid',semantics:'content',owner:'u',propertyDefinitions:[{id:'choice',name:'Choice',type:'selectText',options:['Open','Closed'],children:[]}]},'Hybrid');
    const propertyTree=makePropertyTree(source,'content',false,s=>s);
    for(const locale of ['ar','de','en']){
      await act(async()=>ui.update(card('tree',{inspector:true,staticDetails:true,node:propertyTree.nodes[0],
        context:{...context,tree:propertyTree,activeType:baseTypes.find(t=>t.id==='properties'),$tr:text=>translateText(text,locale)}})));
      const optionRow=ui.root.findByProps({'data-full-property-key':'p:'+propertyMeta.options});
      assert.equal(flattenText(optionRow.findByProps({className:'node-name'})),catalog.propertyAllowedValuesShort[locale]);
      assert.match(flattenText(optionRow),/Open/);
      assert(!flattenText(optionRow).includes(catalog.allowedValuesOnePerLine[locale]));
      const readOnlyRow=ui.root.findByProps({'data-full-property-key':'p:'+propertyMeta.readonly});
      assert.equal(flattenText(readOnlyRow.findByProps({className:'node-name'})),catalog.systemReadOnly[locale]);
      assert(!flattenText(readOnlyRow).includes(catalog.readOnlyValueUpdatesAutomatically[locale]));
    }
    await act(async () => ui.unmount());
  },{front:[],back:[],showFrontTitle:false,showBackTitle:false});
});


test('studio faces mount only media or an empty surface and restore regular card controls on flip', async () => {
  const {defaultStudioFace}=await import('../src/domain/trees/card-faces.ts');
  const layout={...defaultCardFacesForTree(true),studio:{front:{...defaultStudioFace,enabled:true}}};
  const img='/examples/day-trip-v1/train.webp';
  await fixture(true,async()=>{
    for (const view of ['grid','slides']) {
      let renderer;
      try {
        await act(async()=>{renderer=create(card(view,{node:{...first,image:img}}));});
        const face=()=>visible(renderer);
        assert.equal(renderer.root.findByType('article').props['data-card-studio-active'],true);
        assert.equal(face().findAllByProps({className:'card-preview-header'}).length,0);
        assert.equal(face().findAllByProps({className:'card-footer node-buttons card-action-footer'}).length,0);
        assert.equal(face().findAllByType('h3').length,0);
        assert.equal(face().findAllByType('button').length,0);
        assert.equal(face().findAllByType('input').length,0);
        const surface=face().findByProps({className:'studio-card-surface'});
        assert.equal(surface.findByType('img').props.src,img);
        assert.equal(surface.findAllByType('img').length,1);
        let event={key:'Enter',repeat:false,target:1,currentTarget:1,stopPropagation(){},preventDefault(){}};
        await act(async()=>surface.props.onKeyDown(event));
        assert.equal(renderer.root.findByType('article').props['data-card-face'],'back');
        assert.equal(face().findAllByProps({className:'card-preview-header'}).length,1);
        assert.equal(face().findAllByProps({className:'card-footer node-buttons card-action-footer'}).length,1);
        await act(async()=>renderer.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
        await act(async()=>renderer.update(card(view,{node:{...first,image:''}})));
        assert.equal(face().findByProps({className:'studio-card-surface'}).children.length,0);
        assert.equal(face().findAllByProps({className:'card-preview-header'}).length,0);
      } finally { if(renderer)await act(async()=>renderer.unmount()); }
    }
  },layout);
});

test('desktop studio enters the branch and exposes view download and favorite below media', async () => {
  const {defaultStudioFace}=await import('../src/domain/trees/card-faces.ts');
  const layout={...defaultCardFacesForTree(true),studio:{front:{...defaultStudioFace,enabled:true}}};
  const priorWindow=globalThis.window;
  globalThis.window={ matchMedia:query=>({matches:query==="(min-width: 761px)",addEventListener(){},removeEventListener(){}}),
    addEventListener(){},removeEventListener(){} };
  const entered=[], favorites=[];
  const event={key:'Enter',ctrlKey:true,repeat:false,target:1,currentTarget:1,stopPropagation(){},preventDefault(){}};
  try{
    await fixture(true,async()=>{
      for(const view of ['grid','slides']){
        let renderer;
        try{
          await act(()=>{renderer=create(card(view,{node:{...category,image:'/examples/day-trip-v1/train.webp'},context:{
            depth:(node)=>entered.push(node.id), favoritesReady:true,
            favoriteIds:new Set([category.id]),toggleFavoriteForNode:id=>favorites.push(id)
          }}));});
          const face=visible(renderer);
          const surface=face.findByProps({className:'studio-card-surface'});
          const footer=face.findByProps({className:'studio-media-actions'});
          assert.equal(surface.parent.parent,footer.parent.parent);
          const controls=footer.findAllByType('button');
          assert.deepEqual(controls.map(c=>c.props['data-studio-operation']),['view','download','favorite']);
          assert.equal(controls[2].props['aria-pressed'],true);
          await act(()=>controls[2].props.onClick());
          await act(()=>surface.props.onKeyDown(event));
          assert.equal(renderer.root.findAllByType('dialog').length,0);
        }finally{if(renderer)await act(()=>renderer.unmount());}
      }
    },layout);
    assert.deepEqual(entered,['group','group']);assert.deepEqual(favorites,['group','group']);
  }finally{if(priorWindow===undefined)delete globalThis.window;else globalThis.window=priorWindow;}
});
