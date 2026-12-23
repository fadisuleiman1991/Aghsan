import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {renderToString} from 'react-dom/server';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID = "2026-12-19T07:00:00.000Z";
mockMenuDocument();
import test from 'node:test';
import { create, act } from 'react-test-renderer';
const { WorkspaceContext } = await import('../src/workspace/context.tsx');
const { default: ViewFormatControl, ViewFormatDialog } =
  await import('../src/features/tree-editor/components/toolbar/ViewFormatControl.tsx');
const { messages } = await import('../src/shared/i18n/translations.ts');
const { emptyTaskStages } = await import('../src/domain/trees/task-stages.ts');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) };
const h = React.createElement;
const noOp = () => {};
const view = (value, child = h(ViewFormatControl)) => h(WorkspaceContext.Provider, {
  value: { $tr: (label) => label, keys: [], label: (key) => key,
    tableColumns: { pinned: [], pinnedKeys: [], free: [], hidden: [], required: [], widths: {} },
    tree: { id: 'format-probe' }, setGridColumns: noOp, ...value },
}, child);

test('the four view triggers open native settings dialogs and backdrop closes each', async () => {
  for (const [mode, title] of [
    ['tree', messages.formatOutlineView], ['table', messages.tableSettingsMenu],
    ['grid', messages.formatGridView], ['slides', messages.formatSlideView],
  ]) {
    let ui;
    await act(() => { ui = create(view({ view: mode })); });
    const trigger = ui.root.findByProps({ 'data-desktop-menu-view-format': '' });
    assert.equal(trigger.props['aria-haspopup'], 'dialog');
    await act(() => trigger.props.onClick());
    const modal = ui.root.findByType('dialog');
    assert.equal(modal.props['data-view-format'], mode);
    assert.deepEqual(modal.findByType('h2').children, [title]);
    const backdrop = { getBoundingClientRect: () => ({ x: 30, y: 30, right: 280, bottom: 300 }) };
    await act(() => modal.props.onClick({ currentTarget: backdrop, target: backdrop, clientX: 5, clientY: 5 }));
    assert.equal(ui.root.findAllByType('dialog').length, 0);
    await act(() => ui.unmount());
  }
});

test('grid settings contain both card faces, click-flip and card count, even when opened from slides', async () => {
  let ui;
  let flip;
  await act(() => {
    ui = create(view({ view: 'slides', gridColumns: 3, gridFlipOnClick: false,
      setGridFlipOnClick: (value) => { flip = value; } },
    h(ViewFormatDialog, { open: true, mode: 'grid', onClose: noOp })));
  });
  const modal = ui.root.findByType('dialog');
  assert.ok(modal.findByProps({ 'data-card-faces-view': 'grid' }));
  assert.ok(modal.findAllByType('legend').some((legend) => legend.children.includes(messages.frontFace)));
  assert.ok(modal.findAllByType('legend').some((legend) => legend.children.includes(messages.backFace)));
  const label = modal.findAllByType('label').find((entry) => entry.children.includes(messages.gridFlipCardOnClick));
  const box = label.findByType('input');
  assert.equal(box.props.checked, false);
  await act(() => box.props.onChange({ target: { checked: true } }));
  assert.equal(flip, true);
  assert.ok(modal.findAllByType('button').some((button) => button.props['aria-label'] === messages.cardsPerRow));
  await act(() => ui.unmount());
});

test('slide settings include a slide-scoped card face editor alongside slide controls', async () => {
  let ui;
  await act(() => { ui = create(view({ view: 'slides', setSlideFormat: noOp })); });
  await act(() => ui.root.findByProps({ 'data-desktop-menu-view-format': '' }).props.onClick());
  const modal = ui.root.findByType('dialog');
  assert.equal(modal.props['data-view-format'], 'slides');
  assert.ok(modal.findByProps({ 'data-card-faces-view': 'slides' }));
  assert.ok(modal.findAllByType('label').some((label) => label.children.includes(messages.showSlideCounter)));
  assert.ok(modal.findAllByType('legend').some((legend) => legend.children.includes(messages.frontFace)));
  assert.ok(modal.findAllByType('legend').some((legend) => legend.children.includes(messages.backFace)));
  await act(() => ui.unmount());
});

test("card dialogs link live settings, classify fields, and copy ordered sides independently", async () => {
  const { default: CardFacesEditor } = await import('../src/features/tree-editor/components/cards/CardFacesEditor.tsx');
  const { TransientSettings, useSettings } = await import('../src/features/preferences/settings-store.tsx');
  const { useViewFormatting } = await import('../src/features/tree-editor/hooks/useViewFormatting.ts');
  let workspace, settings, ui;
  function Probe({mode}) {
    settings = useSettings();
    workspace = { ...useViewFormatting('linked'), tree: {id:'linked'},
      cardColumnKeys: ['name', 'quizPoints', 'p:test'], label: (key) => key, $tr: (label) => label };
    return h(WorkspaceContext.Provider, {value:workspace}, h(CardFacesEditor,{mode}));
  }
  const draw = (mode) => h(TransientSettings,{owner:'probe'},h(Probe,{mode}));
  const key = 'tree:linked:cardFaces';
  await act(() => { ui = create(draw('slides')); });
  await act(() => workspace.setGridFlipOnClick(true));
  const link = () => ui.root.findByProps({'data-link-card-views':''});
  const side = (name) => ui.root.findByProps({'data-focus-group': 'card-' + name});
  const noLinkParagraph = () => assert.equal(
    ui.root.findAllByType('p').filter((entry) => entry.props.className?.includes('card-view-link-note')).length, 0,
  );
  const opt = (side, label) => side.findAllByType('label').find(
    (entry) => entry.findAllByType('bdi').some((item) => item.children.includes(label)),
  ).findByType('input');
  assert.equal(side('front').findAllByProps({'data-card-field-group':'treeType'}).length >= 1,true);
  await act(() => link().props.onChange({target:{checked:true}}));
  assert.equal(settings.values[key].linkedTo,'grid');
  noLinkParagraph();
  assert.equal(workspace.slideFlipOnClick,true);
  await act(() => ui.update(draw('grid')));
  await act(() => opt(side('front'),'p:test').props.onChange({target:{checked:true}}));
  const order = side('front').findAllByType('button').find((entry) => entry.children.includes(messages.tableColumnsDisplayOrder));
  await act(() => order.props.onClick());
  const orderButtons = side('front').findAllByType('button').filter((entry) => entry.props['aria-label']);
  const enabledMove = orderButtons.find((entry) => !entry.props.disabled && entry.props.onClick);
  await act(() => enabledMove.props.onClick());
  assert.deepEqual(settings.values[key].front.map((field) => field.key),['p:test','image']);
  assert.equal(link().props.checked,false);
  assert.equal(link().props.disabled,true);
  noLinkParagraph();
  const copy = side('back').findByProps({className:'button card-side-copy'});
  await act(() => copy.props.onClick());
  assert.deepEqual(settings.values[key].back, settings.values[key].front);
  assert.deepEqual(settings.values[key].slides.front.map(({key})=>key),['image']);
  await act(() => opt(side('back'),'p:test').props.onChange({target:{checked:false}}));
  assert.equal(settings.values[key].back.find((field)=>field.key==='p:test').hidden,true);
  await act(() => ui.update(draw('slides')));
  assert.equal(link().props.checked,true);
  assert.equal(side('front').props.disabled,true);
  assert.equal(side('back').props.disabled,true);
  assert.equal(ui.root.findAllByProps({'data-card-copy-view':''}).length,0);
  assert.equal(workspace.slideCardSettingsReadOnly,true);
  await act(() => workspace.setSlideFlipOnClick(false));
  assert.equal(workspace.gridFlipOnClick,true);
  await act(() => opt(side('back'),'p:test').props.onChange({target:{checked:true}}));
  assert.equal(settings.values[key].back.find((field)=>field.key==='p:test').hidden,true);
  await act(() => link().props.onChange({target:{checked:false}}));
  assert.equal(settings.values[key].linkedTo,undefined);
  assert.equal(side('front').props.disabled,false);
  assert.equal(workspace.slideFlipOnClick,false);
  assert.equal(workspace.gridFlipOnClick,true);
  // Reverse the direction: the grid now reads Slides, not vice versa.
  await act(() => ui.update(draw('grid')));
  await act(() => link().props.onChange({target:{checked:true}}));
  assert.equal(settings.values[key].linkedTo,'slides');
  noLinkParagraph();
  assert.equal(workspace.gridCardSettingsReadOnly,true);
  assert.equal(workspace.gridFlipOnClick,false);
  await act(() => ui.update(draw('slides')));
  assert.equal(side('front').props.disabled,false);
  await act(() => workspace.setSlideFlipOnClick(true));
  assert.equal(workspace.gridFlipOnClick,true);
  await act(() => ui.unmount());
});

test('task stage changes remain staged, cancel discards, and form applies them', async () => {
  const calls = [];
  let ui;
  const draw = view({ view: 'grid', taskBoard: true, taskBoardLayout: 'columns',
    canEdit: true, tree: { id: 'tasks', taskStages: emptyTaskStages },
    commitTaskStages: (draft) => { calls.push(draft); return true; } });
  await act(() => { ui = create(draw); });
  const open = () => act(() => ui.root.findByProps({ 'data-desktop-menu-view-format': '' }).props.onClick());
  const findStage = () => ui.root.findAllByType('input').find((item) => item.props.type === 'text');
  await open();
  assert.equal(ui.root.findByType('dialog').props['data-view-format'], 'task-board');
  assert.ok(ui.root.findByProps({ 'data-card-faces-view': 'grid' }));
  const actual = findStage().props.value;
  await act(() => findStage().props.onChange({ target: { value: 'Draft stage' } }));
  assert.equal(findStage().props.value, 'Draft stage');
  await act(() => ui.root.findByProps({ className: 'icon-button dialog-close' }).props.onClick());
  assert.equal(calls.length, 0);
  await open();
  assert.equal(findStage().props.value, actual);
  await act(() => findStage().props.onChange({ target: { value: 'Saved stage' } }));
  await act(() => ui.root.findByType('form').props.onSubmit({ preventDefault: noOp }));
  assert.match(JSON.stringify(calls[0]), /Saved stage/);
  assert.equal(ui.root.findAllByType('dialog').length, 0);
  await act(() => ui.unmount());
});

test('named snapshot restores active view and settings for all four formats without overwriting legacy records', async () => {
  const { default: SavedViews } = await import('../src/features/tree-editor/components/toolbar/SavedViews.tsx');
  const { TransientSettings, useSettings } = await import('../src/features/preferences/settings-store.tsx');
  const { useViewFormatting } = await import('../src/features/tree-editor/hooks/useViewFormatting.ts');
  const key = 'tree:save-layout';
  const face = (key) => ({ key, showName: false, expression: '' });
  const layouts = {
    front: [face('image')], back: [face('description')], showFrontTitle: true, showBackTitle: true,
    slides: { front: [face('name')], back: [face('color')], showFrontTitle: true, showBackTitle: false },
  };
  const columns = { pinned: ['name'], hidden: ['image'], pinnedOrder: ['name'],
    freeOrder: ['color', 'image'], widths: { color: 180 } };
  const old = { id: 'legacy', name: 'Old view', view: 'tree', search: '',
    searchOptions: {}, filters: {}, sort: null, taskBoardLayout: 'rows' };
  let settings, workspace, ui, closes = 0;
  function Probe() {
    settings = useSettings();
    const [active, setView] = React.useState('table');
    const [columnsPerRow, setGridColumns] = React.useState(3);
    const [search, setSearch] = React.useState('example');
    const [searchOptions, setSearchOptions] = React.useState({ caseSensitive: true });
    const [filters, setFilters] = React.useState({ name: { value: 'sample' } });
    const [sort, setSort] = React.useState({ key: 'name', direction: 'asc' });
    workspace = {
      ...useViewFormatting('save-layout'), tree: { id: 'save-layout' }, $tr: (label) => label,
      view: active, setView, gridColumns: columnsPerRow, setGridColumns, search, setSearch,
      searchOptions, setSearchOptions, filters, setFilters, sort, setSort,
    };
    return h(WorkspaceContext.Provider, { value: workspace }, h(SavedViews, { onClose: () => { closes++; } }));
  }
  await act(() => { ui = create(h(TransientSettings, { owner: 'probe' }, h(Probe))); });
  const outline = { density: 'compact', spacing: 'wide', guides: true };
  const slide = { counter: false, image: 'cover', transition: false };
  await act(() => {
    settings.set(key + ':columns', columns);
    settings.set(key + ':cardFaces', layouts);
    settings.set(key + ':views', [old]);
    workspace.setOutlineFormat(outline);
    workspace.setSlideFormat(slide);
    workspace.setTaskBoardLayout('columns');
    workspace.setGridFlipOnClick(true);
  });
  const dialog = ui.root.findByType('dialog');
  await act(() => dialog.findByType('input').props.onChange({ target: { value: 'My table' } }));
  await act(() => dialog.findByType('form').props.onSubmit({ preventDefault() {} }));
  const saved = settings.values[key + ':views'][1];
  assert.equal(saved.view, 'table');
  assert.deepEqual(saved.columns, columns);
  assert.deepEqual(saved.formats, {
    outline, slides: slide, gridColumns: 3, taskBoardLayout: 'columns', cardFaces: layouts,
    gridFlipOnClick: true, slideFlipOnClick: false,
  });
  await act(() => {
    workspace.setView('slides');
    workspace.setGridColumns(6);
    workspace.setSearch('changed');
    workspace.setOutlineFormat({ ...outline, guides: false });
    workspace.setSlideFormat({ ...slide, counter: true });
    workspace.setGridFlipOnClick(false);
    workspace.setSlideFlipOnClick(true);
    settings.set(key + ':columns', null);
    settings.set(key + ':cardFaces', { front: [], back: [] });
  });
  const open = (name) => dialog.findAllByType('button').find((button) => button.children.includes(name));
  await act(() => open('My table').props.onClick());
  assert.equal(workspace.view, 'table');
  assert.equal(workspace.gridColumns, 3);
  assert.equal(workspace.search, 'example');
  assert.deepEqual(workspace.outlineFormat, outline);
  assert.deepEqual(workspace.slideFormat, slide);
  assert.deepEqual(settings.values[key + ':columns'], columns);
  assert.deepEqual(settings.values[key + ':cardFaces'], layouts);
  assert.equal(workspace.gridFlipOnClick, true);
  assert.equal(workspace.slideFlipOnClick, false);
  await act(() => open('Old view').props.onClick());
  assert.equal(workspace.view, 'tree');
  assert.equal(workspace.taskBoardLayout, 'rows');
  assert.deepEqual(workspace.outlineFormat, outline);
  assert.deepEqual(settings.values[key + ':cardFaces'], layouts);
  assert.equal(closes, 2);
  await act(() => ui.unmount());
});

test('advanced card settings have two editors and a single palette inserts at the active caret', async () => {
  const { default: CardFacesEditor } = await import('../src/features/tree-editor/components/cards/CardFacesEditor.tsx');
  const { TransientSettings, useSettings } = await import('../src/features/preferences/settings-store.tsx');
  let ui, settings;
  function Probe() {
    settings = useSettings();
    return h(WorkspaceContext.Provider, { value: {
      tree:{id:'templates'},$tr:(value)=>value, cardColumnKeys:['p:test','quizPoints','directChildCount'], label:(key)=>key,
    } }, h(ViewFormatDialog,{open:true,mode:'grid',onClose:noOp}));
  }
  await act(() => {ui=create(h(TransientSettings,{owner:'test'},h(Probe)));});
  assert.equal(ui.root.findAllByProps({className:'dialog-advanced-toggle'}).length,3);
  for (const section of ['front','back','expression']) {
    assert.equal(ui.root.findByProps({'data-card-section-panel':section}).props.hidden,true);
  }
  const toggle = ui.root.findAllByType('button').find((button) => button.props['data-card-section'] === 'expression');
  await act(() => toggle.props.onClick({currentTarget: null}));
  assert.equal(toggle.props['aria-expanded'],true);
  assert.equal(ui.root.findByProps({'data-card-section-panel':'front'}).props.hidden,true);
  const area = (side) => ui.root.findByProps({'data-field-key':'card-template-' + side});
  const ref = () => ui.root.findByProps({'data-card-template-property':'p:test'});
  const write = (side,value) => area(side).props.onChange({target:{value,selectionStart:value.length,selectionEnd:value.length}});
  assert.equal(ui.root.findAllByType('textarea').length,2);
  assert.equal(ui.root.findAllByProps({'data-card-template-property':'p:test'}).length,1);
  await act(() => ref().props.onClick());
  assert.equal(area('front').props.value,'{{p:test}}');
  assert.equal(area('back').props.value,'');
  await act(() => area('back').props.onFocus());
  await act(() => write('back','left RIGHT end'));
  await act(() => area('back').props.onSelect({currentTarget:{selectionStart:5,selectionEnd:10}}));
  await act(() => ref().props.onClick());
  assert.equal(area('back').props.value,'left {{p:test}} end');
  assert.equal(area('front').props.value,'{{p:test}}');
  const key='tree:templates:cardFaces';
  assert.equal(settings.values[key].templates.back,'left {{p:test}} end');
  assert.equal(settings.values[key].slides.templates,undefined);
  for (const [group,property] of [["general","name"],["metadata","directChildCount"],["treeType","quizPoints"],["custom","p:test"]]) {
    const container = ui.root.findByProps({'data-card-template-group':group});
    assert.ok(container.findByProps({'data-card-template-property':property}));
  }
  const backToggle = ui.root.findByProps({'data-card-template-back-toggle':''});
  assert.equal(backToggle.props['aria-expanded'],true);
  await act(() => backToggle.props.onClick());
  assert.equal(ui.root.findByProps({'data-card-template-back-panel':''}).props.hidden,true);
  await act(() => ref().props.onClick());
  assert.equal(area('front').props.value,'{{p:test}}{{p:test}}');
  assert.equal(settings.values[key].templates.back,'left {{p:test}} end','folding does not edit the back');
  await act(() => backToggle.props.onClick());
  assert.equal(ui.root.findByProps({'data-card-template-back-panel':''}).props.hidden,false);
  assert.equal(area('back').props.value,'left {{p:test}} end');

  await act(() => ui.unmount());
});

test('view tabs open exactly one settings dialog on hold, double-click or Alt+Enter', async () => {
  const { default: TreeViewTabs } = await import('../src/features/tree-editor/components/toolbar/TreeViewTabs.tsx');
  let ui, flips=0, switches=[];
  function Probe({taskBoard=false,guard=false}) {
    const [active,set] = React.useState("tree");
    return view({
      view:active, taskBoard: taskBoard && active === "grid", canEdit:true, busy:false, past:[], future:[],
      keys: active === "table" ? ["table-mode-field"] : [],
      label: (key) => key,
      setView(next) { switches.push(next); if(guard)return false; set(next); },
      toggleCardFace(){flips++;},
    },h(TreeViewTabs,{compact:true}));
  }
  const b = (id) => ui.root.findByProps({'data-layout-view':id});
  const settings = () => ui.root.findByType('dialog');
  const stop = () => {};
  const pointer = (kind,type='touch',time=0,delta=0) => ({
    pointerType:type, pointerId:3, isPrimary:true, button:0, clientX:delta, clientY:0,
    timeStamp:time, preventDefault:stop,
  });
  const backdrop = { getBoundingClientRect: () => ({x:20,y:20,right:100,bottom:100}) };
  const close = () => act(() => settings().props.onClick({currentTarget:backdrop,target:backdrop,clientX:1,clientY:1}));
  await act(() => {ui=create(h(Probe));});
  await act(() => b('grid').props.onPointerDown(pointer('down')));
  assert.equal(ui.root.findAllByType('dialog').length,0);
  await act(() => new Promise(resolve=>setTimeout(resolve,510)));
  assert.equal(settings().props['data-view-format'],'grid');
  assert.equal(ui.root.findByProps({className:'view-tabs'}).findAllByType('dialog').length,0,
    'accessing settings from a tab never nests the dialog in compact toolbar CSS');
  assert.ok(settings().findByProps({'data-card-faces-view':'grid'}));
  assert.equal(flips,0);
  assert.deepEqual(switches,['grid']);
  await act(() => {
    b('grid').props.onPointerUp(pointer('up','touch',550));
    b('grid').props.onClick({detail:1,preventDefault:stop});
  });
  assert.equal(flips,0);
  await close();
  await act(() => {
    b('grid').props.onPointerDown(pointer('down','mouse'));
    b('grid').props.onClick({detail:1,preventDefault:stop});
    b('grid').props.onClick({detail:2,preventDefault:stop});
    b('grid').props.onDoubleClick({preventDefault:stop});
  });
  assert.equal(settings().props['data-view-format'],'grid');
  assert.equal(flips,0);
  await close();
  await act(() => {
    b('slides').props.onPointerDown(pointer('down'));
    b('slides').props.onPointerMove(pointer('move','touch',200,20));
    b('slides').props.onPointerUp(pointer('up','touch',800,20));
    b('slides').props.onClick({detail:1,preventDefault:stop});
  });
  assert.equal(ui.root.findAllByType('dialog').length,0);
  assert.deepEqual(switches,['grid']);
  await act(() => b('slides').props.onKeyDown({key:'Enter',altKey:true,preventDefault:stop}));
  assert.equal(settings().props['data-view-format'],'slides');
  await close();
  await act(() => b('table').props.onPointerDown(pointer('down')));
  await act(() => new Promise(resolve=>setTimeout(resolve,510)));
  assert.equal(settings().props['data-view-format'],'table');
  assert.ok(settings().findByProps({'data-column-category-key':'table-mode-field'}),
    'settings use table data derived after the view switch, not the previous slide context');
  await close();
  await act(() => {ui.update(h(Probe,{taskBoard:true}));});
  await act(() => b('grid').props.onDoubleClick({preventDefault:stop}));
  assert.equal(settings().props['data-view-format'],'task-board');
  await close();
  await act(() => ui.update(h(Probe,{guard:true})));
  await act(() => {
    b('slides').props.onPointerDown(pointer('down','mouse'));
    b('slides').props.onDoubleClick({preventDefault:stop});
  });
  assert.equal(switches.at(-1),'slides','settings respect a blocked view change');
  assert.equal(ui.root.findAllByType('dialog').length,0);
  await act(() => ui.unmount());
});

test('reset restores only current card defaults, or the source defaults when linked', async () => {
  const { default: CardFacesEditor } = await import('../src/features/tree-editor/components/cards/CardFacesEditor.tsx');
  const { TransientSettings, useSettings } = await import('../src/features/preferences/settings-store.tsx');
  const { useViewFormatting } = await import('../src/features/tree-editor/hooks/useViewFormatting.ts');
  const { defaultCardFacesForTree, cardFacesForView } = await import('../src/domain/trees/card-faces.ts');
  const defaultCardFaces = defaultCardFacesForTree(true);
  const quizNode = Object.freeze({id:'q',quiz:Object.freeze({prompt:'Question?',correct:'2'})});
  const tree = {id:'reset-cards', type:'quiz', nodes:[quizNode]};
  const prefix = 'tree:reset-cards';
  const customized = { front: [], back: [], showFrontTitle:false, showBackTitle:false,
    templates:{front:'Custom {{name}}'}, slides: {front:[],back:[],templates:{back:'Slide text'}} };
  let ui, store, workspace;
  function Probe({mode='grid'}) {
    store = useSettings();
    workspace = {...useViewFormatting(tree.id),tree,$tr:(s)=>s};
    return h(WorkspaceContext.Provider,{value:workspace},h(CardFacesEditor,{mode}));
  }
  const draw = (mode) => h(TransientSettings,{owner:'test'},h(Probe,{mode}));
  const faces = () => store.values[prefix+':cardFaces'];
  const reset = () => ui.root.findByProps({'data-reset-card-defaults':''});
  const link = () => ui.root.findByProps({'data-link-card-views':''});
  const savedAnswers = { q:'1' };
  const views = [{name:'Previous layout',formats:{cardFaces:customized}}];
  await act(() => {ui=create(draw('grid'));});
  await act(() => {
    store.set(prefix+':cardFaces',customized);
    store.set(prefix+':quizAnswers',savedAnswers);
    store.set(prefix+':views',views);
    workspace.setGridFlipOnClick(true);
    workspace.setSlideFlipOnClick(true);
  });
  await act(()=>reset().props.onClick());
  assert.deepEqual(cardFacesForView(faces(),'grid'),defaultCardFaces);
  assert.equal(cardFacesForView(faces(),'slides').templates.back,'Slide text');
  assert.equal(workspace.gridFlipOnClick,false);
  assert.equal(workspace.slideFlipOnClick,true);
  assert.deepEqual(store.values[prefix+':quizAnswers'],savedAnswers);
  assert.deepEqual(store.values[prefix+':views'],views);
  assert.equal(tree.nodes[0].quiz.correct,'2');
  await act(()=>link().props.onChange({target:{checked:true}}));
  assert.equal(ui.root.findByProps({'data-card-faces-view':'grid'}).props['data-card-settings-read-only'],true);
  const actions = ui.root.findByProps({'data-card-settings-actions':''});
  const flip = actions.findByProps({'data-card-flip-setting':''});
  assert.equal(actions.findByProps({'data-reset-card-defaults':''}), reset());
  assert.equal(reset().props.disabled,true);
  assert.equal(flip.props.disabled,true);
  assert.equal(flip.props.checked,false, "disabled checkbox shows this view's last choice");
  assert.equal(workspace.gridFlipOnClick,true, "card behavior still follows the other view");
  assert.equal(workspace.ownGridFlipOnClick,false);
  await act(()=>link().props.onChange({target:{checked:false}}));
  assert.equal(flip.props.checked,false);
  assert.equal(flip.props.disabled,false);
  await act(()=>flip.props.onChange({target:{checked:true}}));
  await act(()=>workspace.setSlideFlipOnClick(false));
  await act(()=>link().props.onChange({target:{checked:true}}));
  assert.equal(flip.props.checked,true, "a saved enabled choice remains checked even when the source turns flip off");
  assert.equal(flip.props.disabled,true);
  assert.equal(workspace.gridFlipOnClick,false);
  await act(()=>workspace.setSlideFlipOnClick(true));
  await act(()=>reset().props.onClick());
  assert.equal(workspace.slideFlipOnClick,true);
  assert.equal(cardFacesForView(faces(),'slides').templates.back,'Slide text');
  await act(()=>ui.update(draw('slides')));
  await act(()=>reset().props.onClick());
  assert.equal(faces().linkedTo,'slides');
  assert.deepEqual(cardFacesForView(faces(),'grid'),defaultCardFaces);
  assert.deepEqual(cardFacesForView(faces(),'slides'),defaultCardFaces);
  await act(()=>ui.unmount());
});

test('property field projections preserve nested value parents and exact transfer keys', async () => {
  const { groupedPropertyFields, selectablePropertyFields, fieldsWithParentKeys } = await import('../src/features/tree-editor/property-field-tree.ts');
  const { importPropertyFieldTree } = await import('../src/features/import/import-field-tree.ts');
  const prop = (id,name,children=[]) => ({id,name,type:children.length?'tree':'text',options:[],children});
  const definitions = [prop('address','Address',[prop('city','City'),prop('postal','Postal code')]), prop('literal','One / Two')];
  const fields = [{key:'name',label:'Name'},{key:'p:address',label:'Address'}, {key:'p:city',label:'Address / City'}, {key:'p:literal',label:'One / Two'}];
  const custom = groupedPropertyFields(fields, definitions, text=>text).find(group=>group.id==='custom');
  assert.deepEqual(custom.fields.map(row=>[row.name,row.field?.key,row.children.map(child=>child.field?.key)]), [
    ['Address','p:address',['p:city']], ['One / Two','p:literal',[]],
  ]);
  assert.deepEqual(selectablePropertyFields(custom.fields).map(field=>field.key),['p:address','p:city','p:literal']);
  const onlyChild=groupedPropertyFields([fields[2]],definitions,text=>text).find(group=>group.id==='custom').fields[0];
  assert.equal(onlyChild.name,'Address');assert.equal(onlyChild.field,undefined);
  assert.equal(onlyChild.children[0].field.key,'p:city');
  const archive = fieldsWithParentKeys(fields.slice(1),{'p:address':null,'p:city':'p:address','p:literal':null});
  assert.equal(archive[0].children[0].name,'City');
  assert.equal(archive[1].name,'One / Two');
  assert.equal(fieldsWithParentKeys(fields.slice(1,3),{'p:address':'p:city','p:city':'p:address'}).length,2);
  const archiveCategory=fieldsWithParentKeys([{key:'p:number',label:'Group / Number'}],{'p:number':'p:group','p:group':null},{'p:group':'Group'});
  assert.equal(archiveCategory[0].name,'Group');assert.equal(archiveCategory[0].field,undefined);
  assert.equal(archiveCategory[0].children[0].field.key,'p:number');
  assert.deepEqual(selectablePropertyFields(archiveCategory).map(f=>f.key),['p:number']);

  const source = importPropertyFieldTree(['Name','Address / City','p:postal','One / Two','A / B'],definitions,['Name'],'en');
  assert.equal(source[0].name,'Address');assert.equal(source[0].field,undefined);
  assert.deepEqual(source[0].children.map(node=>node.field.key),['Address / City','p:postal']);
  assert.equal(source.find(row=>row.field?.key==='A / B').children.length,0,'arbitrary slash headings remain literal');
  const duplicate = [...definitions, prop('duplicate','Address / City')];
  assert.ok(importPropertyFieldTree(['Address / City'],duplicate,[]).some(row=>row.field?.key==='Address / City' && row.children.length===0), 'ambiguous source labels stay flat');
});

test('table and card property branches fold independently without changing field controls', async()=>{
  const { default: TableSettingsPanel }=await import('../src/features/tree-editor/components/table/TableSettingsPanel.tsx');
  const { default: CardFacesEditor }=await import('../src/features/tree-editor/components/cards/CardFacesEditor.tsx');
  const { TransientSettings, useSettings }=await import('../src/features/preferences/settings-store.tsx');
  const { useTableColumns }=await import('../src/features/tree-editor/hooks/useTableColumns.ts');
  const { useViewFormatting }=await import('../src/features/tree-editor/hooks/useViewFormatting.ts');
  const definitions=[{id:'a',name:'Group',type:'tree',options:[],children:[{id:'b',name:'Value',type:'text',options:[],children:[]}]}];
  const keys=['name','p:a','p:b'], labels={name:'Name','p:a':'Group','p:b':'Group / Value'};
  const tree={id:'property-branch-regression',type:'content',propertyDefinitions:definitions};
  let ui, store, columns;
  function Probe({mode='table'}) {
    store=useSettings();columns=useTableColumns(keys,'u:'+tree.id,[]);
    const workspace={...useViewFormatting(tree.id),tree,definitions,tableColumns:columns,keys,cardColumnKeys:keys,label:key=>labels[key]??key,$tr:(s,...args)=>s.replace(/\{(\d+)\}/g,(_,i)=>args[i]??'')};
    return h(WorkspaceContext.Provider,{value:workspace},mode==='table'?h(TableSettingsPanel):h(CardFacesEditor,{mode}));
  }
  const draw=mode=>h(TransientSettings,{owner:'u'},h(Probe,{mode}));
  await act(()=>{ui=create(draw('table'));});
  const branch=scope=>scope.findAllByType('button').find(button=>button.props.className==='disclosure property-field-disclosure'&&button.props['aria-label'].endsWith('Group'));
  let table=ui.root.findByProps({'data-column-settings-group':'custom'});
  let toggle=branch(table);
  assert.equal(toggle.props['aria-expanded'],true);
  const child=table.findByProps({'data-column-category-key':'p:b'});
  assert.equal(child.findByType('bdi').children.join(''),'Value');
  await act(()=>child.findByType('input').props.onChange());
  assert.ok(columns.hidden.includes('p:b'));assert.ok(!columns.hidden.includes('p:a'));
  await act(()=>toggle.props.onClick());
  assert.equal(branch(table).props['aria-expanded'],false);
  assert.ok(table.findAllByProps({className:'property-field-descendants'}).some(node=>node.props.hidden));
  await act(()=>table.findByProps({'data-column-category-action':'visibility'}).props.onChange());
  assert.ok(!columns.hidden.includes('p:b'),'bulk controls include folded descendants');
  await act(()=>branch(table).props.onClick());
  assert.equal(branch(table).props['aria-expanded'],true);
  await act(()=>child.findByType('button').props.onClick());
  assert.ok(columns.pinnedKeys.includes('p:b'));assert.ok(!columns.pinnedKeys.includes('p:a'));
  await act(()=>ui.update(draw('grid')));
  const front=ui.root.findByProps({'data-focus-group':'card-front'});
  const group=front.findByProps({'data-card-field-group':'custom'});
  const pick=group.findAllByType('label').find(label=>label.findAllByType('bdi').some(node=>node.children.join('')==='Value'));
  await act(()=>pick.findByType('input').props.onChange({target:{checked:true}}));
  assert.ok(store.values['tree:'+tree.id+':cardFaces'].front.some(field=>field.key==='p:b'));
  assert.ok(!store.values['tree:'+tree.id+':cardFaces'].front.some(field=>field.key==='p:a'));
  await act(()=>branch(group).props.onClick());
  assert.equal(branch(group).props['aria-expanded'],false);
  assert.ok(store.values['tree:'+tree.id+':cardFaces'].front.some(field=>field.key==='p:b'));
  await act(()=>ui.unmount());

  // A structural subgroup has the same category operations as the root
  // groups, but only its own descendants may be changed.
  const { propertyTreeDefinitions, propertyViewMeta } = await import('../src/domain/properties/property-tree.ts');
  const propertyDefs=propertyTreeDefinitions();
  const viewKeys=Object.values(propertyViewMeta).map(id=>'p:'+id);
  const propertyKeys=['name',...propertyDefs.map(def=>'p:'+def.id)];
  const propertyTree={id:'property_tree_display-regression',type:'properties',propertyDefinitions:propertyDefs};
  const displayName=messages.showProperties;
  function CategoryProbe({mode='table'}) {
    store=useSettings();columns=useTableColumns(propertyKeys,'u:'+propertyTree.id,[]);
    const workspace={...useViewFormatting(propertyTree.id),tree:propertyTree,definitions:propertyDefs,
      tableColumns:columns,keys:propertyKeys,cardColumnKeys:propertyKeys,label:key=>key,
      $tr:(s,...args)=>s.replace(/\{(\d+)\}/g,(_,i)=>args[i]??'')};
    return h(WorkspaceContext.Provider,{value:workspace},mode==='table'?h(TableSettingsPanel):h(CardFacesEditor,{mode}));
  }
  const categoryDraw=mode=>h(TransientSettings,{owner:'u'},h(CategoryProbe,{mode}));
  await act(()=>{ui=create(categoryDraw('table'));});
  const displayBranch=scope=>scope.findAllByProps({'data-property-field-name':displayName})[0];
  const loc=()=>displayBranch(ui.root);
  const categoryControl=action=>loc().findByProps({'data-column-category-action':action});
  const parentBranch=loc().parent.parent;
  assert.equal(parentBranch.props['data-property-field-kind'],'category');
  const disclosure=parentBranch.findAllByType('button').find(button=>button.props.className==='disclosure property-field-disclosure');
  await act(()=>disclosure.props.onClick());
  assert.equal(disclosure.props['aria-expanded'],false);
  await act(()=>categoryControl('visibility').props.onChange());
  assert(viewKeys.every(k=>columns.hidden.includes(k)));
  assert(!columns.hidden.includes('p:pt-type'));
  await act(()=>categoryControl('pinning').props.onClick());
  assert(viewKeys.every(k=>columns.pinnedKeys.includes(k)));
  assert(!columns.pinnedKeys.includes('p:pt-type'));
  await act(()=>categoryControl('visibility').props.onChange());
  assert(viewKeys.every(k=>!columns.hidden.includes(k)));
  await act(()=>ui.update(categoryDraw('grid')));
  const cardGroup=ui.root.findByProps({'data-focus-group':'card-front'});
  const cardDisplay=displayBranch(cardGroup);
  const bulk=cardDisplay.findByType('input');
  await act(()=>bulk.props.onChange());
  const face=()=>store.values['tree:'+propertyTree.id+':cardFaces'].front;
  assert(viewKeys.every(k=>face().some(f=>f.key===k&&!f.hidden)));
  assert(!face().some(f=>f.key==='p:pt-type'&&!f.hidden));
  await act(()=>bulk.props.onChange());
  assert(viewKeys.every(k=>!face().some(f=>f.key===k&&!f.hidden)));
  await act(()=>ui.unmount());
});

test('import and export field trees keep mapping and aggregate property selection semantics', async()=>{
  const { default: ImportOptions }=await import('../src/features/import/components/ImportOptions.tsx');
  const { defaultImportSettings, detectMapping }=await import('../src/features/import/import-mapping.ts');
  const { default: ExportDialog }=await import('../src/features/export/components/ExportDialog.tsx');
  const definitions=[{id:'a',name:'Address',type:'tree',options:[],children:[{id:'b',name:'City',type:'text',options:[],children:[]}]}];
  const source={format:'excel',columns:['Name','Address / City'],definitions,metadata:true,images:{},warnings:[]};
  let mapping, ui, exported, excel;
  const t=(s,...args)=>s.replace(/\{(\d+)\}/g,(_,i)=>args[i]??'');
  function ImportProbe(){
    const [s,set]=React.useState({...defaultImportSettings,mapping:detectMapping(source.columns)});mapping=s;
    return h(WorkspaceContext.Provider,{value:{$tr:t,definitions,importFlow:{importSettings:s,setImportSettings:set,importSource:source,importTarget:'current'}}},h(ImportOptions));
  }
  await act(()=>{ui=create(h(ImportProbe));});
  const importTree=ui.root.findByProps({className:'property-field-selection import-field-properties'});
  const importedCity=importTree.findByProps({'data-property-field-name':'City'}).findByType('input');
  assert.equal(importedCity.props.checked,true);
  await act(()=>importedCity.props.onChange({target:{checked:false}}));
  assert.deepEqual(mapping.mapping.properties,[]);assert.equal(mapping.useMetadata,false);
  await act(()=>importedCity.props.onChange({target:{checked:true}}));
  assert.deepEqual(mapping.mapping.properties,['Address / City'],'display caption never replaces source header');
  await act(()=>ui.unmount());
  const labels={name:'Name','p:a':'Address','p:b':'Address / City'};
  const keys=['name','p:a','p:b'];
  function ExportProbe({archive=false}){
    const [o,set]=React.useState({template:'{{name}}',pageColumns:1,font:'Arial',size:12,color:'#123456',imageMode:'link',fields:['props']});
    const [columns,setColumns]=React.useState([...keys]);exported=o;excel=columns;
    return h(WorkspaceContext.Provider,{value:{$tr:t,preferences:{ready:false},modal:archive?'exportLibraryAll':'export',
      exportOptions:o,setExportOptions:set,tree:{id:'ordinary',propertyDefinitions:archive?[]:definitions},definitions:archive?[]:definitions,
      keys,archiveKeys:keys,archiveLabels:archive?labels:undefined,archiveParentKeys:archive?{'p:a':null,'p:b':'p:a'}:undefined,
      columns,setColumns,label:key=>labels[key]??key,busy:false}},h(ExportDialog));
  }
  for(const archive of [false,true]){
    await act(()=>{ui=create(h(ExportProbe,{archive}));});
    const excelFields=ui.root.findByProps({'data-export-field-tree':'excel'});
    const dataFields=ui.root.findByProps({'data-export-field-tree':'data'});
    const excelCity=excelFields.findByProps({'data-property-field-name':'City'}).findByType('input');
    assert.equal(excelCity.props.checked,true);
    await act(()=>excelCity.props.onChange({target:{checked:false}}));
    assert.deepEqual(excel,['name','p:a']);assert.deepEqual(exported.fields,['props']);
    const dataCity=dataFields.findByProps({'data-property-field-name':'City'}).findByType('input');
    assert.equal(dataCity.props.checked,true);
    await act(()=>dataCity.props.onChange({target:{checked:false}}));
    assert.deepEqual(exported.fields,['p:a'],'unchecking child from aggregate leaves other stable IDs selected');
    await act(()=>dataCity.props.onChange({target:{checked:true}}));
    assert.deepEqual(exported.fields,['p:a','p:b']);
    await act(()=>ui.unmount());
  }
});
