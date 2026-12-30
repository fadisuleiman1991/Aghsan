import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {renderToString} from 'react-dom/server';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);let source=readFileSync(file,'utf8');if(file.endsWith('/hooks/useDialogChild.ts'))source=source.replace('import { createPortal } from "react-dom";','const createPortal=(content:React.ReactNode)=>content;');return {format:'module',source:ts.transpileModule(source,{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID = "2026-12-19T07:00:00.000Z";
mockMenuDocument();
import test from 'node:test';
import { create, act } from 'react-test-renderer';
const { WorkspaceContext } = await import('../src/workspace/context.tsx');
const { default: ViewFormatControl, ViewFormatDialog } =
  await import('../src/features/tree-editor/components/toolbar/ViewFormatControl.tsx');
const { messages, catalog } = await import('../src/shared/i18n/translations.ts');
const { emptyTaskStages } = await import('../src/domain/trees/task-stages.ts');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) };
const h = React.createElement;
const noOp = () => {};
const childPortalHost={createNodeMock:element=>element.props?.className==='dialog-child-host'?{}:null};
const view = (value, child = h(ViewFormatControl)) => h(WorkspaceContext.Provider, {
  value: { $tr: (label) => label, keys: [], label: (key) => key,
    tableColumns: { pinned: [], pinnedKeys: [], free: [], hidden: [], required: [], widths: {}, ordered:[], resetWidths:noOp,setFitContent:noOp,setSimpleHeader:noOp },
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
    assert.equal(trigger.props['aria-haspopup'], 'menu');
    assert.match(trigger.findByType('svg').props.className, /lucide-sliders-horizontal/);
    await act(() => trigger.props.onClick());
    {const choices=ui.root.findByProps({className:'table-settings-menu view-format-choice-list'}).findAllByType('button');assert.equal(choices.length,mode==='table'?4:mode==='tree'?1:3);assert.equal(ui.root.findAllByType('dialog').length,0);await act(()=>choices[0].props.onClick());}
    const modal = ui.root.findByType('dialog');
    assert.equal(modal.props['data-view-format'], mode);
    assert.deepEqual(modal.findByType('h2').children, [mode==='table'?messages.tableColumnFormatOptions:mode==='tree'?title:title+' · '+messages.formatGeneralSettings]);
    const backdrop = { getBoundingClientRect: () => ({ x: 30, y: 30, right: 280, bottom: 300 }) };
    await act(() => modal.props.onClick({ currentTarget: backdrop, target: backdrop, clientX: 5, clientY: 5 }));
    assert.equal(ui.root.findAllByType('dialog').length, 0);
    await act(() => ui.unmount());
  }
  // Every local format menu is formatting-only even when transfer is available.
  // The actual global File and Tree Operations dispatchers are covered in workspace.test.
  for(const mode of ["tree","table","grid","slides"]){
    let exportUi;
    await act(()=>{exportUi=create(view({view:mode,exportFile:()=>assert.fail("Format must not export"),levelNodes:[],setView:()=>assert.fail("Format must not change view")}));});
    await act(()=>exportUi.root.findByProps({'data-desktop-menu-view-format':''}).props.onClick());
    const menu=exportUi.root.findByProps({className:'table-settings-menu view-format-choice-list'});
    const labels=menu.findAllByType('button').flatMap(button=>button.findAllByType('span').flatMap(span=>span.children));
    assert(!labels.includes(messages.export),mode);
    assert(!labels.includes(messages.exportCurrentTableAction),mode);
    assert.equal(labels.length,mode==='table'?4:mode==='tree'?1:3);
    await act(()=>exportUi.unmount());
  }
  let ui,closed=false;
  const unchanged = {view:"tree",setView:()=>assert.fail("formatting another view must not switch views"),tableSettingsKeys:["table-mode-field"],label:key=>key};
  await act(()=>{ui=create(view(unchanged,h(ViewFormatDialog,{open:true,mode:"table",section:"categories",onClose:()=>closed=true})));});
  const dialog=()=>ui.root.findByType('dialog');
  assert.equal(dialog().props['data-view-format'],'table');
  assert.equal(dialog().props['data-dialog-desktop-width'],'spacious');
  assert.ok(dialog().findByProps({'data-column-category-key':'table-mode-field'}));
  await act(()=>dialog().findByProps({className:'icon-button dialog-close'}).props.onClick()); assert(closed);
  await act(()=>ui.unmount());
  for(const mode of ["grid","slides"]){
    for(const section of ["general","front","back"]){
      await act(()=>{ui=create(view({...unchanged,gridColumns:2},h(ViewFormatDialog,{open:true,mode,section,onClose:noOp})));});
      assert.equal(dialog().props['data-view-format'],mode);
      assert.equal(dialog().props['data-dialog-desktop-width'],section==='general'?undefined:'spacious');
      assert.equal(dialog().findAllByType('input').filter(i=>i.props['data-card-flip-setting']==='').length,section==="general"?1:0);
      const legends=dialog().findAllByType('legend').flatMap(l=>l.children);
      assert.equal(legends.includes(messages.frontFace),section==="front");
      assert.equal(legends.includes(messages.backFace),section==="back");
      await act(()=>ui.unmount());
    }
  }
  for(const mode of ["grid","slides"]){
    await act(()=>{ui=create(view({...unchanged,gridColumns:2},h(ViewFormatDialog,{open:true,mode,section:"general",onClose:noOp})));});
    assert.equal(dialog().findAllByProps({className:'settings-check-row'}).length,mode==='grid'?2:4);
    assert.equal(dialog().findAllByProps({className:'compact-field-row card-count-setting'}).length,mode==='grid'?1:0);
    assert.equal(dialog().findAllByProps({'data-reset-card-defaults':''}).length,1);
    await act(()=>ui.unmount());
    await act(()=>{ui=create(view({...unchanged,gridColumns:2},h(ViewFormatDialog,{open:true,mode,section:"front",faceMode:"visibility",onClose:noOp})));});
    assert.equal(dialog().findAllByProps({'data-add-card-expression':''}).length,0,"face visibility never opens a definition editor");
    assert.equal(dialog().findAllByType('textarea').length,0);
    await act(()=>ui.unmount());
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
  const box = modal.findAllByType('input').find(i=>i.props['data-card-flip-setting']==='');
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
  await act(()=>ui.root.findByProps({className:'table-settings-menu view-format-choice-list'}).findAllByType('button')[0].props.onClick());
  const modal = ui.root.findByType('dialog');
  assert.equal(modal.props['data-view-format'], 'slides');
  assert.ok(modal.findByProps({ 'data-card-faces-view': 'slides' }));
  assert.ok(modal.findAllByType('bdi').some(label=>label.children.includes(messages.showSlideCounter)));
  assert.ok(!modal.findAllByType('legend').some((legend) => legend.children.includes(messages.frontFace)));
  assert.ok(!modal.findAllByType('legend').some((legend) => legend.children.includes(messages.backFace)));
  await act(() => ui.unmount());
});

test("card dialogs link live settings, classify fields, and copy ordered sides independently", async () => {
  const { default: CardFacesEditor } = await import('../src/features/tree-editor/components/cards/CardFacesEditor.tsx');
  const { TransientSettings, useSettings } = await import('../src/features/preferences/settings-store.tsx');
  const { useViewFormatting } = await import('../src/features/tree-editor/hooks/useViewFormatting.ts');
  let workspace, settings, ui;
  function Probe({mode,section,faceMode}) {
    settings = useSettings();
    workspace = { ...useViewFormatting('linked'), tree: {id:'linked'},
      cardColumnKeys: ['name', 'quizPoints', 'p:test'], label: (key) => key, $tr: (label) => label };
    return h(WorkspaceContext.Provider, {value:workspace}, h(CardFacesEditor,{mode,section,faceMode}));
  }
  const draw = (mode,section,faceMode) => h(TransientSettings,{owner:'probe'},h(Probe,{mode,section,faceMode}));
  const key = 'tree:linked:cardFaces';
  await act(() => { ui = create(draw('slides')); });
  await act(() => workspace.setGridFlipOnClick(true));
  const link = () => ui.root.findAllByType('input').find(i=>i.props['data-link-card-views']==='');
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
  const enabledMove = orderButtons.find((entry) => !entry.props.disabled && entry.props.onClick && entry.props["aria-label"].startsWith(messages.moveColumnEarlier));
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
  await act(()=>ui.update(draw('slides','front','format')));
  const studioAction=action=>ui.root.findByProps({'data-studio-action':action});
  assert.equal(studioAction('open').props.disabled,true);
  const studioCheck=()=>ui.root.findByProps({'data-card-studio':'front'}).findByType('input');
  const studioTitle=()=>ui.root.findByProps({'data-card-studio-title':'front'}).findByType('input');
  assert.equal(studioTitle().props.checked,false);
  assert.equal(studioTitle().props.disabled,true);
  await act(()=>studioCheck().props.onChange({target:{checked:true}}));
  assert.equal(studioTitle().props.disabled,false);
  assert.equal(studioTitle().props.checked,false);
  await act(()=>studioTitle().props.onChange({target:{checked:true}}));
  assert.equal(settings.values[key].slides.studio.front.showTitle,true);
  assert.equal(studioTitle().props.checked,true);
  assert.equal(studioAction('flip').props.disabled,false);
  const actionsLeft=studioAction('flip').props.children,actionsRight=studioAction('open').props.children;
  await act(()=>studioAction('flip').props.onClick());
  assert.equal(studioAction('flip').props.children,actionsRight);
  assert.equal(studioAction('open').props.children,actionsLeft);
  assert.equal(studioTitle().props.checked,true,'gesture swaps preserve title');
  await act(()=>studioCheck().props.onChange({target:{checked:false}}));
  assert.equal(studioAction('open').props.disabled,true);
  assert.equal(studioTitle().props.disabled,true);
  assert.equal(studioTitle().props.checked,true);
  const preserved=JSON.stringify(settings.values[key].slides.front);
  const saved={id:'my-expression',scope:'private',name:'My expression',expression:'{{name}}',localizedName:{source:'My expression',variants:{ar:'تعبير مخصص',de:'Eigener Ausdruck'}}};
  await act(()=>settings.set('tree:linked:richExpressions',[saved]));
  assert.equal(JSON.stringify(settings.values[key].slides.front),preserved,'saving does not change visible fields');
  await act(()=>ui.update(draw('slides','front','visibility')));
  assert.equal(ui.root.findByProps({'data-focus-group':'card-front'}).props.disabled,false);
  const customRow=ui.root.findByProps({'data-column-category-key':'card-expr:'+saved.id});
  assert.equal(customRow.findByType('input').props.checked,false);
  await act(()=>customRow.findByType('input').props.onChange({target:{checked:true}}));
  assert.ok(settings.values[key].slides.front.some(f=>f.key==='card-expr:'+saved.id&&!f.hidden));
  const nameToggle=()=>customRow.findByProps({className:'icon-button property-view-toggle'});
  assert.equal(nameToggle().findByType('svg').props['data-property-name-icon'],'hidden');
  assert.equal(nameToggle().findAllByType('path').filter(p=>p.props['data-property-name-slash']==='').length,1);
  await act(()=>nameToggle().props.onClick());assert.equal(settings.values[key].slides.front.find(f=>f.key==='card-expr:'+saved.id).showName,true);
  assert.equal(nameToggle().findByType('svg').props['data-property-name-icon'],'shown');
  assert.equal(nameToggle().findAllByType('path').filter(p=>p.props['data-property-name-slash']==='').length,0);
  assert.ok(ui.root.findAllByType('button').some(b=>b.props.className==='icon-button property-view-toggle'),'card property name uses the shared tag toggle');
  await act(()=>ui.update(draw('slides','front','order')));
  assert.ok(ui.root.findByProps({'data-card-order-key':'card-expr:'+saved.id}));
  await act(() => ui.unmount());
});

test('task stage changes remain staged, cancel discards, and form applies them', async () => {
  const calls = [];
  let ui;
  const draw = view({ view: 'grid', taskBoard: true, taskBoardLayout: 'columns',
    canEdit: true, tree: { id: 'tasks', taskStages: emptyTaskStages },
    commitTaskStages: (draft) => { calls.push(draft); return true; } });
  await act(() => { ui = create(draw); });
  const open = async () => {await act(() => ui.root.findByProps({ 'data-desktop-menu-view-format': '' }).props.onClick()); await act(()=>ui.root.findByProps({className:'table-settings-menu view-format-choice-list'}).findAllByType('button')[0].props.onClick());};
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
    freeOrder: ['color', 'image'], widths: { color: 180 }, formats: { color: {bold:true, align:'end',fontSize:18} } };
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
  const {default: DataTranslationEditor}=await import('../src/shared/ui/DataTranslationEditor.tsx');
  const translation=()=>ui.root.findByType(DataTranslationEditor);
  const submit=()=>dialog.findAllByType('button').find(button=>button.props.type==='submit');
  assert.notEqual(translation().props.disabled,true,'translation is available even with an empty view name');
  assert.deepEqual(translation().props.fields,[],'no source is invented for an empty name');
  assert.equal(submit().props.disabled,true,'saving an unnamed view is still forbidden');
  await act(()=>translation().props.apply([]));
  await act(()=>dialog.findByType('form').props.onSubmit({preventDefault(){}}));
  assert.equal(settings.values[key+':views'].length,1,'empty save/translation never writes a new record');
  await act(() => dialog.findByType('input').props.onChange({ target: { value: 'My table' } }));
  assert.notEqual(translation().props.disabled,true);
  const field=translation().props.fields[0];
  assert.equal(field.source,'My table');
  await act(()=>translation().props.apply([{field,code:'de',value:'Meine Tabelle'}]));
  assert.equal(translation().props.read(translation().props.fields[0],'de'),'Meine Tabelle');
  assert.equal(translation().props.read(translation().props.fields[0],'ar'),'');
  await act(()=>translation().props.apply([
    {field,code:'ar',value:'جدولي'}, {field,code:'en',value:'My table'},
  ]));
  assert.equal(submit().props.disabled,false);
  await act(() => dialog.findByType('form').props.onSubmit({ preventDefault() {} }));
  const saved = settings.values[key + ':views'][1];
  assert.deepEqual(saved.localizedName,{source:'My table',variants:{de:'Meine Tabelle',ar:'جدولي',en:'My table'}});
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
  await act(() => open('جدولي').props.onClick());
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

test('named card expressions share one library while every face selects independently', async () => {
  const {default:CardFacesEditor}=await import('../src/features/tree-editor/components/cards/CardFacesEditor.tsx');
  const {TransientSettings,useSettings}=await import('../src/features/preferences/settings-store.tsx');
  const {Preferences}=await import('../src/features/preferences/preferences.tsx');
  globalThis.document.documentElement??={lang:'ar',dir:'rtl',dataset:{}};
  globalThis.window.addEventListener??=()=>{};globalThis.window.removeEventListener??=()=>{};
  const {catalog,dictionary}=await import('../src/shared/i18n/translations.ts');
  const {default:FieldMenu}=await import('../src/shared/ui/FieldMenu.tsx');
  let ui,settings;function Probe({side='front',mode='visibility',cardView='grid',locale='ar'}){settings=useSettings();return h(WorkspaceContext.Provider,{value:{tree:{id:'templates',type:'content'},view:cardView,$tr:value=>dictionary[value]?.[locale]??value,cardColumnKeys:['p:test','quizPoints','directChildCount'],label:key=>key}},h(CardFacesEditor,{mode:cardView,section:side,faceMode:mode}));}
  const draw=(side,mode,cardView,locale='ar')=>h(Preferences,{initialLanguage:locale},h(TransientSettings,{owner:'test'},h(Probe,{side,mode,cardView,locale})));const key='tree:templates:cardFaces';
  await act(()=>{ui=create(draw('front','visibility','grid'),childPortalHost);});
  const id='shared-test';
  await act(()=>settings.set('tree:templates:richExpressions',[{id,name:'Shared label',expression:'{{p:test}}',scope:'private'}]));
  await act(()=>settings.set('account:richExpressions',[{id:'global-test',name:'General',scope:'general',expression:'{{name}}'}]));
  assert(!settings.values[key]?.front.some(f=>f.key==='card-expr:'+id));
  assert(ui.root.findByProps({'data-column-category-key':'card-expr:global-test'}));
  assert.equal(ui.root.findAllByProps({'data-add-card-expression':''}).length,0);
  for(const cardView of ['grid','slides'])for(const side of ['front','back']){
    await act(()=>ui.update(draw(side,'visibility',cardView)));assert.ok(ui.root.findByProps({'data-card-field-group':'expressions'}));
    const row=ui.root.findByProps({'data-column-category-key':'card-expr:'+id});assert.equal(row.findByType('input').props.checked,false);
    assert.equal(row.findAllByProps({'data-card-list-style':'bullet'}).length,0,"list tools belong to card order, not visibility");
    await act(()=>ui.update(draw(side,'order',cardView)));
    const zoneTools=ui.root.findAllByProps({className:'card-order-format-tools'});
    assert.equal(zoneTools.length,3,cardView+side);
    for(const tools of zoneTools){
      assert.equal(tools.parent.type,'header');
      assert.equal(tools.findByProps({'data-card-list-style':'bullet'}).props['aria-pressed'],false);
      assert(tools.findByProps({'data-card-list-style':'number'}));
      assert(tools.findAllByType('button').some(b=>b.props.className?.includes('card-zone-spacing-icon')));
    }
    for(const row of ui.root.findAllByType('div').filter(el=>el.props['data-card-order-key'])) {
      assert.equal(row.findAllByProps({'data-card-list-style':'bullet'}).length,0);
      assert(row.findAllByType('button').some(b=>b.props.className?.includes('card-field-zone-menu')));
    }
    await act(()=>ui.update(draw(side,'visibility',cardView)));const visibilityRow=ui.root.findByProps({'data-column-category-key':'card-expr:'+id});

    if(side==='back'){await act(()=>visibilityRow.findByType('input').props.onChange({target:{checked:true}}));await act(()=>ui.update(draw(side,'order',cardView)));assert.ok(ui.root.findByProps({'data-card-order-key':'card-expr:'+id}));}
  }
  assert.equal(settings.values['tree:templates:richExpressions'].length,1);assert(settings.values[key].back.some(f=>f.key==='card-expr:'+id&&!f.hidden));assert(settings.values[key].slides.back.some(f=>f.key==='card-expr:'+id&&!f.hidden));
  for(const locale of ['ar','en','de'])for(const cardView of ['grid','slides'])for(const side of ['front','back']){
    await act(()=>ui.update(draw(side,'order',cardView,locale)));
    const top=ui.root.findByProps({'data-card-zone-tools':'top'});
    const label=catalog.cardFieldZoneTop[locale];
    assert.equal(top.findByProps({'data-card-list-style':'bullet'}).props['aria-label'],catalog.cardFieldBulletList[locale]+': '+label);
    const spacing=top.findByType(FieldMenu);
    assert.equal(spacing.props['aria-label'],catalog.cardFieldLineSpacing[locale]+': '+label);
    await act(()=>top.findByProps({'data-card-list-style':'number'}).props.onClick());
    await act(()=>top.findByType(FieldMenu).props.onValueChange('1.5'));
    const layout=cardView==='grid'?settings.values[key]:settings.values[key].slides;
    assert.equal(layout.zoneFormats[side].top.lineSpacing,1.5);
    assert.equal(layout.zoneFormats[side].top.listStyle,locale==='en'?undefined:'number');
  }
  await act(()=>ui.unmount());
});

test('view tabs switch immediately without opening settings on hold, double-click or Alt+Enter', async () => {
  const {default:TreeViewTabs}=await import('../src/features/tree-editor/components/toolbar/TreeViewTabs.tsx');
  let ui,flips=0,switches=[];
  function Probe({guard=false}){const [active,set]=React.useState('tree');return view({view:active,canEdit:true,busy:false,past:[],future:[],setView(next){switches.push(next);if(guard)return false;set(next);},toggleCardFace(){flips++;}},h(TreeViewTabs,{compact:true}));}
  const tab=id=>ui.root.findByProps({'data-layout-view':id});
  const noSettings=()=>{assert.equal(ui.root.findAllByType('dialog').length,0);assert.equal(ui.root.findAllByProps({className:'table-settings-menu view-format-choice-list'}).length,0);};
  await act(()=>{ui=create(h(Probe));});
  for(const id of ['tree','table','grid','slides']){
    const props=tab(id).props;
    for(const handler of ['onPointerDown','onPointerUp','onPointerMove','onDoubleClick','onKeyDown','onContextMenu'])assert.equal(props[handler],undefined,`${id} has no ${handler} settings gesture`);
    assert.equal(props['data-view-settings-gesture'],undefined);
    assert(!props.title?.includes('Alt+Enter'));
  }
  await act(()=>tab('grid').props.onClick());assert.deepEqual(switches,['grid']);assert.equal(tab('grid').props['aria-pressed'],true);noSettings();
  await act(()=>tab('grid').props.onClick());assert.equal(flips,1,'active card tab flips immediately, without a double-click delay');noSettings();
  await act(()=>tab('slides').props.onClick());assert.equal(switches.at(-1),'slides');assert.equal(tab('slides').props['aria-pressed'],true);noSettings();
  await act(()=>tab('table').props.onClick());assert.equal(switches.at(-1),'table');noSettings();
  await act(()=>ui.update(h(Probe,{guard:true})));await act(()=>tab('tree').props.onClick());assert.equal(switches.at(-1),'tree');assert.equal(tab('table').props['aria-pressed'],true);noSettings();
  await act(()=>ui.unmount());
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
  const link = () => ui.root.findAllByType('input').find(i=>i.props['data-link-card-views']==='');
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
  assert.deepEqual(cardFacesForView(faces(),'grid').front,defaultCardFaces.front);
  assert.equal(faces().expressionLibrary.find(item=>item.expression==='Custom {{name}}').expression,'Custom {{name}}');
  assert.equal(faces().expressionLibrary.find(item=>item.expression==='Slide text').expression,'Slide text');
  assert.equal(workspace.gridFlipOnClick,false);
  assert.equal(workspace.slideFlipOnClick,true);
  assert.deepEqual(store.values[prefix+':quizAnswers'],savedAnswers);
  assert.deepEqual(store.values[prefix+':views'],views);
  assert.equal(tree.nodes[0].quiz.correct,'2');
  await act(()=>link().props.onChange({target:{checked:true}}));
  assert.equal(ui.root.findByProps({'data-card-faces-view':'grid'}).props['data-card-settings-read-only'],true);
  const actions = ui.root.findByProps({'data-card-settings-actions':''});
  const flip = actions.findAllByType('input').find(i=>i.props['data-card-flip-setting']==='');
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
  assert.equal(faces().expressionLibrary.find(item=>item.expression==='Slide text').expression,'Slide text');
  await act(()=>ui.update(draw('slides')));
  await act(()=>reset().props.onClick());
  assert.equal(faces().linkedTo,'slides');
  assert.deepEqual(cardFacesForView(faces(),'grid').front,defaultCardFaces.front);
  assert.deepEqual(cardFacesForView(faces(),'slides').back,defaultCardFaces.back);
  assert.equal(faces().expressionLibrary.find(item=>item.expression==='Slide text').expression,'Slide text');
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
  await act(()=>child.findByProps({className:'icon-button column-settings-pin'}).props.onClick());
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
    const {default:FieldMenu}=await import('../src/shared/ui/FieldMenu.tsx');
    const format=()=>ui.root.findAllByType(FieldMenu).find(m=>m.props['aria-label']===messages.exportType);
    const wordOption=()=>ui.root.findAllByType('label').filter(l=>l.children.includes(messages.wordItemsBeforeCategories));
    assert.deepEqual(catalog.wordItemsBeforeCategories,{ar:'العناصر قبل الأصناف',en:'Items before categories',de:'Elemente vor Kategorien'});
    assert.equal(wordOption().length,1);
    assert.equal(wordOption()[0].findByType('input').props.checked,false);
    await act(()=>wordOption()[0].findByType('input').props.onChange({target:{checked:true}}));
    assert.equal(exported.wordItemsBeforeCategories,true);
    await act(()=>format().props.onValueChange('pdf'));
    assert.equal(wordOption().length,archive?0:1);
    await act(()=>format().props.onValueChange('word-pdf'));
    assert.equal(wordOption().length,1);
    assert.equal(wordOption()[0].findByType('input').props.checked,true);
    await act(()=>format().props.onValueChange('excel'));
    assert.equal(wordOption().length,archive?0:1);
    assert.deepEqual(catalog.lightThemeStylingUncheckForPlain,{ar:'تنسيق الملف بنمط أغصان',en:'Format file in Aghsan style',de:'Datei im Aghsan-Stil formatieren'});
    assert.equal(ui.root.findAllByType('label').filter(l=>l.children.includes(messages.lightThemeStylingUncheckForPlain)).length,1);
    const excelFields=ui.root.findByProps({'data-export-field-tree':'excel'});
    assert.equal(ui.root.findAllByProps({'data-export-field-tree':'data'}).length,0,'only options for the selected format are mounted');
    const excelCity=excelFields.findByProps({'data-column-category-key':'p:b'}).findByType('input');
    assert.equal(excelCity.props.checked,true);
    await act(()=>excelCity.props.onChange({target:{checked:false}}));
    assert.deepEqual(excel,['name','p:a']);assert.deepEqual(exported.fields,['props']);
    await act(()=>format().props.onValueChange('json'));
    assert.equal(wordOption().length,0);
    const dataFields=ui.root.findByProps({'data-export-field-tree':'data'});
    assert.equal(ui.root.findAllByProps({'data-export-field-tree':'excel'}).length,0);
    const dataCity=dataFields.findByProps({'data-column-category-key':'p:b'}).findByType('input');
    assert.equal(dataCity.props.checked,true);
    await act(()=>dataCity.props.onChange({target:{checked:false}}));
    assert.deepEqual(exported.fields,['p:a'],'unchecking child from aggregate leaves other stable IDs selected');
    await act(()=>dataCity.props.onChange({target:{checked:true}}));
    assert.deepEqual(exported.fields,['p:a','p:b']);
    await act(()=>ui.unmount());
  }
});

test('owner can save a default from the saved views dialog while ordinary personal saves stay private', async()=>{
  const {default:SavedViews}=await import('../src/features/tree-editor/components/toolbar/SavedViews.tsx');
  const {SettingsStore,useSettings}=await import('../src/features/preferences/settings-store.tsx');
  const {useViewFormatting}=await import('../src/features/tree-editor/hooks/useViewFormatting.ts');
  const {defaultRule}=await import('../src/domain/filtering/filtering.ts');
  const {defaultSavedViewId}=await import('../src/shared/preferences/shared-default-view.ts');
  const previousFetch=globalThis.fetch,previousStorage=globalThis.localStorage;
  const memory=new Map(),posts=[];
  globalThis.localStorage={get length(){return memory.size},key:i=>[...memory.keys()][i],getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  globalThis.fetch=async (url,options)=>{
    if(!options?.method)return Response.json({owner:'owner',values:{}});
    posts.push({url,body:JSON.parse(options.body)});
    return Response.json({ok:true});
  };
  let ui,settings,workspace,sharedLegacy;
  const key='tree:shared-demo:views';
  function Probe({owner='owner',id='shared-demo'}){
    settings=useSettings();
    const [active,setView]=React.useState('grid'),[search,setSearch]=React.useState('Demo');
    const [gridColumns,setGridColumns]=React.useState(3);
    const formatting=useViewFormatting(id);
    workspace={...formatting,tree:{id,owner,sharedDefaultView:sharedLegacy},$tr:s=>s,view:active,setView,gridColumns,setGridColumns,
      search,setSearch,searchOptions:{...defaultRule(),field:'all'},setSearchOptions:noOp,filters:{},setFilters:noOp,sort:null,setSort:noOp};
    return h(WorkspaceContext.Provider,{value:workspace},h(SavedViews,{onClose:noOp}));
  }
  try{
    await act(async()=>{ui=create(h(SettingsStore,null,h(Probe)));});
    await act(async()=>settings.load('owner'));
    const dialog=()=>ui.root.findByType('dialog');
    const form=()=>dialog().findByType('form');
    const titleInput=()=>form().findAllByType('input').find(i=>i.props['aria-required']);
    const viewButton=name=>dialog().findAllByType('button').find(button=>button.children.includes(name));
    const defaultRow=()=>dialog().findByProps({'data-saved-view-default':''});
    const saveButton=()=>viewButton(messages.makeSharedDefaultView);
    const defaultButton=()=>viewButton(messages.sharedDefaultView);
    const sharedPosts=()=>posts.filter(p=>p.url==='/api/tree-default-view');
    assert.deepEqual(catalog.makeSharedDefaultView,{
      ar:'تحديث العرض الافتراضي',en:'Update default view',de:'Standardansicht aktualisieren',
    });
    for(const language of ['ar','en','de'])
      assert(catalog.dialogHelpSavedViewsSteps[language].includes(catalog.makeSharedDefaultView[language]));
    assert.equal(defaultRow().props.className,'inline');
    const defaultRowButtons=defaultRow().findAllByType('button');
    assert.equal(defaultRowButtons.length,2,'fixed default and update action share the same row');
    assert.equal(defaultRowButtons[0],defaultButton());
    assert.equal(defaultRowButtons[1],saveButton());
    assert.equal(dialog().findAllByType('button').filter(b=>b.children.includes(messages.makeSharedDefaultView)).length,1,'no duplicate update action below the list');
    assert.equal(defaultRowButtons.some(b=>b.props['aria-label']===messages.deleteSavedView),false,'fixed default cannot be deleted');
    assert.equal(saveButton().props.disabled,false,'saving a default never needs a name');
    assert.equal(settings.values[key],undefined,'baseline exists without creating a preference');
    await act(async()=>defaultButton().props.onClick());
    assert.equal(workspace.view,'tree');assert.equal(workspace.search,'');assert.equal(workspace.gridColumns,0);
    await act(async()=>{workspace.setView('grid');workspace.setSearch('Demo');workspace.setGridColumns(3);});
    await act(async()=>saveButton().props.onClick());
    assert.equal(sharedPosts().length,1);
    const shared=sharedPosts()[0].body;
    assert.equal(shared.treeId,'shared-demo');
    assert.equal(shared.view.id,defaultSavedViewId);
    assert.equal(shared.view.formats.gridColumns,3);
    assert.equal(shared.view.view,'grid');
    assert.equal(shared.view.search,'Demo');
    assert.equal(settings.values[key].length,1);
    assert.equal(settings.values[key][0].id,defaultSavedViewId);
    const star=defaultButton().findByType('svg');
    assert.equal(star.props['aria-hidden'],'true');assert.match(star.props.className,/saved-view-default-icon/);
    await act(async()=>titleInput().props.onChange({target:{value:'Private view'}}));
    await act(async()=>form().props.onSubmit({preventDefault:noOp}));
    assert.equal(sharedPosts().length,1);
    assert.equal(settings.values[key][1].name,'Private view');
    const named=structuredClone(settings.values[key][1]);
    await act(async()=>{workspace.setView('slides');workspace.setSearch('Updated');workspace.setGridColumns(4);});
    await act(async()=>saveButton().props.onClick());
    assert.equal(sharedPosts().length,2);
    assert.equal(settings.values[key].length,2,'overwrites fixed identity, does not create duplicates');
    assert.deepEqual(settings.values[key][1],named,'ordinary named view unchanged');
    assert.equal(settings.values[key][0].search,'Updated');
    await act(async()=>{workspace.setView('table');workspace.setSearch('Other');workspace.setGridColumns(1);});
    await act(async()=>defaultButton().props.onClick());
    assert.equal(workspace.view,'slides');assert.equal(workspace.search,'Updated');assert.equal(workspace.gridColumns,4);
    await act(async()=>dialog().findAllByType('button').find(b=>b.props['aria-label']===messages.deleteSavedView).props.onClick());
    assert.equal(settings.values[key].length,1);
    assert.deepEqual(defaultRow().findAllByType('button'),[defaultButton(),saveButton()]);
    // A non-owner sees a legacy shared default even without local saved views,
    // and may replace only their own personal default.
    sharedLegacy={...shared.view,id:'legacy-shared',name:'Old shared default',view:'grid',search:'Shared'};
    await act(async()=>ui.update(h(SettingsStore,null,h(Probe,{owner:'another-owner',id:'other-tree'}))));
    await act(async()=>defaultButton().props.onClick());
    assert.equal(workspace.search,'Shared');assert.equal(workspace.view,'grid');
    await act(async()=>workspace.setSearch('Personal'));
    await act(async()=>saveButton().props.onClick());
    assert.equal(sharedPosts().length,2,'non-owner must not call shared endpoint');
    assert.equal(settings.values['tree:other-tree:views'][0].search,'Personal');
    assert.equal(settings.values[key][0].search,'Updated');
    await act(async()=>workspace.setSearch('Elsewhere'));
    await act(async()=>defaultButton().props.onClick());
    assert.equal(workspace.search,'Personal');
  }finally{
    await act(async()=>ui?.unmount());
    globalThis.fetch=previousFetch;globalThis.localStorage=previousStorage;
  }
});

// Same formatting option is reachable from the table popup, the outline
// dialog and the desktop menu's direct table-format dialog.
{
  const {TransientSettings,useSettings}=await import('../src/features/preferences/settings-store.tsx');
  const {useViewFormatting}=await import('../src/features/tree-editor/hooks/useViewFormatting.ts');
  let ui,format,settings;
  function Probe({mode,direct=false}) {
    format=useViewFormatting('hierarchy');settings=useSettings();
    return view({...format,view:mode},direct?h(ViewFormatDialog,{open:true,mode,onClose:noOp}):h(ViewFormatControl));
  }
  const draw=(mode,direct=false)=>h(TransientSettings,{owner:'probe'},h(Probe,{mode,direct}));
  const toggle=()=>ui.root.findAllByType('input').find(input=>input.props['data-filtered-hierarchy-setting']==='');
  await act(()=>{ui=create(draw('tree'));});
  await act(()=>ui.root.findByProps({'data-desktop-menu-view-format':''}).props.onClick());
  await act(()=>ui.root.findByProps({className:'table-settings-menu view-format-choice-list'}).findAllByType('button')[0].props.onClick());
  assert.equal(toggle().props.checked,false);
  await act(()=>toggle().props.onChange({target:{checked:true}}));
  assert.equal(settings.values['tree:hierarchy:outlineFormat'].filteredHierarchy,true);
  await act(()=>ui.update(draw('table',true)));
  await act(()=>ui.root.findAllByType('button').find(button=>button.children.some(child=>typeof child==='object'&&child.children?.includes(messages.tableColumnFormatOptions))).props.onClick());
  assert.equal(toggle().props.checked,true);
  await act(()=>toggle().props.onChange({target:{checked:false}}));
  assert.equal(format.outlineFormat.filteredHierarchy,false);
  await act(()=>ui.unmount());
}

test('outline formatting groups the four icon-led operations with accessible compact controls',async()=>{
 const {default:FieldMenu}=await import('../src/shared/ui/FieldMenu.tsx');
 const {TransientSettings,useSettings}=await import('../src/features/preferences/settings-store.tsx');
 const {useViewFormatting}=await import('../src/features/tree-editor/hooks/useViewFormatting.ts');
 let ui,format,settings;
 const keys=['outlineRowDensity','outlineLevelSpacing','filteredHierarchy','showOutlineGuides'];
 function Probe({language}){
   format=useViewFormatting('outline-operations');settings=useSettings();
   const $tr=label=>{const key=keys.find(key=>messages[key]===label);return key?catalog[key][language]:label;};
   return view({...format,view:'tree',$tr},h(ViewFormatDialog,{open:true,mode:'tree',onClose:noOp}));
 }
 for(const language of ['ar','en','de']){
   await act(()=>{ui=create(h(TransientSettings,{owner:'owner'},h(Probe,{language})));});
   const group=ui.root.findByProps({className:'operation-menu embedded outline-format-operations'}).findByProps({className:'operation-group'});
   const rows=group.findAllByType('label');assert.equal(rows.length,4);
   assert(rows.every(row=>row.findAllByType('svg').length>=1),'every operation has a visible leading icon');
   assert.equal(rows.filter(row=>row.props.className==='settings-check-row').length,2);
   for(const row of rows.filter(row=>row.props.className==='settings-check-row')){
     assert.equal(row.findByType('input').props.type,'checkbox');
     assert.ok(row.findByProps({className:'settings-check-mark'}));
   }
   const density=rows[0].findByType(FieldMenu),spacing=rows[1].findByType(FieldMenu);
   assert.equal(density.props['aria-label'],catalog.outlineRowDensity[language]);
   assert.equal(spacing.props['aria-label'],catalog.outlineLevelSpacing[language]);
   assert.deepEqual(React.Children.toArray(density.props.children).map(child=>child.props.value),['compact','default','roomy']);
   assert.deepEqual(React.Children.toArray(spacing.props.children).map(child=>child.props.value),['narrow','normal','wide']);
   await act(()=>density.props.onValueChange('roomy'));await act(()=>spacing.props.onValueChange('wide'));
   const hierarchy=()=>group.findByProps({'data-filtered-hierarchy-setting':''});
   const guides=()=>group.findByProps({'data-outline-guides-setting':''});
   await act(()=>hierarchy().props.onChange({target:{checked:true}}));await act(()=>guides().props.onChange({target:{checked:true}}));
   assert.deepEqual(settings.values['tree:outline-operations:outlineFormat'],{density:'roomy',spacing:'wide',filteredHierarchy:true,guides:true});
   await act(()=>guides().props.onChange({target:{checked:false}}));assert.equal(format.outlineFormat.guides,false);
   await act(()=>ui.unmount());
 }
});

// The children toggle is independent of General Properties bulk visibility
// on every face and view; it still participates in the existing ordering UI.
{
 const {default:CardFacesEditor}=await import('../src/features/tree-editor/components/cards/CardFacesEditor.tsx');
 const {TransientSettings,useSettings}=await import('../src/features/preferences/settings-store.tsx');
 const {cardChildrenKey,cardFacesForView}=await import('../src/domain/trees/card-faces.ts');
 let settings,ui;
 const tree={id:'independent-children',type:'content',propertyDefinitions:[]};
 function Probe({mode='grid',section='front',faceMode='visibility'}) {
   settings=useSettings();
   return h(WorkspaceContext.Provider,{value:{tree,$tr:s=>s,cardColumnKeys:['name','description'],label:key=>key}},
     h(CardFacesEditor,{mode,section,faceMode}));
 }
 const draw=(mode,section,faceMode)=>h(TransientSettings,{owner:'u'},h(Probe,{mode,section,faceMode}));
 const key='tree:'+tree.id+':cardFaces';
 for(const mode of ['grid','slides']) for(const section of ['front','back']){
   await act(()=>{ui=create(draw(mode,section,'visibility'));});
   const control=()=>ui.root.findByProps({'data-column-category-key':cardChildrenKey});
   const general=()=>ui.root.findByProps({'data-card-field-group':'general'});
   const check=()=>control().findByType('input');
   const findGeneral=()=>general().findAllByType('input').find(input=>typeof input.props['aria-label']==='string');
   const rows=ui.root.findAll(node=>node.props['data-column-category-key']!==undefined);
   assert.equal(rows[0].props['data-column-category-key'],cardChildrenKey);
   assert.equal(general().findAllByProps({'data-column-category-key':cardChildrenKey}).length,0);
   assert.equal(ui.root.findAllByProps({'data-column-category-key':cardChildrenKey}).length,1);
   assert.equal(check().props.checked,false);
   await act(()=>check().props.onChange({target:{checked:true}}));assert.equal(check().props.checked,true);
   await act(()=>findGeneral().props.onChange());assert.equal(check().props.checked,true);
   await act(()=>ui.update(draw(mode,section,'order')));
   assert.equal(ui.root.findAllByProps({'data-card-order-key':cardChildrenKey}).length,1);
   assert.equal(cardFacesForView(settings.values[key],mode)[section].find(field=>field.key===cardChildrenKey).hidden,undefined);
   await act(()=>ui.update(draw(mode,section,'visibility')));
   await act(()=>check().props.onChange({target:{checked:false}}));assert.equal(check().props.checked,false);
   await act(()=>findGeneral().props.onChange());assert.equal(check().props.checked,false);
   await act(()=>ui.unmount());
 }
}

test('card expression definition scopes are read-only and apply consistently to all card faces',async()=>{
  const {default:CardFacesEditor}=await import('../src/features/tree-editor/components/cards/CardFacesEditor.tsx');
  const {TransientSettings,useSettings}=await import('../src/features/preferences/settings-store.tsx');
  const {defaultCardFaces}=await import('../src/domain/trees/card-faces.ts');
  const key='tree:scoped-cards:cardFaces',libraryKey='tree:scoped-cards:richExpressions',id='invoice',fieldKey='card-expr:'+id;
  const levels=[{id:'category',label:'Folder'},{id:'section',label:'Section'},{id:'item',label:'Invoice'}];
  const expression={id,name:'Invoice value',scope:'private',expression:'{{name}}',levelIds:['section']};
  let settings,ui;
  function Probe({mode='grid',side='front'}){settings=useSettings();return view({tree:{id:'scoped-cards',type:'content',nodeLevels:levels},view:mode,cardColumnKeys:['name']},h(CardFacesEditor,{mode,section:side,faceMode:'visibility'}));}
  const draw=(mode='grid',side='front')=>h(TransientSettings,{owner:'test'},h(Probe,{mode,side}));
  await act(()=>{ui=create(draw());});
  await act(()=>settings.set(key,defaultCardFaces));
  await act(()=>settings.set(libraryKey,[expression]));
  const row=()=>ui.root.findByProps({'data-column-category-key':fieldKey});
  const noScopeCaption=()=>assert.equal(ui.root.findAllByProps({'data-card-expression-level-summary':id}).length,0);
  noScopeCaption();
  await act(()=>row().findByType('input').props.onChange({target:{checked:true}}));
  assert.equal(settings.values[key].front.find(field=>field.key===fieldKey).expressionLevelIds,undefined);
  assert.deepEqual(settings.values[libraryKey],[expression]);
  assert.equal(ui.root.findAllByProps({'data-card-expression-face-level':'item'}).length,0);
  await act(()=>ui.update(draw('slides','back')));
  await act(()=>row().findByType('input').props.onChange({target:{checked:true}}));
  noScopeCaption();
  assert.equal(settings.values[key].slides.back.find(field=>field.key===fieldKey).expressionLevelIds,undefined);
  await act(()=>settings.set(libraryKey,[{...expression,levelIds:['item']}]));
  noScopeCaption();
  await act(()=>ui.update(draw('grid','front')));
  noScopeCaption();
  assert(row().findByType('input').props.checked);
  await act(()=>ui.unmount());
});

test('saving and restoring a real view preserves expression associations without overwriting current definitions',async()=>{
  const {default:SavedViews}=await import('../src/features/tree-editor/components/toolbar/SavedViews.tsx');
  const {TransientSettings,useSettings}=await import('../src/features/preferences/settings-store.tsx');
  const {useViewFormatting}=await import('../src/features/tree-editor/hooks/useViewFormatting.ts');
  const {defaultRule}=await import('../src/domain/filtering/filtering.ts');
  const key='tree:scope-restore',id='amount',fieldKey='card-expr:'+id;
  const shared={id,name:'Amount',scope:'private',expression:'{{name}}',levelIds:['category'],richText:{text:'{{name}}',marks:[{start:0,end:8,bold:true}]}};
  const unused={id:'unused',name:'Unused',scope:'private',expression:'Ignored'};
  const formatted={key:fieldKey,showName:true,expression:'',zone:'bottom',format:{bold:true,color:'#123456',fontSize:18}};
  const field=(key)=>({key,showName:false,expression:''});
  const before={front:[field('image'),formatted],back:[],slides:{front:[],back:[formatted]}};
  let settings,ui;
  function Probe(){settings=useSettings();const formatting=useViewFormatting('scope-restore');return view({...formatting,tree:{id:'scope-restore',type:'content'},view:'grid',setView:()=>true,search:'',setSearch:noOp,searchOptions:{...defaultRule(),field:'all'},setSearchOptions:noOp,filters:{},setFilters:noOp,sort:null,setSort:noOp,gridColumns:3,cardColumnKeys:['name']},h(SavedViews,{onClose:noOp}));}
  await act(()=>{ui=create(h(TransientSettings,{owner:'test'},h(Probe)));});
  await act(()=>settings.set(key+':cardFaces',before));
  await act(()=>settings.set(key+':richExpressions',[shared,unused]));
  const form=()=>ui.root.findByType('form');
  await act(()=>form().findAllByType('input').find(input=>input.props['aria-required']).props.onChange({target:{value:'Invoice layout'}}));
  await act(()=>form().props.onSubmit({preventDefault:noOp}));
  const saved=()=>settings.values[key+':views'][0].formats.cardFaces;
  assert.deepEqual(saved().front,[field('image'),formatted]);
  assert.equal(saved().slides.back[0].expressionLevelIds,undefined);
  assert.deepEqual(saved().expressionLibrary.map(def=>def.id),[id]);
  const newShared={...shared,expression:'Title {{name}}',levelIds:['item'],richText:{text:'Title {{name}}',marks:[{start:6,end:14,color:'#AA0000'}]}};
  await act(()=>settings.set(key+':richExpressions',[newShared,unused]));
  await act(()=>settings.set(key+':cardFaces',{front:[],back:[]}));
  await act(()=>ui.root.findByType('dialog').findAllByType('button').find(button=>button.children.includes('Invoice layout')).props.onClick());
  const restored=settings.values[key+':cardFaces'];
  assert.deepEqual(settings.values[key+':richExpressions'],[newShared,unused],'apply prefers current definitions by stable ID');
  assert.deepEqual(restored.front,saved().front);
  assert.deepEqual(restored.slides.back,saved().slides.back);
  assert.equal(restored.front[1].expressionLevelIds,undefined);
  await act(()=>ui.unmount());
});

test('card expression manager is list-first, opens one shared child form, and returns to list on cancel or save',async()=>{
  const {CardExpressionManager}=await import('../src/features/tree-editor/components/cards/CardExpressionManager.tsx');
  const {default:Dialog}=await import('../src/shared/ui/Dialog.tsx');
  const {default:ExpressionInput}=await import('../src/shared/ui/ExpressionInput.tsx');
  const {default:FieldMenu}=await import('../src/shared/ui/FieldMenu.tsx');
  const {TransientSettings,useSettings}=await import('../src/features/preferences/settings-store.tsx');
  const {defaultCardFaces}=await import('../src/domain/trees/card-faces.ts');
  const levels=[{id:'category',label:'Folder'},{id:'section',label:'Group'},{id:'item',label:'Invoice'}];
  const key='tree:expression-list:cardFaces',libraryKey='tree:expression-list:richExpressions';
  const expression={id:'independent',name:'Existing',expression:'{{name}}',levelIds:['section'],richText:{text:'{{name}}',marks:[{start:0,end:8,bold:true}]}};
  const attached={key:'card-expr:independent',showName:true,expression:'',expressionLevelIds:['item'],format:{bold:true}};
  let ui,settings;
  function Probe(){settings=useSettings();return view({tree:{id:'expression-list',type:'content',nodeLevels:levels},view:'grid',cardColumnKeys:['name']},h(Dialog,{open:true,allowChild:true,title:'Expressions',onCloseRequest:noOp},h(CardExpressionManager)));}
  await act(()=>{ui=create(h(TransientSettings,{owner:'test'},h(Probe)),childPortalHost);});
  const list=()=>ui.root.findByProps({'data-card-expression-list':''});
  const add=()=>ui.root.findByProps({'data-add-card-expression':''});
  const edit=()=>ui.root.findAllByType('dialog').find(node=>node.props['data-card-expression-editor']==='');
  const openAdd=()=>act(()=>add().props.onClick());
  const input=()=>edit().findByProps({'data-card-expression-name':''});
  const editor=()=>edit().findByType(ExpressionInput);
  const close=()=>act(()=>edit().findByProps({'data-cancel-card-expression':''}).props.onClick());
  const assertList=()=>{
    assert.ok(list());
    assert.equal(edit(),undefined);
    assert.equal(ui.root.findAllByType('textarea').length,0);
    assert.equal(ui.root.findAllByProps({'data-card-expression-name':''}).length,0);
    assert.equal(add().props.disabled,false);
    assert(ui.root.findAllByType('button').some(button=>button.props['data-add-card-expression']===''&&button.children.includes(messages.contentTemplateAdd)));
    assert.equal(list().parent.children[0],list());
    assert.equal(list().parent.children[1].props['data-add-card-expression'],'');
  };
  assert.notEqual(messages.contentTemplateAdd,messages.logicFilterAdd);
  assert.notEqual(messages.contentTemplateEdit,messages.logicFilterEditSaved);
  assertList();
  assert.equal(list().children.length,0);
  await openAdd();
  assert.equal(edit().findByType('h2').children[0],messages.cardCustomExpressionAdd);
  assert.equal(input().props.value,'');
  assert.equal(editor().props.value,'');
  await act(()=>input().props.onChange({target:{value:'Temporary'}}));
  await act(()=>editor().props.richText.onChange('{{name}}',{text:'{{name}}',marks:[{start:0,end:8,italic:true}]}));
  // An accidental click on the backdrop or trying to open another editor
  // cannot discard the active unsaved draft.
  const outside={getBoundingClientRect:()=>({x:10,y:10,right:100,bottom:100})};
  await act(()=>edit().props.onClick({currentTarget:outside,target:outside,clientX:0,clientY:0}));
  await act(()=>add().props.onClick());
  assert.equal(input().props.value,'Temporary');
  assert.equal(editor().props.richText.doc.marks[0].italic,true);
  await close();
  assertList();
  assert.equal(list().children.length,0);
  assert.equal(settings.values[key],undefined,'add/cancel performs no write');

  await act(()=>settings.set(key,{...defaultCardFaces,front:[attached],expressionLibrary:[expression]}));
  assert.equal(list().children.length,1);
  assert.equal(list().findAllByProps({'data-card-expression-placement':'grid:front'}).length,0,'manager list is independent of face placement');
  const editExisting=()=>act(()=>ui.root.findByProps({'data-edit-card-expression':expression.id}).props.onClick());
  await editExisting();
  assert.equal(edit().findByType('h2').children[0],messages.contentTemplateEdit);
  assert.equal(input().props.value,expression.name);
  assert.deepEqual(editor().props.richText.doc,expression.richText);
  const menus=edit().findAllByType(FieldMenu);
  assert.equal(menus.find(menu=>menu.props['data-rich-expression-usage']==='').props.value,'both');
  assert.equal(menus.find(menu=>menu.props['data-rich-expression-usage']===undefined).props.value,'selected');
  await act(()=>input().props.onChange({target:{value:'Uncommitted rename'}}));
  await act(()=>editor().props.richText.onChange('changed',undefined));
  await close();
  assertList();
  assert.deepEqual(settings.values[key].expressionLibrary,[expression]);
  assert.deepEqual(settings.values[key].front,[attached]);
  await editExisting();
  assert.equal(input().props.value,expression.name);
  assert.deepEqual(editor().props.richText.doc,expression.richText);
  await act(()=>input().props.onChange({target:{value:'Saved rename'}}));
  await act(()=>edit().findByProps({'data-save-card-expression':''}).props.onClick());
  assertList();
  const saved=settings.values[libraryKey][0];
  assert.equal(saved.id,expression.id);
  assert.equal(saved.name,'Saved rename');
  assert.deepEqual(saved.levelIds,expression.levelIds);
  assert.deepEqual(saved.richText,expression.richText);
  assert.deepEqual(settings.values[key].front,[attached]);
  await openAdd();
  assert.equal(input().props.value,'');
  assert.equal(editor().props.value,'');
  await act(()=>input().props.onChange({target:{value:'New expression'}}));
  await act(()=>editor().props.richText.onChange('{{name}}',undefined));
  await act(()=>edit().findByProps({'data-save-card-expression':''}).props.onClick());
  assertList();
  assert.equal(settings.values[libraryKey].length,2);
  assert.notEqual(settings.values[libraryKey][1].id,expression.id);
  assert.deepEqual(settings.values[key].front,[attached]);
  await act(()=>ui.unmount());
});

test('only table filter settings contain the persisted hierarchy sort control',async()=>{
 let format={density:'default',spacing:'normal',guides:false};
 let ui;
 function Probe({mode}){
  const [outlineFormat,setOutlineFormat]=React.useState(format);
  format=outlineFormat;
  return view({view:mode,outlineFormat,setOutlineFormat},h(ViewFormatDialog,{open:true,mode,section:mode==='table'?'filter':undefined,onClose:noOp}));
 }
 await act(()=>{ui=create(h(Probe,{mode:'table'}));});
 const check=()=>ui.root.findAllByType('input').find(node=>node.props['data-sort-within-tree-setting']==='');
 assert.equal(check().props.checked,false);
 await act(()=>check().props.onChange({target:{checked:true}}));
 assert.equal(format.sortWithinTree,true);
 await act(()=>ui.update(h(Probe,{mode:'tree'})));
 assert.equal(check(),undefined);
 assert.ok(ui.root.findAllByType('input').some(node=>node.props['data-filtered-hierarchy-setting']===''),'unrelated tree setting remains');
 assert.equal(format.sortWithinTree,true);
 await act(()=>ui.update(h(Probe,{mode:'table'})));
 assert.equal(check().props.checked,true);
 await act(()=>check().props.onChange({target:{checked:false}}));
 assert.equal(format.sortWithinTree,false);
 await act(()=>ui.unmount());
});
