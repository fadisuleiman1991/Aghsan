import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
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
        // The test renderer has no DOM portal host. Mount the actual help content inline while exercising native-dialog suspension.
        source: ts.transpileModule(fileName.endsWith('/InfoDialogButton.tsx') ? readFileSync(fileName, 'utf8').replace('import { createPortal } from \"react-dom\";', 'const createPortal = (child: React.ReactNode) => child;') : readFileSync(fileName, 'utf8'), {
          fileName,
          compilerOptions: { target: 99, module: 99, jsx: 4 },
        }).outputText,
        shortCircuit: true,
      };
    }
    return next(url, c);
  },
});
mockMenuDocument();
const { default: FieldMenu } = await import("../src/shared/ui/FieldMenu.tsx");
const withPrompts = await makePromptWrapper();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { WorkspaceContext } = await import('../src/workspace/context.tsx');
const { default: TreeOpsDialog } = await import('../src/features/tree-editor/components/tree-settings/TreeOpsDialog.tsx');
const { baseTypes } = await import('../src/domain/trees/model.ts');
const { translateText } = await import('../src/shared/i18n/i18n.ts');
const tree = {
  id: 'existing', type: 'content', folder: null, owner: 'owner', visibility: 'private',
  name: 'Existing tree', version: 3, nodes: [{ id: 'kept' }], propertyDefinitions: [{ id: 'same' }],
};

test('tree type can be staged without modifying nodes only for an ordinary tree owner', async () => {
  let converted, dirty, renderer;
  const menu = (owned, value = tree, busy = false, settingsReady=true) => React.createElement(
    WorkspaceContext.Provider,
    { value: {
      modal: 'treeOps', tree: value, owned, busy, types: baseTypes, folders: [],preferences:{ready:settingsReady,owner:null,values:{}},
      activeType: baseTypes[0], typeName: (t) => translateText(t.name, 'en'),
      $tr: (text) => translateText(text, 'en'),
      setTree: (next) => { converted = next; },
      setDirty: (next) => { dirty = next; },
    } },
    React.createElement(TreeOpsDialog),
  );
  const field = { 'aria-label': 'Tree type' };
  await act(async () => { renderer = create(withPrompts(menu(true))); });
  const control = renderer.root.findAllByType(FieldMenu).find(node => node.props["aria-label"] === field["aria-label"]);
  assert.equal(control.props.value, 'content');
  await act(async () => control.props.onValueChange('missing'));
  assert.equal(converted, undefined);
  await act(async () => control.props.onValueChange('quiz'));
  assert.equal(converted,undefined,'choosing a type only opens the review');
  const review=()=>renderer.root.findByProps({'data-tree-type-change-preview':''});
  const confirm=()=>review().findAllByType('button').find(node=>node.props['data-tree-type-change-confirm']==='');
  const cancel=()=>review().findAllByType('button').find(node=>node.props['data-tree-type-change-cancel']==='');
  assert.equal(control.props.value,'content');
  await act(async()=>renderer.update(withPrompts(menu(true,tree,false,false))));
  assert.equal(confirm().props.disabled,true,"direct conversion waits for expression impact settings");
  assert.equal(review().findAllByType('button').find(node=>node.props['data-tree-type-change-copy']==='').props.disabled,false);
  await act(async()=>confirm().props.onClick());assert.equal(converted,undefined);
  await act(async()=>renderer.update(withPrompts(menu(true))));
  await act(async()=>cancel().props.onClick());
  assert.equal(renderer.root.findAllByProps({'data-tree-type-change-preview':''}).length,0);
  await act(async()=>control.props.onValueChange('quiz'));
  const staleHandler=confirm().props.onClick;
  const changed={...tree,version:4};
  await act(async()=>renderer.update(withPrompts(menu(true,changed))));
  assert.equal(confirm().props.disabled,true);
  await act(async()=>staleHandler());
  assert.equal(converted,undefined,'review is stale after source changes');
  await act(async()=>cancel().props.onClick());
  await act(async()=>renderer.update(withPrompts(menu(true))));
  await act(async()=>renderer.root.findAllByType(FieldMenu).find(node=>node.props["aria-label"]==="Tree type").props.onValueChange('quiz'));
  await act(async()=>confirm().props.onClick());
  assert.deepEqual(converted, { ...tree, type: 'quiz' });
  assert.equal(dirty, true);
  await act(async () => renderer.update(withPrompts(menu(true, converted, true))));
  assert.equal(renderer.root.findAllByType(FieldMenu).find(node => node.props["aria-label"] === field["aria-label"]).props.disabled, true);
  await act(async () => renderer.update(withPrompts(menu(false))));
  assert.equal(renderer.root.findAllByProps(field).length, 0);
  await act(async () => renderer.update(withPrompts(menu(true, { ...tree, id: 'meta_owner' }))));
  assert.equal(renderer.root.findAllByProps(field).length, 0);
  await act(async () => renderer.unmount());
});

test('new trees omit the retired Properties type, while legacy trees and custom types keep their identity', async () => {
  const { default: TreeDialog } = await import('../src/features/tree-editor/components/tree-settings/TreeDialog.tsx');
  const { selectableTreeTypes } = await import('../src/domain/trees/model.ts');
  const custom = { id: 'my-inventory', name: 'Inventory', semantics: 'properties' };
  const types = [...baseTypes, custom];
  const expected = ['content', 'tasks', 'quiz', 'knowledge', 'stem', 'my-inventory'];
  assert.deepEqual(selectableTreeTypes(types).map(t => t.id), expected);
  assert.deepEqual(selectableTreeTypes(types, 'properties').map(t => t.id),
    ['content', 'tasks', 'quiz', 'knowledge', 'properties', 'stem', 'my-inventory']);
  assert.ok(baseTypes.some(t => t.id === 'properties'));
  let renderer;
  await act(async () => {
    renderer = create(React.createElement(WorkspaceContext.Provider, { value: {
      modal: 'tree', newTree: { name: '', type: 'content', folder: '' }, types,
      folders: [], $tr: (text) => translateText(text, 'en'),
      typeName: (t) => translateText(t.name, 'en'),
    } }, React.createElement(TreeDialog)));
  });
  assert.deepEqual(optionsOf(renderer.root.findAllByType(FieldMenu).find(s => s.props.value === 'content')), expected);
  await act(async () => renderer.unmount());
});

test('the information dialog opens with an overview and downloads the matching guide in Arabic, English and German', async () => {
  const { default: HelpDialog } = await import('../src/workspace/components/HelpDialog.tsx');
  const { messages } = await import('../src/shared/i18n/translations.ts');
  const render = (language, modal = 'help') => React.createElement(WorkspaceContext.Provider, {
    value: { modal, language, $tr: (text) => translateText(text, language) },
  }, React.createElement(HelpDialog));
  let renderer;
  await act(async () => { renderer = create(render('ar')); });
  for (const language of ['ar', 'en', 'de']) {
    await act(async () => renderer.update(render(language)));
    assert.equal(renderer.root.findAllByProps({className:"help-intro"}).length,0,"intro belongs to the dedicated advantages dialog");
    assert.equal(renderer.root.findAllByType('section').length,0);
    assert.equal(renderer.root.findAllByType('a').length,1,"Help includes its matching guide");
    const link = renderer.root.findByType('a');
    const pdf = `Aghsan-User-Guide-${language.toUpperCase()}.pdf`;
    assert.equal(link.props.href, `/guides/${pdf}`);
    assert.equal(link.props.download, pdf);
    assert.match(link.props.className, /\bprimary\b/);
    assert.ok(link.children.includes(translateText(messages.downloadUserGuide, language)));
    assert.equal(readFileSync(new URL(`../docs/user-guide/${pdf}`, import.meta.url)).subarray(0, 5).toString(), '%PDF-');
    await act(()=>renderer.update(render(language,"helpFeatures")));
    assert.equal(renderer.root.findByProps({className:"help-intro"}).children.join(""),translateText(messages.aboutAghsanIntro,language));
    assert.equal(renderer.root.findByProps({className:"help-intro"}).parent.props.className,"help help-advantages");
    assert.ok(!/قسّم|واعرض|Break each|Gliedere Themen/.test(translateText(messages.aboutAghsanIntro,language)),"intro describes Aghsan rather than instructing the reader");

    assert.deepEqual(renderer.root.findAllByType('h3').map(h => h.children.join('')), [messages.aboutOrganize, messages.aboutViews, messages.aboutSearchTools, messages.aboutSharing, messages.aboutGeneral, messages.aboutSecurity, messages.aboutTechnology].map(heading => translateText(heading, language)));
    const advantage=renderer.root.findAllByType('strong').find(strong=>strong.children.join('')===translateText(messages.aboutKeyAdvantageLabel,language));
    assert.ok(advantage,"only the central advantage label is bold");
    assert.equal(advantage.parent.type,"li","the central advantage is in the existing feature list");
    assert.equal(advantage.parent.parent.type,"ul");
    assert.equal(advantage.parent.children.slice(1).join("").trim(),translateText(messages.aboutKeyAdvantage,language),"the explanatory sentence is plain text");
    assert.equal(advantage.parent.parent.parent.findByType("h3").children.join(""),translateText(messages.aboutGeneral,language));
    for (const format of ["PDF","Excel","JSON"]) assert.ok(translateText(messages.aboutFormats,language).includes(format));
    assert.ok(!/أعدت تشغيلها|I reran|erneut ausgeführt/.test(translateText(messages.aboutQualityAudit,language)));
    assert.equal(renderer.root.findAllByProps({className:"help-key-advantage"}).length,0);
    for (const feature of [messages.aboutTreeHierarchy, messages.aboutCustomTreeTypes, messages.aboutTypedProperties, messages.aboutMultiValueProperties, messages.aboutTreeStructure, messages.aboutFourViews, messages.aboutCardFaces, messages.aboutPropertyDisplay, messages.aboutViewFormatting, messages.aboutCardStudio, messages.aboutSavedViewSettings, messages.aboutDirectAdvancedSearch, messages.aboutTypedFilters, messages.aboutMultiPropertySort, messages.aboutExpressions, messages.aboutFindReplace, messages.aboutEditingReplace, messages.aboutFormats, messages.aboutImportModes, messages.aboutBulkAttachments, messages.aboutAppSettings, messages.aboutImportIntegrity, messages.aboutSharingModes, messages.aboutLanguages, messages.aboutResponsive, messages.aboutTreeTypes, messages.aboutAccessControl, messages.aboutPermissionGroups, messages.aboutServerAuthorization, messages.aboutPasswordSecurity, messages.aboutSessionSecurity, messages.aboutSecureRequests, messages.aboutRecoveryLinks, messages.aboutDataIntegrity, messages.aboutVersionProtection, messages.aboutBackupsSecurity, messages.aboutActivityLog, messages.aboutQualityAudit, messages.aboutTestCoverage, messages.aboutArchitecture, messages.aboutLayerSeparation, messages.aboutStack, messages.aboutLargeTrees, messages.aboutInteroperability])
      assert.ok(renderer.root.findAllByType('li').some(li => li.children.join('') === translateText(feature, language)));

  }
  const {InformationMenuActions,informationChoices}=await import('../src/workspace/components/HelpDialog.tsx');
  const {resolveWorkspaceDialog}=await import('../src/workspace/workspace-dialogs.ts');
  for(const language of ["ar","en","de"]){
    let selected;
    const draw=element=>React.createElement(WorkspaceContext.Provider,{value:{$tr:text=>translateText(text,language),language}},element);
    await act(()=>renderer.update(draw(React.createElement(InformationMenuActions,{onChoose:route=>{selected=route;}}))));
    const buttons=renderer.root.findAllByType("button");
    assert.deepEqual(buttons.map(b=>b.props["data-information-choice"]),["helpFeatures","helpUses","helpDownload","help"]);
    assert.deepEqual(buttons.map(b=>b.findByType("span").children.join("")),informationChoices.map(c=>translateText(c.title,language)));
    for(let i=0;i<buttons.length;i++){
      await act(()=>buttons[i].props.onClick());
      assert.equal(selected,informationChoices[i].route);
    }
    for(const choice of informationChoices){
      assert.equal(resolveWorkspaceDialog(choice.route,{user:null,authMode:"login"}).title,choice.title);
    }
    await act(()=>renderer.update(render(language,"helpFeatures")));
    assert.equal(renderer.root.findByProps({className:"help-intro"}).children.join(""),translateText(messages.aboutAghsanIntro,language));
    assert.equal(renderer.root.findAllByType("section").length,7);
    assert.equal(renderer.root.findAllByType("li").length,45);
    await act(()=>renderer.update(render(language,"helpUses")));
    assert.equal(renderer.root.findAllByType("section").length,10);
    assert.ok(renderer.root.findAllByType("p").some(p=>p.children.join("")===translateText(messages.aboutUseTradeExamples,language)));
    assert.ok(renderer.root.findAllByType("p").some(p=>p.children.join("")===translateText(messages.aboutUseCommunityExamples,language)));
    await act(()=>renderer.update(React.createElement(WorkspaceContext.Provider,{value:{modal:"helpDownload",language,$tr:text=>translateText(text,language)}},React.createElement(HelpDialog))));
    assert.equal(renderer.root.findAllByType("section").length,3);
    assert.ok(renderer.root.findAllByType("p").some(p=>p.children.join("")===translateText(messages.aboutDownloadIntro,language)));
    const {MainVideoButton}=await import('../src/workspace/components/HelpDialog.tsx');
    const {default:Dialog}=await import('../src/shared/ui/Dialog.tsx');
    const {promoVariantForAccount,promoVideoFilename,growthVideoFilename,otherPromoVariant}=await import('../src/workspace/promo-video.ts');
    const accountFor=variant=>Array.from({length:50},(_,i)=>"account-"+i).find(id=>promoVariantForAccount(id)===variant);
    const oldWindow=globalThis.window;
    try{
      for (const [wide,format] of [[false,"mobile"],[true,"desktop"]]){
        const filenameFor=variant=>variant==="growth"?growthVideoFilename(language,format):promoVideoFilename(language,format);
        for(const [entry,variant,audience] of [
          ["menu","overview",""], ["menu","growth",""],
          ["header","overview",""], ["header","growth",""],
          ["header","overview","?audience=business"], ["header","growth","?audience=personal"],
        ]){
          globalThis.window={navigator:{userAgent:"desktop",platform:"Linux",maxTouchPoints:0},matchMedia:()=>({matches:wide}),location:{search:audience},addEventListener(){},removeEventListener(){}};
          const filename=filenameFor(variant);
          const cls=entry==="menu"?`promo-${variant}-button`:"promo-video-button";
          const component=entry==="menu"?React.createElement(HelpDialog):React.createElement(MainVideoButton);
          const user=entry==="header"?{id:accountFor(audience?otherPromoVariant(variant):variant)}:null;
          await act(()=>renderer.update(React.createElement(WorkspaceContext.Provider,{value:{modal:"helpDownload",language,user,$tr:text=>translateText(text,language)}},component)));
          assert.equal(renderer.root.findAllByType(FieldMenu).filter(p=>["promoLanguage","promoFormat"].includes(p.props.name)).length,0,"no manual video selectors");
          assert.equal(renderer.root.findAllByProps({"data-promo-download":""}).length,0,"download only in the player");
          if(entry==="menu")for(const name of ["overview","growth"]) assert.ok(renderer.root.findAllByType("button").some(b=>b.props.className?.includes(`promo-${name}-button`)),"both videos remain available in the Download menu");
          const open=renderer.root.findAllByType("button").find(b=>b.props.className?.includes(cls));
          assert.ok(open);
          await act(()=>open.props.onClick({currentTarget:{ownerDocument:{body:{}},closest:()=>null}}));
          const player=renderer.root.findByType("video");
          assert.equal(player.props.src,`/videos/${filename}`);
          assert.equal(player.props.autoPlay,true);
          assert.equal(player.props.controls,true);
          const link=renderer.root.findByProps({"data-promo-download":""});
          assert.equal(link.props.href,player.props.src);
          assert.equal(link.props.download,filename);
          assert.ok(link.children.includes(translateText(messages.aboutPromoDownload,language)));
          const dialog=renderer.root.findByType(Dialog);
          assert.equal(dialog.props.className,"modal wide promo-video-dialog");
          assert.equal(renderer.root.findAllByProps({"data-promo-next":""}).length,0,"next only after the first video ends");
          await act(()=>player.props.onEnded());
          if(entry==="header"){
            const next=renderer.root.findAllByType("button").find(b=>b.props["data-promo-next"]==="");
            assert.ok(next);
            await act(()=>next.props.onClick());
            const nextVariant=otherPromoVariant(variant),nextFile=filenameFor(nextVariant);
            assert.equal(renderer.root.findByType("video").props.src,`/videos/${nextFile}`);
            assert.equal(renderer.root.findByProps({"data-promo-download":""}).props.download,nextFile);
            assert.equal(renderer.root.findByType(Dialog).props.title,translateText(nextVariant==="growth"?messages.aboutGrowthVideo:messages.aboutPromoVideo,language));
            await act(()=>renderer.root.findByType("video").props.onEnded());
            assert.equal(renderer.root.findAllByProps({"data-promo-next":""}).length,0,"no video loop after second clip");
          }else assert.equal(renderer.root.findAllByProps({"data-promo-next":""}).length,0);
          await act(()=>renderer.root.findByType(Dialog).props.onCloseRequest());
          assert.equal(renderer.root.findAllByType("video").length,0);
          if(entry==="header"){
            await act(()=>open.props.onClick({currentTarget:{ownerDocument:{body:{}},closest:()=>null}}));
            assert.equal(renderer.root.findByType("video").props.src,`/videos/${filename}`,"reopening retains the audience cohort");
            assert.equal(renderer.root.findAllByProps({"data-promo-next":""}).length,0);
            await act(()=>renderer.root.findByType(Dialog).props.onCloseRequest());
          }
        }
      }
    }finally{await act(()=>renderer.update(null));globalThis.window=oldWindow;}
  }
  // An anonymous visitor keeps the first random assignment even across remounts.
  const {MainVideoButton}=await import('../src/workspace/components/HelpDialog.tsx');
  const {default:Dialog}=await import('../src/shared/ui/Dialog.tsx');
  const priorWindow=globalThis.window,priorStorage=globalThis.localStorage,priorRandom=Math.random;
  const disk=new Map();
  try{
    globalThis.window={navigator:{userAgent:"desktop",platform:"Linux",maxTouchPoints:0},matchMedia:()=>({matches:false}),location:{search:""},addEventListener(){},removeEventListener(){}};
    globalThis.localStorage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
    const drawGuest=()=>React.createElement(WorkspaceContext.Provider,{value:{user:null,language:"en",$tr:text=>translateText(text,"en")}},React.createElement(MainVideoButton));
    Math.random=()=>0.1;
    await act(()=>renderer.update(drawGuest()));
    const clickGuest=()=>renderer.root.findAllByType("button").find(b=>b.props.className?.includes("promo-video-button")).props.onClick({currentTarget:{ownerDocument:{body:{}},closest:()=>null}});
    await act(()=>clickGuest());
    assert.equal(renderer.root.findByType("video").props.src,"/videos/Aghsan-Promo-EN.mp4");
    assert.equal(JSON.parse(disk.get("aghsan-device")).promoFirstVariant,"overview");
    await act(()=>renderer.root.findByType(Dialog).props.onCloseRequest());
    await act(()=>renderer.update(null));
    Math.random=()=>0.9;
    await act(()=>renderer.update(drawGuest()));
    await act(()=>clickGuest());
    assert.equal(renderer.root.findByType("video").props.src,"/videos/Aghsan-Promo-EN.mp4","guest cohort persists after remount");
    await act(()=>renderer.root.findByType(Dialog).props.onCloseRequest());
    await act(()=>renderer.update(null));
  }finally{globalThis.window=priorWindow;globalThis.localStorage=priorStorage;Math.random=priorRandom;}
  await act(async () => renderer.update(render('de', 'tree')));
  assert.equal(renderer.toJSON(), null);
  await act(async () => renderer.unmount());
});

test('general help keeps a fixed topic order independent of the screen and searches in all interface languages', async () => {
  const { default: HelpDialog } = await import('../src/workspace/components/HelpDialog.tsx');
  const { messages } = await import('../src/shared/i18n/translations.ts');
  for (const [language, term] of [['ar', 'الصَّلاحيَّات'], ['en', 'permission'], ['de', 'berechtigung']]) {
    let renderer;
    await act(async () => { renderer = create(React.createElement(WorkspaceContext.Provider, {
      value: { modal: 'help', tree, view: 'grid', language, $tr: text => translateText(text, language) },
    }, React.createElement(HelpDialog))); });
    const articles = () => renderer.root.findAllByProps({ className: 'help-article' });
    assert.equal(articles().length, 11);
    assert.equal(articles()[0].props['data-help-topic'], 'start');
    const order=articles().map(article=>article.props['data-help-topic']);
    assert.equal(renderer.root.findAllByProps({ className: 'help-recommendation' }).length,0);
    await act(async () => renderer.update(React.createElement(WorkspaceContext.Provider,{value:{modal:'help',tree,view:'slides',language,$tr:text=>translateText(text,language)}},React.createElement(HelpDialog))));
    assert.deepEqual(articles().map(article=>article.props['data-help-topic']),order);
    assert.equal(articles()[0].findByProps({ className: 'help-article-toggle' }).props['aria-expanded'], true);
    assert.match(articles()[0].findByProps({ className: 'help-article-body' }).findAllByType('p')[0].children.join(''), /./);
    const search = () => renderer.root.findByProps({ className: 'library-search' });
    const input = () => search().findByType('input');
    assert.equal(input().props['aria-label'], translateText(messages.helpSearchArticles, language));
    assert.equal(input().props.placeholder, translateText(messages.helpSearchArticles, language));
    assert.equal(input().props['aria-controls'], renderer.root.findByProps({className: 'help-article-list'}).props.id);
    assert.equal(search().findByProps({className: 'library-search-icon'}).props['aria-hidden'], 'true');
    await act(async () => input().props.onChange({ target: { value: term } }));
    assert.equal(articles().some(article => article.props['data-help-topic'] === 'permissions'), true);
    assert.equal(articles().some(article => article.props['data-help-topic'] === 'cards'), false);
    const permissions = articles().find(article => article.props['data-help-topic'] === 'permissions');
    assert.equal(permissions.findByProps({ className: 'help-article-body' }).props.hidden, false);
    await act(async () => input().props.onChange({ target: { value: 'no-possible-article-123' } }));
    assert.equal(articles().length, 0);
    assert.equal(renderer.root.findByProps({ role: 'status' }).children.join(''), translateText(messages.helpNoArticles, language));
    const clear = search().findByProps({className: 'library-search-clear'});
    assert.equal(clear.props['aria-label'], translateText(messages.helpClearSearch, language));
    assert.equal(clear.props.title, translateText(messages.helpClearSearch, language));
    await act(async () => clear.props.onClick());
    assert.equal(input().props.value, '');
    assert.equal(articles().length, 11);
    const properties = articles().find(article => article.props['data-help-topic'] === 'properties');
    await act(async () => properties.findByProps({ className: 'help-article-toggle' }).props.onClick());
    assert.equal(properties.findByProps({ className: 'help-article-body' }).props.hidden, false);
    assert.equal(articles()[0].findByProps({ className: 'help-article-body' }).props.hidden, true);
    await act(async () => renderer.unmount());
  }
});

test('contextual help suspends its caller without replacing the form or discarding unsaved changes', async () => {
  const { ContextHelpButton } = await import('../src/workspace/components/DialogHelp.tsx');
  const { default: Dialog } = await import('../src/shared/ui/Dialog.tsx');
  const doc = { activeElement: null, body: {}, addEventListener() {}, removeEventListener() {} };
  const nativeDialog = () => ({ ownerDocument: doc, open: false, isConnected: true, querySelector() { return null; }, contains() { return false; }, showModal() { this.open = true; }, close() { this.open = false; } });
  const caller = nativeDialog(), help = nativeDialog();
  function Probe() {
    const [draft, setDraft] = React.useState('initial');
    return React.createElement(WorkspaceContext.Provider, { value: { language: 'en', $tr: text => translateText(text, 'en') } },
      React.createElement(Dialog, { open: true, title: 'Edit template', headingActions: React.createElement(ContextHelpButton, { topic: 'cardExpressions' }) },
        React.createElement('input', { 'aria-label': 'Template text', value: draft, onChange: event => setDraft(event.target.value) })));
  }
  let renderer;
  await act(async () => { renderer = create(React.createElement(Probe), { createNodeMock: element => element.type === 'dialog' ? (element.props.className.includes('transfer-info-dialog') ? help : caller) : null }); });
  try {
    const field = () => renderer.root.findByProps({ 'aria-label': 'Template text' });
    assert.equal(caller.open, true);
    await act(async () => field().props.onChange({ target: { value: 'unsaved draft' } }));
    const button = renderer.root.findByProps({ className: 'icon-button transfer-info-button' });
    const trigger = { ownerDocument: doc, closest: selector => selector === 'dialog[open]' ? caller : null };
    await act(async () => button.props.onClick({ currentTarget: trigger }));
    assert.equal(caller.open, false);
    assert.equal(help.open, true);
    assert.equal(renderer.root.findByProps({ className: 'dialog-context-help' }).props['data-dialog-help-topic'], 'cardExpressions');
    assert.equal(renderer.root.findAllByProps({ className: 'help-article' }).length,0);
    assert.equal(renderer.root.findAllByProps({ className: 'help-guide-link' }).length,0);
    assert.equal(renderer.root.findAllByType('input').length,1); // caller draft, no general search
    const helpDialog = renderer.root.findByProps({ className: 'app-dialog transfer-info-dialog' });
    await act(async () => helpDialog.findByProps({ className: 'icon-button dialog-close' }).props.onClick());
    assert.equal(help.open, false);
    assert.equal(caller.open, true);
    assert.equal(field().props.value, 'unsaved draft');
  } finally { await act(async () => renderer.unmount()); }
});

test('account settings and people information stay in the standard header dialog in all interface languages', async () => {
  const { AccountInformation, CommunityInformation } = await import('../src/features/accounts/components/AccountInformation.tsx');
  const { default: Dialog } = await import('../src/shared/ui/Dialog.tsx');
  const { messages } = await import('../src/shared/i18n/translations.ts');
  const doc = { activeElement: null, body: {}, addEventListener() {}, removeEventListener() {} };
  const nativeDialog = () => ({ ownerDocument: doc, open: false, isConnected: true, querySelector() { return null; }, contains() { return false; }, showModal() { this.open = true; }, close() { this.open = false; } });
  for(const language of ['ar', 'en', 'de']) for (const [Info, titleKey, details] of [
    [AccountInformation, messages.accountSettingsInformation, [messages.dialogHelpAccountSteps, messages.dialogHelpAccountNote, messages.accountPhotoSaveHelp, messages.accountUsernameHelp, messages.communityVisibilityHelp, messages.communityPrivateLink]],
    [CommunityInformation, messages.communityInformation, [messages.dialogHelpCommunitySteps, messages.dialogHelpCommunityNote, messages.communityPrivateLink]],
  ]) {
    const caller = nativeDialog(), information = nativeDialog();
    const tr = text => translateText(text, language);
    function Probe() {
      const [draft, setDraft] = React.useState('initial');
      return React.createElement(WorkspaceContext.Provider, { value: { language, $tr: tr, user: { id: 'example-user', role: 'user' }, busy: false } },
        React.createElement(Dialog, { open: true, title: 'Caller', headingActions: React.createElement(Info) },
          React.createElement('input', { 'aria-label': 'Draft', value: draft, onChange: event => setDraft(event.target.value) })));
    }
    let renderer;
    await act(async () => { renderer = create(React.createElement(Probe), { createNodeMock: element => element.type === 'dialog' ? (element.props.className.includes('transfer-info-dialog') ? information : caller) : null }); });
    try {
      const field = () => renderer.root.findByProps({ 'aria-label': 'Draft' });
      const button = renderer.root.findByProps({ className: 'icon-button transfer-info-button' });
      assert.equal(button.props['aria-label'], tr(titleKey));
      assert.equal(button.props.title, tr(titleKey));
      assert.equal(button.props['aria-haspopup'], 'dialog');
      assert.equal(button.props.type, 'button');
      assert.equal(renderer.root.findAllByType('p').length, 0);
      assert.equal(caller.open, true);
      await act(async () => field().props.onChange({ target: { value: 'unsaved draft' } }));
      const trigger = { ownerDocument: doc, closest: selector => selector === 'dialog[open]' ? caller : null };
      await act(async () => button.props.onClick({ currentTarget: trigger }));
      assert.equal(caller.open, false); assert.equal(information.open, true);
      const infoDialog = renderer.root.findByProps({ className: 'app-dialog transfer-info-dialog' });
      assert.equal(infoDialog.findByType('h2').children.join(''), tr(titleKey));
      const paragraphs = infoDialog.findAllByType('p').map(p => p.children.join(''));
      assert.deepEqual(paragraphs, details.map(tr));
      await act(async () => infoDialog.findByProps({ className: 'icon-button dialog-close' }).props.onClick());
      assert.equal(information.open, false); assert.equal(caller.open, true);
      assert.equal(field().props.value, 'unsaved draft');
      assert.equal(renderer.root.findAllByType('p').length, 0);
    } finally { await act(async () => renderer.unmount()); }
  }
});

test('dialog context is precise across create/edit, transfer modes and view formatting; generic help remains independent', async () => {
  const { workspaceDialogHelpTopic, viewFormatHelpTopic, dialogHelpTopics, dialogHelpInformation } = await import('../src/workspace/dialog-help-topics.ts');
  const { DialogHelpContent } = await import('../src/workspace/components/DialogHelp.tsx');
  assert.equal(workspaceDialogHelpTopic({modal:'node'}),'newNode');
  assert.equal(workspaceDialogHelpTopic({modal:'node',editId:'node'}),'editNode');
  assert.equal(workspaceDialogHelpTopic({modal:'node',propertySource:{}}),'propertyNode');
  assert.equal(workspaceDialogHelpTopic({modal:'import'}),'importData');
  assert.equal(workspaceDialogHelpTopic({modal:'importPreview'}),'importPreview');
  assert.equal(workspaceDialogHelpTopic({modal:'importArchivePreview'}),'importArchive');
  assert.equal(workspaceDialogHelpTopic({modal:'export'}),'exportTree');
  assert.equal(workspaceDialogHelpTopic({modal:'exportLibraryAll'}),'exportLibrary');
  assert.equal(workspaceDialogHelpTopic({modal:'confirmLogout'}),undefined);
  assert.equal(workspaceDialogHelpTopic({modal:'help'}),undefined);
  assert.deepEqual(['size','categories','order','filter'].map(mode=>viewFormatHelpTopic('table',mode)),['tableSize','tableVisibility','tableOrder','tableFilter']);
  assert.equal(viewFormatHelpTopic('grid','front','visibility'),'cardVisibility');
  assert.equal(viewFormatHelpTopic('slides','back','order'),'cardOrder');
  const selected=['newNode','editNode','importPreview','exportTree','cardStyle','cardVisibility','treePermissions','account','columnFilter'];
  for(const language of ['ar','en','de']){
    const rendered=new Set();
    for(const topic of selected){
      const tr=text=>translateText(text,language);let renderer;
      await act(async()=>{renderer=create(React.createElement(WorkspaceContext.Provider,{value:{$tr:tr,language}},React.createElement(DialogHelpContent,{topic})));});
      const paragraphs=renderer.root.findAllByType('p').map(p=>p.children.join(''));
      assert.deepEqual(paragraphs,[...dialogHelpTopics[topic].lines,...(dialogHelpInformation[topic]??[])].map(tr));
      assert.equal(renderer.root.findAllByType('input').length,0);
      assert.equal(renderer.root.findAllByType('a').length,0);
      rendered.add(paragraphs.join(''));
      await act(async()=>renderer.unmount());
    }
    assert.equal(rendered.size,selected.length,'each context offers different practical text');
  }
});

test('real transfer information merges exact format instructions and context guide into one opening', async()=>{
  const {default:TransferInfo}=await import('../src/features/export/components/TransferInfo.tsx');
  const {messages}=await import('../src/shared/i18n/translations.ts');
  const ownerDocument={body:{},activeElement:null,addEventListener(){},removeEventListener(){}};
  for(const [modal,kind,archive,topic,retained] of [
    ['export','export',false,'exportTree',messages.exportTreeZipHelp],
    ['exportLibraryAll','export',true,'exportLibrary',messages.exportLibraryZipHelp],
    ['importPreview','import',false,'importPreview',messages.mapNameParentAndPropertyFieldsThen],
    ['importArchivePreview','import',true,'importArchive',messages.libraryArchiveImportHint],
  ]){
    let renderer;const tr=x=>translateText(x,'en');
    await act(async()=>{renderer=create(React.createElement(WorkspaceContext.Provider,{value:{modal,$tr:tr}},React.createElement(TransferInfo,{kind,archive,importWarnings:kind==='import'?[messages.duplicatePropertyValues]:[]})));});
    const buttons=renderer.root.findAllByProps({className:'icon-button transfer-info-button'});
    assert.equal(buttons.length,1);
    await act(async()=>buttons[0].props.onClick({currentTarget:{ownerDocument,closest:()=>null}}));
    assert.equal(renderer.root.findByProps({className:'dialog-context-help'}).props['data-dialog-help-topic'],topic);
    assert.ok([...renderer.root.findAllByType('p'),...renderer.root.findAllByType('li')].some(item=>item.children.join('')===tr(retained)));
    assert.equal(renderer.root.findAllByProps({className:'help-article'}).length,0);
    await act(async()=>renderer.unmount());
  }
});

test('the guide uses Android Downloads when supported and keeps the older file-picker fallback', async () => {
  const { default: HelpDialog } = await import('../src/workspace/components/HelpDialog.tsx');
  const originals = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch };
  const createObjectURL = URL.createObjectURL;
  let renderer, saved, requested, prevented = false;
  try {
    globalThis.window = { NativeFiles: {} };
    globalThis.document = {
      createElement: () => ({ click() { saved = { href: this.href, name: this.download }; }, remove() {} }),
      body: { appendChild() {} },
    };
    URL.createObjectURL = (blob) => {
      assert.equal(blob.type, 'application/pdf');
      return 'blob:https://aghsan.test/guide';
    };
    globalThis.fetch = async (url) => {
      requested = url;
      return new Response('%PDF-test');
    };
    await act(async () => { renderer = create(React.createElement(WorkspaceContext.Provider, {
      value: { modal: 'help', language: 'de', $tr: (text) => translateText(text, 'de') },
    }, React.createElement(HelpDialog))); });
    const timer = globalThis.setTimeout;
    globalThis.setTimeout = (cb, ms, ...args) => {
      const pending = timer(cb, ms, ...args);
      if (ms === 20000) pending.unref();
      return pending;
    };
    try {
      await act(async () => renderer.root.findByType('a').props.onClick({ preventDefault() { prevented = true; } }));
    } finally {
      globalThis.setTimeout = timer;
    }
    assert.equal(prevented, true);
    assert.equal(requested, '/guides/Aghsan-User-Guide-DE.pdf');
    assert.deepEqual(saved, { href: 'blob:https://aghsan.test/guide', name: 'Aghsan-User-Guide-DE.pdf' });
    globalThis.fetch = async () => new Response('<html>Not a PDF</html>');
    saved = null;
    await act(async () => renderer.root.findByType('a').props.onClick({ preventDefault() {} }));
    assert.equal(saved, null);
    assert.match(renderer.root.findByProps({ role: 'alert' }).children.join(''), /Versuch es erneut/);
    globalThis.fetch = async () => assert.fail('native direct download must not use the legacy picker');
    let nativeLanguage;
    globalThis.window.aghsanDownloadGuide = (language) => {
      nativeLanguage = language;
      return true;
    };
    await act(async () => renderer.root.findByType('a').props.onClick({ preventDefault() {} }));
    assert.equal(nativeLanguage, 'DE');
    assert.equal(renderer.root.findAllByProps({ role: 'alert' }).length, 0);
    globalThis.window.aghsanDownloadGuide = () => false;
    await act(async () => renderer.root.findByType('a').props.onClick({ preventDefault() {} }));
    assert.match(renderer.root.findByProps({ role: 'alert' }).children.join(''), /Versuch es erneut/);
  } finally {
    if (renderer) await act(async () => renderer.unmount());
    Object.assign(globalThis, originals);
    URL.createObjectURL = createObjectURL;
  }
});

test("type change impact distinguishes retained schema, suspended behavior and type-scoped expression dependencies",async()=>{
 const {previewTypeChange}=await import("../src/domain/trees/type-change-impact.ts");
 const {defaultCardFaces}=await import("../src/domain/trees/card-faces.ts");
 const size={id:"size",name:"Inventory size",type:"number",children:[],options:[]};
 const targetField={id:"target-score",name:"Target score",type:"number",children:[],options:[]};
 const source={...tree,type:"inventory",nodes:[{id:"node",kind:"item",props:[{id:"size",name:size.name,value:"12",children:[]}]}],propertyDefinitions:[size],
   taskStages:{before:[{id:"stage",name:"Prepare"}],after:[],labels:{done:"Ready"}}};
 const types=[...baseTypes,{id:"inventory",semantics:"tasks",propertyDefinitions:[size]},{id:"assess",semantics:"quiz",propertyDefinitions:[targetField]}];
 const values={
   "account:richExpressions":[{id:"type-only",name:"Inventory card",scope:"general",treeTypeId:"inventory",expression:"{{status}}"}, {id:"common",name:"Common card",scope:"general",expression:"{{name}}"}, {id:"other",name:"Unrelated",scope:"general",treeTypeId:"other",expression:"{{name}}"}],
   "tree:existing:richExpressions":[{id:"snapshot",name:"Inventory snapshot",scope:"private",sourceTreeTypeId:"inventory",expression:"{{status}}"}, {id:"derived",name:"Dependent private",scope:"private",expression:"{{rich:type-only}}"}],
   "tree:existing:logicExpressions":[{name:"Progress",expression:'{{status}} = "done"'},{name:"Nested",expression:"{{Progress}}"}],
   "tree:existing:cardFaces":{...defaultCardFaces,front:[{key:"card-expr:derived",showName:true,expression:""}]},
   "tree:existing:export":{expressionIds:["type-only"]},
   "tree:existing:views":[{name:"Task view",searchOptions:{logic:{expressions:[{name:"Progress",expression:'{{status}} = "done"'}],result:"{{Progress}}"}}}],
 };
 const filter={filters:{status:{}},sort:{key:"name",pinned:[{key:"status"}]},searchOptions:{field:"status",logic:{expressions:[{name:"Progress",expression:'{{status}} = "done"'}],result:"{{Progress}}"}}};
 const impact=previewTypeChange(source,types,"assess",{values,filter,task:{entries:[{nodeId:"node",assigneeId:"owner"}],types:[{id:"x"}]}});
 assert.equal(impact.lostBehavior,"tasks");assert.deepEqual(impact.unavailableFields,["status","taskAssignee"]);
 assert.deepEqual(impact.retainedTypeProperties,[{name:"Inventory size",populatedNodes:1}]);
 assert.deepEqual(impact.missingTargetDefaults,["Target score"]);
 assert.equal(impact.taskStageCount,2);assert.equal(impact.collaborationAssignments,1);
 assert.deepEqual(impact.clearedSessionRules,["filter","sort","search"]);
 const unavailable=impact.unavailableExpressions.map(item=>item.kind+":"+item.name);
 for(const key of ["general:Inventory card","private:Inventory snapshot","private:Dependent private","logic:Progress","logic:Nested","card:","export:","view:Task view","activeFilter:"])assert.ok(unavailable.includes(key),key);
 assert.ok(!unavailable.some(x=>x.includes("Unrelated")||x.includes("Common card")));
 assert.equal(source.type,"inventory");assert.equal(source.nodes[0].props[0].value,"12");
 const stillTasks=previewTypeChange(source,[...types,{id:"new-tasks",semantics:"tasks",propertyDefinitions:[]}],"new-tasks",{values,filter});
 assert.equal(stillTasks.lostBehavior,undefined);assert.deepEqual(stillTasks.clearedSessionRules,[]);
 assert.ok(stillTasks.unavailableExpressions.some(item=>item.name==="Inventory snapshot"),"type-provenance can be incompatible even with same semantics");
 const {default:TreeTypeChangePreview}=await import("../src/features/tree-editor/components/tree-settings/TreeTypeChangePreview.tsx");
 const {messages}=await import("../src/shared/i18n/translations.ts");
 let localized;
 try{
   for(const language of ["ar","en","de"]){
      const element=React.createElement(TreeTypeChangePreview,{impact,sourceName:"Inventory",targetName:"Assessment",busy:false,stale:false,settingsReady:true,
        t:(text,...args)=>translateText(text,language,args),cancel(){},copy(){},apply(){}});
      await act(async()=>localized?localized.update(element):localized=create(element));
      assert.ok(localized.root.findByProps({"data-tree-type-change-preview":""}));
      assert.ok(localized.root.findAllByType("button").some(button=>button.children.includes(translateText(messages.treeTypeChangeCopy,language))));
      assert.match(JSON.stringify(localized.toJSON()),/Inventory size/);
      const warning=localized.root.findAllByType("p").find(node=>node.children.join("")===translateText(messages.treeTypeChangeExpressions,language));
      assert.equal(warning.props.className,"action-hint","secondary expression impact is just the shared compact warning");
      const rendered=JSON.stringify(localized.toJSON());
      for(const name of ["Inventory card","Inventory snapshot","Dependent private","Task view"])assert.ok(!rendered.includes(name),"expression names stay out of the notice");
      const primary=localized.root.findAllByType("h4").find(node=>node.children.join("").includes(translateText(messages.treeTypeChangeUnavailable,language)));
      assert.notEqual(primary.props.className,"action-hint","actual behavior warning stays prominent");

   }
 }finally{if(localized)await act(()=>localized.unmount());}
});

test("type review creates a new private copy with target type and keeps an unsaved source intact",async()=>{
 const {useTreeActions}=await import("../src/features/tree-editor/lifecycle/useTreeActions.ts");
 const owner={id:"owner",must_change:0,email:"owner@example.test",role:"user"};
 const node={id:"item",name:"Task",kind:"item",parentId:null,props:[],color:"#123456",description:"",image:"",order:0,status:"blocked"};
 const source={...tree,type:"tasks",nodes:[node],propertyDefinitions:[],color:"#123456"};
 let flow,renderer,opened=[],setDirtyCalls=[],writes=[],errors=[],notices=[];
 let answer=async()=>"New target copy";
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async(path,options)=>{writes.push({path,body:JSON.parse(options.body),method:options.method});return new Response(JSON.stringify({id:"created-private"}),{status:201,headers:{"Content-Type":"application/json"}});};
 const copyTypes=[...baseTypes,{id:"custom-target",name:"Custom target",semantics:"content",propertyDefinitions:[{id:"target-default",name:"Default",children:[],type:"number",options:[]}],schemaVersion:2}];
 function Probe({current,dirty}){
  flow=useTreeActions({tree:current,owned:true,canEdit:true,dirty,user:owner,types:copyTypes,run:async fn=>{await fn();return true;},protect:()=>true,requestLeave(){},
    workspace:async()=>{},openTree:async(...args)=>{opened.push(args);},setTree:()=>{throw Error("original changed");},setDirty:value=>setDirtyCalls.push(value),setPast(){},setFuture(){},
    setMultiIds(){},clearClipboard(){},setFilters(){},setSort(){},setSearchOptions(){},filteredTreeNodes:()=>current.nodes,clearSavedDraft:async()=>{},setModal(){},setOps(){},
    setError:error=>errors.push(error),setNotice:notice=>notices.push(notice),$tr:(text,...args)=>translateText(text,"en",args),language:"en"});
  return React.createElement(WorkspaceContext.Provider,{value:{...flow,tree:current,user:owner,owned:true,canEdit:true,modal:"treeOps",busy:false,types:copyTypes,activeType:baseTypes.find(t=>t.id===current.type),folders:[],
    typeName:t=>translateText(t.name,"en"),$tr:(text,...args)=>translateText(text,"en",args),setTree:()=>{throw Error("original changed");},setDirty:value=>setDirtyCalls.push(value)}},React.createElement(TreeOpsDialog));
 }
 const render=(current,dirty)=>withPrompts(React.createElement(Probe,{current,dirty}),{requestText:()=>answer()});
 const chooseTarget=()=>renderer.root.findAllByType(FieldMenu).find(control=>control.props["aria-label"]==="Tree type").props.onValueChange("custom-target");
 const copyButton=()=>renderer.root.findAllByType("button").find(button=>button.props["data-tree-type-change-copy"]==="");
 try{
    await act(async()=>renderer=create(render(source,true)));
    await act(async()=>chooseTarget());
    assert.match(JSON.stringify(renderer.toJSON()),/Default/);
    await act(async()=>{copyButton().props.onClick();await new Promise(resolve=>setImmediate(resolve));});
    assert.equal(writes.length,1);assert.equal(writes[0].method,"POST");assert.equal(writes[0].path,"/api/trees");
    assert.equal(writes[0].body.type,"custom-target");assert.deepEqual(writes[0].body.nodes,source.nodes);
    assert.deepEqual(writes[0].body.propertyDefinitions,[]);assert.equal(writes[0].body.useTypeDefaults,false);
    assert.deepEqual(setDirtyCalls,[]);assert.deepEqual(opened,[]);assert.equal(source.type,"tasks");
    await act(async()=>renderer.update(render(source,false)));
    await act(async()=>chooseTarget());
    await act(async()=>{copyButton().props.onClick();await new Promise(resolve=>setImmediate(resolve));});
    assert.deepEqual(opened,[["created-private",true]]);assert.equal(writes.length,2);
    // Source changes while the copy-name prompt is awaiting a response.
    let release;answer=()=>new Promise(resolve=>release=resolve);
    await act(async()=>chooseTarget());
    await act(async()=>copyButton().props.onClick());
    const changed={...source,version:source.version+1};
    await act(async()=>renderer.update(render(changed,false)));
    await act(async()=>{release("Stale copy");await new Promise(resolve=>setImmediate(resolve));});
    assert.equal(writes.length,2,"stale review did not make another POST");assert.equal(errors.length,1);
 }finally{if(renderer)await act(()=>renderer.unmount());globalThis.fetch=originalFetch;}
});

test('promotional video download uses Android file saving and rejects non-MP4 fallback responses', async () => {
  const { messages } = await import("../src/shared/i18n/translations.ts");
  const { default: HelpDialog } = await import('../src/workspace/components/HelpDialog.tsx');
  const originals = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch, setTimeout: globalThis.setTimeout };
  const createObjectURL = URL.createObjectURL;
  let renderer, saved, requested, prevented = false;
  try {
    globalThis.window = { NativeFiles: {} };
    globalThis.document = { ...originals.document,
      addEventListener(){},removeEventListener(){},
      createElement: () => ({ click() { saved = { href: this.href, name: this.download }; }, remove() {} }),
      body: { appendChild() {} },
    };
    URL.createObjectURL = blob => { assert.equal(blob.type, 'video/mp4'); return 'blob:https://aghsan.test/promo'; };
    globalThis.fetch = async (url) => {
      requested = url;
      return new Response('video-bytes',{headers:{'content-type':'video/mp4'}});
    };
    globalThis.setTimeout=(cb,ms,...args)=>{
      const timer=originals.setTimeout(cb,ms,...args);
      if(ms===20000)timer.unref();
      return timer;
    };
    await act(async () => { renderer = create(React.createElement(WorkspaceContext.Provider, {
      value: { modal: 'helpDownload', language: 'de', $tr: text => translateText(text, 'de') },
    }, React.createElement(HelpDialog))); });
    const open=()=>renderer.root.findAllByType("button").find(b=>b.props.className?.includes("promo-growth-button"));
    const openPlayer=()=>act(()=>open().props.onClick({currentTarget:{ownerDocument:{body:{}},closest:()=>null}}));
    const {default:Dialog}=await import('../src/shared/ui/Dialog.tsx');
    await openPlayer();
    const video=()=>renderer.root.findByProps({'data-promo-download':''});
    await act(async()=>video().props.onClick({preventDefault(){prevented=true;}}));
    assert.equal(prevented,true);
    assert.equal(requested,'/videos/Aghsan-Tree-Growth-DE-Mobile.mp4');
    assert.deepEqual(saved,{href:'blob:https://aghsan.test/promo',name:'Aghsan-Tree-Growth-DE-Mobile.mp4'});
    await act(()=>renderer.root.findByType(Dialog).props.onCloseRequest());
    globalThis.window={NativeFiles:{},navigator:{userAgent:"desktop",platform:"Linux",maxTouchPoints:0},matchMedia:()=>({matches:true})};
    await openPlayer();
    await act(async()=>video().props.onClick({preventDefault(){}}));
    assert.equal(requested,'/videos/Aghsan-Tree-Growth-DE-Desktop.mp4');
    assert.deepEqual(saved,{href:'blob:https://aghsan.test/promo',name:'Aghsan-Tree-Growth-DE-Desktop.mp4'});
    globalThis.fetch=async()=>new Response('<html>Missing video</html>',{headers:{'content-type':'text/html'}});
    saved=null;
    await act(async()=>video().props.onClick({preventDefault(){}}));
    assert.equal(saved,null);
    assert.equal(renderer.root.findByProps({role:'alert'}).children.join(''),translateText(messages.attachmentDownloadFailed,'de'));
  } finally {
    if(renderer)await act(async()=>renderer.unmount());
    Object.assign(globalThis, originals);
    URL.createObjectURL=createObjectURL;
  }
});
