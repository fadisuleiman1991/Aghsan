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
const { default: FieldMenu } = await import("../src/shared/ui/FieldMenu.tsx");
const withPrompts = await makePromptWrapper();
const {Preferences}=await import('../src/features/preferences/preferences.tsx');
const {default:App}=await import('../app/page.tsx');
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {useWorkspaceController}=await import('../src/workspace/controller.tsx');
const {baseTypes,children,flatten,visibleOutline}=await import('../src/domain/trees/model.ts');
const {default:TreeCanvas}=await import('../src/features/tree-editor/components/TreeCanvas.tsx');
const {default:LibrarySidebar}=await import('../src/features/library/components/LibrarySidebar.tsx');
const {default:WorkspaceScreen}=await import('../src/workspace/components/WorkspaceScreen.tsx');
const root={id:'root',parentId:null,kind:'category',name:'Root category',color:'#73dcc5',image:'',description:'Root description',props:[{id:'p',name:'Weight',value:'42',children:[]}],order:0};
const leaf={...root,id:'leaf',parentId:'root',kind:'item',name:'Leaf item',description:'Leaf description',props:[]};
const tree={id:'t',owner:'u',folder:null,name:'Workspace tree',type:'content',visibility:'public',pending:0,version:1,updated:1,nodes:[root,leaf]};
function Harness(props){return withPrompts(React.createElement(WorkspaceHarness,props));}
const {useTableColumns}=await import('../src/features/tree-editor/hooks/useTableColumns.ts');
function WorkspaceHarness({view='tree',component=TreeCanvas,modal=null,extra={}}){const base=useWorkspaceController();const keys=extra.keys??base.keys;const tableColumns=useTableColumns(keys,(extra.user?.id??"guest")+":"+(extra.tree??tree).id,keys.includes("status")?["status"]:[]);const value={...base,tableColumns,tree,current:root,selected:root.id,owned:false,loading:false,view,modal,levelNodes:children(tree.nodes,null),outlineRows:visibleOutline(tree.nodes,null,new Set(['root'])),visibleRows:flatten(tree.nodes),expanded:new Set(['root']),trees:[tree],canEdit:extra.owned ?? false,...extra,importFlow:{...base.importFlow,...extra.importFlow}};return React.createElement(WorkspaceContext.Provider,{value},React.createElement(component));}
const render=(props)=>renderToString(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(Harness,props)));
const initial=renderToString(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(App)));assert.ok(initial.includes('جارٍ تجهيز مساحة العمل'));assert.ok(!initial.includes('عرض الأشجار حسب'));assert.ok(initial.includes('aria-label="إعدادات اللغة"'));
for(const view of ['tree','grid','table','slides']){const html=render({view});assert.ok(html.includes('Root category'),view);assert.ok(html.includes('الغرض الحالي'),view);assert.ok(html.includes('Weight'),view);assert.ok(html.includes('node-buttons'),view);if(view==='tree'||view==='table')assert.ok(html.includes('Leaf item'));if(view==='table')assert.ok(html.includes('table-pinned'));if(view==='slides')assert.ok(html.includes('slide-controls'));}
assert.ok(render({component:LibrarySidebar}).includes('Workspace tree'));
for(const modal of ['auth','password','help','export','treeOps']){const html=render({component:WorkspaceScreen,modal});assert.ok(html.includes('role="dialog"'),modal);if(modal==='auth'||modal==='password')assert.ok(html.includes('type="password"'),modal);}
console.log('PASS workspace: actual React rendering of empty state, four views, property cards, table hierarchy, public library, authentication/help/export/operations dialogs after refactoring');
for (const [modal,count] of [['auth',2],['password',2],['forgot',1],['reset',1],['tree',1]]) {
  const fields=render({component:WorkspaceScreen,modal});
  assert.equal((fields.match(/class="required-mark"> \*<\/span>/g)||[]).length,count,modal);
  assert.equal((fields.match(/<input[^>]* required=""/g)||[]).length,count,modal);
}


const {default:Breadcrumb}=await import('../src/features/tree-editor/components/Breadcrumb.tsx');
assert.equal((render({component:Breadcrumb}).match(/جذر الشجرة/g)||[]).length,1);
assert.equal((render({component:Breadcrumb,extra:{scope:'root'}}).match(/جذر الشجرة/g)||[]).length,1);
const folders=[{id:'b',parent:null,name:'Later folder',color:'#ff0000',sort_order:1},{id:'a',parent:null,name:'First folder',color:'#00ff00',sort_order:0},{id:'child',parent:'a',name:'Nested folder',color:'#0000ff',sort_order:0}];
const extra={user:{id:'u',email:'test@example.test',role:'user',must_change:0},owned:true,folders,folderExpanded:new Set(['a']),folderForm:{id:'a',name:'First folder',parent:'',color:'#00ff00',position:0}};
const library=render({component:LibrarySidebar,extra});assert.ok(library.indexOf('First folder')<library.indexOf('Later folder'));assert.ok(library.includes('Nested folder'));assert.ok(library.includes('#00ff00'));
const folderEditor=render({component:WorkspaceScreen,modal:'folder',extra});assert.ok(folderEditor.includes('color-field-trigger'));assert.ok(!folderEditor.includes('الموضع بين المجلدات'));assert.ok(!folderEditor.includes('<option value="a">'));assert.ok(!folderEditor.includes('<option value="child">'));
const folderMenu=render({component:WorkspaceScreen,modal:'folderOps',extra});assert.ok(!folderMenu.includes('نقل المجلد وإعادة ترتيبه'));assert.ok(!folderMenu.includes('تقديم المجلد'));assert.ok(!folderMenu.includes('تأخير المجلد'));assert.ok(library.includes('إدخال وإخراج'));
console.log('PASS library UI: stable sibling ordering, colored nested folders, typed edit controls, exclusion of descendant move targets, management actions, and persistent root navigation');

const {default:TreeHeading}=await import('../src/features/tree-editor/components/TreeHeading.tsx');
const {default:WorkspaceToolbar}=await import('../src/workspace/components/WorkspaceToolbar.tsx');
const {default:WorkspaceHeader}=await import('../src/workspace/components/WorkspaceHeader.tsx');
const heading=render({component:TreeHeading,extra});
const DesktopTreeHeading=()=>React.createElement(TreeHeading,{desktop:true});
const desktopHeading=render({component:DesktopTreeHeading,extra:{...extra,visibleRows:[{node:root}]}});
assert.match(desktopHeading.replaceAll('<!-- -->',''), /workspace-tree-meta[\s\S]*2 عقدة[\s\S]*workspace-visible-count[\s\S]*1 عقدة ظاهرة/);
assert.match(heading.replaceAll('<!-- -->',''), /2 عقدة[\s\S]*workspace-visible-count[\s\S]*ظاهرة[\s\S]*محدّدة/);
const selectedCounts = {...extra, multiIds:new Set([leaf.id]), visibleRows:[{node:root}]};
const desktopCounts = render({component:DesktopTreeHeading,extra:selectedCounts}).replaceAll('<!-- -->','');
const mobileCounts = render({component:TreeHeading,extra:selectedCounts}).replaceAll('<!-- -->','');
assert.match(desktopCounts, /workspace-visible-count[^>]*>[\s\S]*?1 عقدة ظاهرة[\s\S]*?1 عقدة محدّدة/);
assert.match(mobileCounts, /workspace-visible-count[^>]*>[\s\S]*?1 ظاهرة[\s\S]*?1 محدّدة/);
assert.match(render({component:TreeCanvas,extra}), /canvas-header[\s\S]*?aria-label="مشاركة الشجرة"/);
assert.doesNotMatch(render({component:TreeCanvas,extra}), /workspace-visible-count/);

assert.match(heading, /workspace-tree-type[\s\S]*?class="workspace-tree-audience" data-audience="public" title="عامة"/);
assert.match(render({component:TreeHeading,extra:{...extra,tree:{...tree,visibility:'private'}}}), /data-audience="private" title="خاصة"/);
assert.match(render({component:TreeHeading,extra:{...extra,tree:{...tree,owner:'someone-else'}}}), /data-audience="others" title="مشتركة"/);
assert.match(desktopHeading, /Workspace tree<\/bdi><\/h1>[\s\S]*?<span class="workspace-tree-type"[\s\S]*?<span class="workspace-tree-audience" data-audience="public" title="عامة"/);
assert.match(render({component:DesktopTreeHeading,extra:{...extra,tree:{...tree,visibility:'private'}}}), /data-audience="private" title="خاصة"/);
assert.match(render({component:DesktopTreeHeading,extra:{...extra,tree:{...tree,owner:'someone-else'}}}), /data-audience="others" title="مشتركة"/);
assert.doesNotMatch(heading, /aria-label="مشاركة الشجرة"/);
assert.match(desktopHeading, /workspace-visible-count[\s\S]*aria-label="مشاركة الشجرة"/);
assert.ok(!heading.includes('خصائص الشجرة'));
assert.match(heading.replaceAll('<!-- -->',''), /<h1[^>]*><bdi>Workspace tree<\/bdi><\/h1>[\s\S]*?<span class="workspace-tree-type"[\s\S]*?workspace-tree-meta[\s\S]*?2 عقدة/);
assert.doesNotMatch(render({view:'tree',extra}), /بنية الشجرة/);
for (const view of ['grid','slides']) {
  const withSelection={...extra,multiIds:new Set([root.id])};
  assert.doesNotMatch(render({view,component:() => React.createElement(WorkspaceToolbar,{desktop:true}),extra:withSelection}), /bulk-edit-button/);
  const surface=render({view,extra:withSelection});
  assert.match(surface, /card-action-footer[\s\S]*?card-action-menu/);
  assert.doesNotMatch(surface, /bulk-edit-button/);
}
assert.doesNotMatch(heading, /aria-label="عمليات الشجرة"|aria-label="حفظ التغييرات"/);
assert.ok(!library.includes('تغيير كلمة المرور'));
assert.doesNotMatch(render({component:LibrarySidebar}), />زائر</);
assert.doesNotMatch(library, />حساب شخصي</);
const adminLibrary=render({component:LibrarySidebar,extra:{...extra,user:{...extra.user,role:'admin'}}});
assert.match(adminLibrary, /class="account-identity"[^>]*>[\s\S]*?class="avatar"[\s\S]*?class="account-name"[\s\S]*?مدير الموقع[\s\S]*?<\/button>/);
const {displayAccountName}=await import('../src/shared/accounts/display-profile.ts');
const localizedName={primaryName:'Site Owner',arabicName:'صاحب الموقع',followLanguage:true};
assert.equal(displayAccountName(localizedName,'ar','test@example.test'),'صاحب الموقع');
assert.equal(displayAccountName(localizedName,'de','test@example.test'),'Site Owner');
assert.equal(displayAccountName({...localizedName,followLanguage:false},'ar','test@example.test'),'Site Owner');

assert.match(library, /class="account-identity"[^>]*aria-label="إعدادات الحساب: test"[^>]*aria-haspopup="dialog"/);
assert.ok(!render({component:LibrarySidebar}).includes('class="account-identity"'));
assert.ok(library.includes('aria-label="الإعدادات"'));
const treeOps=render({component:WorkspaceScreen,modal:'treeOps',extra});
assert.equal((treeOps.match(/>خصائص الشجرة<\/button>/g)||[]).length,1);
const account=render({component:WorkspaceScreen,modal:'account',extra});
assert.equal((account.match(/>تغيير كلمة المرور<\/button>/g)||[]).length,1);
const toolbar=render({component:WorkspaceToolbar,extra});
for(const name of ['شجري','شبكي','جدول','شرائح'])assert.ok(toolbar.includes('aria-label="'+name+'"'));
assert.ok(toolbar.includes('aria-pressed="true"'));
const [viewRow, actionsRow] = toolbar.split('class="workspace-actions-row"');
assert.match(viewRow, /class="workspace-view-row"[\s\S]*class="view-tabs"[\s\S]*class="workspace-view-shortcuts"[\s\S]*aria-label="طرق العرض المحفوظة"/);
assert.doesNotMatch(viewRow, /aria-label="اضافة فرع"|aria-label="عمليات الشجرة"/);
assert.match(actionsRow, /class="search-control"[^>]*>[\s\S]*class="tree-heading-actions workspace-tree-actions"/);
// Advanced trees share the ordinary operations slot. Read-only generated
// trees use that slot directly; editable advanced trees retain layout actions.
const AdvancedToolbar=({desktop=false,layoutOptions})=>React.createElement(WorkspaceToolbar,{desktop,readOnlySystem:true,layoutOptions});
for(const desktop of [false,true]) {
  const toolbar=render({component:()=>React.createElement(AdvancedToolbar,{desktop}),extra:{...extra,owned:false,canEdit:false,openPropertyTree:()=>{}}});
  assert.match(toolbar,/workspace-tree-actions[\s\S]*tree-properties-action[^>]*aria-label="خصائص الشجرة"/);
  assert.doesNotMatch(toolbar,/class="button tree-operations-action"/);
  const withOps=render({component:()=>React.createElement(AdvancedToolbar,{desktop,layoutOptions:React.createElement("button",{className:"button tree-operations-action"},"layout")}),extra:{...extra,owned:false,canEdit:false,openPropertyTree:()=>{},layoutHistory:{canSave:false,canUndo:false,canRedo:false}}});
  assert.match(withOps,/tree-operations-action[\s\S]*tree-properties-action/);
  const noDuplicateHeader=render({component:()=>React.createElement(WorkspaceHeader,{system:true}),extra:{...extra,openPropertyTree:()=>{}}});
  assert.doesNotMatch(noDuplicateHeader,/aria-label="خصائص الشجرة"/);
  const libraryToolbar=render({component:()=>React.createElement(WorkspaceToolbar,{desktop}),extra:{...extra,tree:{...tree,id:"meta_u"},openPropertyTree:()=>{}}});
  assert.match(libraryToolbar,/tree-operations-action[\s\S]*tree-properties-action/);
  const ordinaryToolbar=render({component:()=>React.createElement(WorkspaceToolbar,{desktop}),extra:{...extra,openPropertyTree:()=>{}}});
  assert.doesNotMatch(ordinaryToolbar,/tree-properties-action/);
}

for (const label of ['اضافة فرع','تراجع','تقدم','عمليات الشجرة','حفظ التغييرات']) {
  assert.ok(actionsRow.includes('aria-label="'+label+'"'),label);
}
console.log('PASS compact navigation: schema and password actions remain in their menus only; icon controls retain accessible names and selected view state');

assert.ok(library.includes('class="sidebar-top ui-fixed-region"'));
assert.ok(/class="library-tools">[\s\S]*class="new-tree primary"[^>]*aria-label="شجرة جديدة"[\s\S]*class="library-search"[^>]*>/.test(library));
assert.ok(/<nav class="library ui-scroll-region"[^>]*>[\s\S]*<div class="sidebar-bottom ui-fixed-region">/.test(library));
assert.ok(treeOps.includes('operation-menu embedded tree-operations-menu'));
console.log('PASS library regions: compact named creation control beside search, fixed top/bottom regions around the library list, and dedicated tree operations list');

const adminSettings=render({component:WorkspaceScreen,modal:'settings',extra:{...extra,user:{...extra.user,role:'admin'}}});
assert.ok(adminSettings.indexOf('إعدادات الحساب')<adminSettings.indexOf('طلبات النشر'));
assert.ok(adminSettings.includes('النسخ الاحتياطي والاستعادة'));
assert.match(adminSettings, /الحساب والبيانات[\s\S]*?تسجيل الخروج<\/button>/);
assert.doesNotMatch(render({component:WorkspaceScreen,modal:'settings'}), /تسجيل الخروج<\/button>/);
for (const [modal, prompt, action] of [
  ['confirmLogout', 'هل تريد تسجيل الخروج من حسابك؟', 'تسجيل الخروج'],
  ['confirmMetaTree', 'هل تريد الانتقال إلى شجرة الإدارة المتقدمة؟', 'الانتقال إلى الشجرة'],
]) {
  const confirm = render({component:WorkspaceScreen,modal,extra});
  assert.ok(confirm.includes(prompt), modal);
  assert.match(confirm, new RegExp(action+'</button>[\\s\\S]*?إلغاء</button>'));
}
const {NodeTypeProvider}=await import('../src/features/tree-editor/components/fields/NodeTypeProvider.tsx');
function ProgressToolbar(){return React.createElement(NodeTypeProvider,null,React.createElement(WorkspaceToolbar));}
for (const [semantics,label] of [['tasks','تقدّم إنجاز المهام'],['quiz','إحصائيات']]) {
  const markup=render({component:ProgressToolbar,extra:{...extra,activeType:{semantics}}});
  const groups=markup.split('class="workspace-actions-row"');
  assert.match(groups[0],new RegExp('طرق العرض المحفوظة[\\s\\S]*?عرض المفضّلة فقط[\\s\\S]*?aria-label="'+label+'"'));
  assert.ok(!groups[1].includes(label));
}

const settingsChoices = [...adminSettings.matchAll(/<div class="settings-choice-row">([\s\S]*?)<\/div><\/div>/g)].map((match) => match[1]);
assert.equal(settingsChoices.length, 2);
assert.ok(adminSettings.indexOf('وضع الواجهة') < adminSettings.indexOf('حركة الواجهة'), 'advanced display actions follow basic settings');
assert.doesNotMatch(adminSettings, /تخصيص الوضعين/);
const interfaceModesDialog=render({component:WorkspaceScreen,modal:'interfaceModes',extra});
assert.match(interfaceModesDialog, /وضع الواجهة[\s\S]*?بسيط[\s\S]*?متقدم[\s\S]*?تخصيص الوضعين/);
assert.match(interfaceModesDialog, /class="inline-preference-check"><input[^>]*type="checkbox"[^>]*\/>/);
assert.match(settingsChoices[1], /aria-expanded="false"[\s\S]*?حركة الواجهة[\s\S]*?settings-choice-list[^>]*hidden=""[\s\S]*?تلقائية حسب إعدادات الجهاز[\s\S]*?إيقاف الحركات/);
assert.match(settingsChoices[0], /aria-expanded="false"[\s\S]*?عرض الأشجار حسب[\s\S]*?settings-choice-list[^>]*hidden=""[\s\S]*?المجلدات[\s\S]*?النوع[\s\S]*?الرؤية/);
assert.ok(settingsChoices.every((choice) => !choice.includes("<select")));
const headerMarkup=render({component:WorkspaceHeader,extra:{sidebar:false}});
const headerActions=headerMarkup.split('workspace-header-actions')[1];
assert.match(headerMarkup, /aria-expanded="false" aria-controls="workspace-library-sidebar"/);
assert.doesNotMatch(headerMarkup, /class="unsaved"/, 'saved trees do not show the unsaved control');
const unsavedHeader = render({component:WorkspaceHeader,extra:{...extra,dirty:true}});
assert.match(unsavedHeader, /<button[^>]*class="unsaved"[^>]*aria-haspopup="dialog"[^>]*>غير محفوظة<\/button>/);
assert.match(render({component:WorkspaceHeader,extra:{...extra,dirty:true,busy:true}}), /class="unsaved"[^>]*disabled=""/);
const {canonicalPropertySource}=await import('../src/domain/properties/property-tree.ts');
const schemaSource=canonicalPropertySource();
for (const language of ['ar','en','de']) {
  const name={ar:'رجوع',en:'Back',de:'Zurück'}[language];
  const html=renderToString(React.createElement(Preferences,{initialLanguage:language},
    React.createElement(Harness,{component:WorkspaceHeader,extra:{...extra,propertySource:schemaSource}})));
  assert.match(html,new RegExp('class="icon-button property-tree-back"[^>]*aria-label="'+name+'"'));
  const busyHtml=renderToString(React.createElement(Preferences,{initialLanguage:language},
    React.createElement(Harness,{component:WorkspaceHeader,extra:{...extra,propertySource:schemaSource,busy:true}})));
  assert.match(busyHtml,/class="icon-button property-tree-back"[^>]*disabled=""/);
}


assert.match(library, /id="workspace-library-sidebar"/);
assert.match(headerActions, /إعدادات اللغة[\s\S]*?lucide-globe[\s\S]*?ستايل الواجهة[\s\S]*?دليل الاستخدام[\s\S]*?workspace-app-logo[^>]*>[\s\S]*?brand-mark[\s\S]*?lucide-git-branch/);
const accountSettings = render({component:WorkspaceScreen,modal:'account',extra});
assert.match(accountSettings, /حفظ التغييرات[\s\S]*?<hr class="account-settings-divider"\/>[\s\S]*?<bdi>[^<]+@[^<]+<\/bdi>/);
assert.match(accountSettings, /إعادة تعيين[\s\S]*?<footer class="account-legal-links"><a[^>]*href="\/privacy"[\s\S]*?<a[^>]*href="\/delete-account"[\s\S]*?<\/footer>/);

assert.equal((headerActions.match(/<button[^>]*class="icon-button"/g)||[]).length,3);
assert.doesNotMatch(headerActions, /<select/);
const menuTriggers = [...headerActions.matchAll(/<button[^>]*aria-haspopup="menu"[^>]*>/g)].map(([button]) => button);
assert.equal(menuTriggers.length, 2);
assert.match(menuTriggers[0], /aria-label="إعدادات اللغة"/);
assert.match(menuTriggers[1], /aria-label="ستايل الواجهة"/);
assert.ok(menuTriggers.every((button) => button.includes('aria-expanded="false"')));
for (const [theme,icon] of [['dark','moon'],['light','sun'],['forest','tree-pine']]) {
  const section=render({component:WorkspaceHeader,extra:{theme}}).split('workspace-header-actions')[1];
  assert.ok(section.includes('lucide-'+icon),theme);
}
assert.match(adminSettings,/operation-menu embedded settings-options[\s\S]*settings-choice-row/);
assert.equal((adminSettings.match(/class="operation-group" role="group"/g)||[]).length,4);
assert.ok(adminSettings.includes('aria-label="العرض واللغة"'));
assert.ok(adminSettings.includes('aria-label="المكتبة والأشجار"'));
assert.match(adminSettings,/settings-size-control" hidden=""><input type="range"/);
assert.match(adminSettings,/<button[^>]*action-button[^>]*>[\s\S]*إعدادات اللغة<\/button>/);
assert.match(adminSettings, /<button[^>]*aria-haspopup="menu"[^>]*aria-label="ستايل الواجهة"[^>]*>/);
const managedLanguage=render({component:WorkspaceScreen,modal:'languageSettings',extra});
assert.match(managedLanguage,/إعدادات اللغة[\s\S]*field-menu-trigger[\s\S]*تثبيت الحزمة/);
const {default:WorkspaceContent}=await import('../src/workspace/components/WorkspaceContent.tsx');
for (const desktop of [false,true]) {
  const component = () => React.createElement(WorkspaceContent, {desktop});
  for (const view of ['tree','grid','table','slides']) {
    const markup = render({component,view});
    assert.equal((markup.match(/workspace-fullscreen-toggle/g) || []).length, 1, view);
    const heading = markup.slice(markup.indexOf('tree-heading workspace-tree-summary'),markup.indexOf('workspace-toolbar'));
    assert.doesNotMatch(heading,/workspace-fullscreen-toggle/,view);
    assert.match(markup,/workspace-view-shortcuts[\s\S]*workspace-fullscreen-toggle[^>]*aria-label="عرض بملء الشاشة"/,view);
    assert.doesNotMatch(markup,/workspace-fullscreen-toolbar/,view);
    assert.doesNotMatch(markup,/slide-fullscreen-toggle/);
  }
}
const home=entries=>render({component:WorkspaceContent,extra:{...extra,tree:null,trees:entries}});
assert.match(home([]), /welcome-frame[\s\S]*أنشئ شجرتك الأولى/);
assert.doesNotMatch(home([]), /welcome-link-alert/);
const unavailableHome = render({component:WorkspaceContent,extra:{...extra,tree:null,trees:[],linkedTreeUnavailable:true}});
assert.match(unavailableHome, /class="welcome-frame"[^>]*><p class="form-error welcome-link-alert" role="alert">[^<]+<\/p><div class="welcome">/);
assert.match(home([{...tree,owner:'someone-else'}]), /أنشئ شجرتك الأولى/);
assert.match(home([tree]), /أنشئ شجرة جديدة/);
assert.doesNotMatch(home([tree]), /أنشئ شجرتك الأولى/);
assert.match(home([]), /أنشئ أسئلة وتابع نتائج الإجابات<\/p>/);
const {default:LanguagePacksDialog}=await import('../src/features/preferences/components/LanguagePacksDialog.tsx');
const languagePanel=canManagePacks=>render({component:()=>React.createElement(LanguagePacksDialog,{canManagePacks,onClose:()=>{}})});
assert.ok(languagePanel(false).includes('field-menu-trigger'));
assert.ok(!languagePanel(false).includes('تثبيت الحزمة'));
assert.ok(languagePanel(true).includes('تثبيت الحزمة'));

const colorMenu=render({component:WorkspaceScreen,modal:'treeOps',extra:{...extra,tree:{...tree,color:'#123456'}}});
assert.ok(colorMenu.includes('aria-label="لون الشجرة"'));assert.ok(colorMenu.includes('background-color:#123456'));
const guestMenu=render({component:WorkspaceScreen,modal:'treeOps'});assert.ok(!guestMenu.includes('aria-label="لون الشجرة"'));
console.log('PASS tree color editor ownership and account settings ordering');

const tableMarkup=render({view:'table'});
assert.doesNotMatch(tableMarkup, />جدول البيانات</);
const slidesWithoutTitle=render({view:'slides'});
assert.doesNotMatch(slidesWithoutTitle, />شرائح المستوى الحالي</);
assert.match(slidesWithoutTitle, /canvas-header[\s\S]*?aria-label="تنسيق الشرائح"[\s\S]*?slide-controls/);
assert.match(tableMarkup, /aria-label="محتوى الشجرة"/);

assert.ok(!tableMarkup.includes('افتح الأصناف لإظهار فروعها في الجدول.'));
assert.ok(!tableMarkup.includes('class="table-tools"'));
assert.equal((tableMarkup.match(/aria-label="خيارات الجدول"/g)||[]).length,1);
assert.doesNotMatch(tableMarkup, /table-settings-anchor/);
assert.match(tableMarkup, /canvas-header[\s\S]*?canvas-selection-actions[\s\S]*?class="icon-button table-settings-button"[^>]+aria-label="خيارات الجدول"[\s\S]*?lucide-columns-?3[\s\S]*?<table/);
assert.doesNotMatch(render({view:'grid'}), /table-settings-button/);
assert.ok(!tableMarkup.includes('class="icon-button column-pin"'));
assert.ok(tableMarkup.includes('column-filter-dialog'));
assert.ok(tableMarkup.includes('aria-haspopup="dialog"'));
assert.ok(!tableMarkup.includes('class="column-filter"><details'));
const collapsedMarkup=render({extra:{inspectorCollapsed:true}});
assert.ok(collapsedMarkup.includes('canvas-layout inspector-collapsed'));
assert.ok(collapsedMarkup.includes('aria-expanded="false"'));
assert.ok(collapsedMarkup.includes('hidden=""'));
const desktopCanvas = render({component: () => React.createElement(TreeCanvas, {desktop:true}), extra});
const desktopToolbar = render({component: () => React.createElement(WorkspaceToolbar, {desktop:true}), extra});
assert.match(desktopCanvas, /canvas-layout inspector-collapsed/);
assert.match(desktopCanvas, /desktop-inspector-chevron/);
assert.doesNotMatch(desktopCanvas, /class="canvas-header/);
assert.doesNotMatch(desktopToolbar, /bulk-edit-button/);
assert.match(desktopToolbar, /class="workspace-selection-tools"[\s\S]*class="canvas-selection-actions"/);
const desktopGridToolbar=render({view:'grid',component:()=>React.createElement(WorkspaceToolbar,{desktop:true}),extra});
assert.match(desktopGridToolbar, /workspace-view-row[\s\S]*workspace-context-row[\s\S]*workspace-selection-tools[\s\S]*workspace-view-tools[\s\S]*grid-columns-control[\s\S]*workspace-view-shortcuts[\s\S]*workspace-search-group[\s\S]*search-control[\s\S]*workspace-actions-row/);
const {WorkspaceTranslationAuditProvider}=await import('../src/workspace/components/WorkspaceTranslationAudit.tsx');
function DesktopToolbarWithStatus(){
  return React.createElement(WorkspaceTranslationAuditProvider,null,
    React.createElement(NodeTypeProvider,null,React.createElement(WorkspaceToolbar,{desktop:true})));
}
const desktopTableToolbar=render({view:'table',component:DesktopToolbarWithStatus,extra});
for(const [semantics,label] of [['tasks','تقدّم إنجاز المهام'],['quiz','إحصائيات']]){
  const desktopStatus=render({component:DesktopToolbarWithStatus,extra:{...extra,activeType:{semantics}}});
  assert.match(desktopStatus.split('class="workspace-search-group"')[0].split('class="workspace-view-shortcuts"')[1],
    new RegExp('طرق العرض المحفوظة[\\s\\S]*عرض المفضّلة فقط[\\s\\S]*مراجعة ترجمات البيانات[\\s\\S]*aria-label="'+label+'"'));
}
assert.match(desktopTableToolbar,/workspace-view-row[\s\S]*workspace-context-row[\s\S]*workspace-select-all-label[\s\S]*workspace-view-tools[\s\S]*table-settings-button[\s\S]*workspace-view-shortcuts[\s\S]*aria-label="طرق العرض المحفوظة"[\s\S]*aria-label="عرض المفضّلة فقط"[\s\S]*aria-label="مراجعة ترجمات البيانات"[\s\S]*workspace-search-group[\s\S]*workspace-search-field[\s\S]*column-filter-options[\s\S]*workspace-actions-row/);
assert.match(desktopTableToolbar, /workspace-actions-row[\s\S]*workspace-tree-actions[\s\S]*aria-label="أضف عقدة"[\s\S]*<span>أضف عقدة<\/span>[\s\S]*aria-label="حفظ التغييرات"[\s\S]*<span>حفظ<\/span>[\s\S]*aria-label="تراجع"[\s\S]*aria-label="تقدم"[\s\S]*aria-label="عمليات الشجرة"/);
assert.doesNotMatch(desktopTableToolbar, /aria-label="مشاركة الشجرة"/);
assert.doesNotMatch(toolbar, /aria-label="مشاركة الشجرة"/);
assert.doesNotMatch(render({view:'table',component:()=>React.createElement(TreeCanvas,{desktop:true}),extra}),/table-settings-button/);
assert.match(tableMarkup,/table-settings-button/);
assert.doesNotMatch(toolbar, /workspace-selection-tools/);
assert.match(tableMarkup, /class="canvas-header/);
console.log('PASS desktop inspector defaults to a side rail and workspace actions move without changing the mobile markup');


const {act,create}=await import('react-test-renderer');
const {useTreePresentation}=await import('../src/features/tree-editor/hooks/useTreePresentation.ts');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let presentation;
function PresentationProbe(){presentation=useTreePresentation(tree);return null;}
let instance;
await act(async()=>{instance=create(React.createElement(PresentationProbe));});
await act(async()=>presentation.setSelected('root'));
await act(async()=>presentation.setInspectorCollapsed(true));assert.equal(presentation.inspectorCollapsed,true);
await act(async()=>presentation.setSelected('root'));assert.equal(presentation.inspectorCollapsed,false,'clicking the same selection reopens the panel');
await act(async()=>presentation.setInspectorCollapsed(true));
await act(async()=>presentation.depth(leaf));assert.equal(presentation.inspectorCollapsed,false);assert.equal(presentation.selected,'leaf');
await act(async()=>{presentation.setSearch('root');presentation.setSort({key:'name',dir:1});presentation.setFilterRule('name',{operator:'equals',value:'root',exclude:false,caseSensitive:false});});
await act(async()=>presentation.clearFilters());assert.equal(presentation.search,'');assert.equal(presentation.sort,null);assert.deepEqual(presentation.filters,{});
await act(async()=>instance.unmount());
console.log('PASS table controls: corner settings, collapsed inspector, reset clears search/column filters/sorting');
const relationColumnTree={...tree, id:'relation-column', relationTypes:[{id:'part',label:'Part of'},{id:'depends',label:'Depends on'}],
  nodes:[{...root,allowedChildRelationTypeIds:['part']},{...leaf,relationTypeId:'part',allowedParentRelationTypeIds:['part'],allowedChildRelationTypeIds:[]}]};
const {default:NodeDialog}=await import('../src/features/tree-editor/components/node-actions/NodeDialog.tsx');
const {WorkspaceDeviceActions}=await import('../src/features/preferences/components/PreferenceActions.tsx');
const syncWarning='تعذّر مزامنة التفضيلات. التغييرات محفوظة على هذا الجهاز.';
const deviceMarkup=render({component:WorkspaceDeviceActions,extra:{preferences:{ready:true,error:syncWarning}}});
const syncMessageId=deviceMarkup.match(/<p class="action-hint" id="([^"]+)" role="alert">تعذّر مزامنة التفضيلات/)?.[1];
assert.ok(syncMessageId);
assert.ok(deviceMarkup.includes('aria-describedby="'+syncMessageId+'"'));
assert.match(deviceMarkup,/settings-sync-notice[\s\S]*التغييرات محفوظة على هذا الجهاز\.[\s\S]*إعادة محاولة المزامنة/);
const appearanceMarkup=render({component:NodeDialog,modal:'node',extra:{owned:true,editId:leaf.id,draft:leaf}});
assert.match(appearanceMarkup,/node-appearance-fields"><label><span>اللون<\/span>[\s\S]*color-field-trigger[\s\S]*node-attachment-field"><span>ملف<\/span>[\s\S]*file-field-button/);
console.log('PASS dialog formatting: sync status linked to Retry and attachment grouped alongside color');
const translationButton = /class="icon-button data-translation-picker"/;
function assertUnfoldedTranslationControl(markup, pattern, modal) {
  assert.match(markup,pattern,modal);
  const htmlBeforeControl=markup.slice(0,markup.search(pattern));
  let enclosingFieldsets=0;
  for(const [tag] of htmlBeforeControl.matchAll(/<\/?fieldset\b[^>]*>/g)){
    enclosingFieldsets += tag.startsWith('</') ? -1 : 1;
  }
  assert.equal(enclosingFieldsets,0,modal + ': language control is outside the folded fields');
}
for(const modal of ['node', 'tree', 'import']){
  const markup=render({component:WorkspaceScreen,modal,extra:{owned:true,editId:leaf.id,draft:leaf}});
  assertUnfoldedTranslationControl(markup,translationButton,modal);
}
assertUnfoldedTranslationControl(render({component:WorkspaceScreen,modal:'export'}),
  /class="icon-button language-shortcut data-translation-picker"/,'export');
console.log('PASS translation commands stay independent of advanced settings in create, edit, import and export dialogs');

const renderShortcutRelations = (parentId, editId) => render({component:NodeDialog,modal:'node',extra:{
  tree:relationColumnTree, owned:true, editId,
  draft:{...leaf,id:'alias',parentId,shortcutTo:'leaf',relationTypeId: parentId ? 'part' : undefined},
}});
for (const editId of [undefined, 'alias']) {
  const shortcutDialog=renderShortcutRelations('root', editId);
  assert.match(shortcutDialog,/الرابط مع الأب/);
  assert.match(shortcutDialog,/الروابط المسموحة مع الأب/);
  assert.match(shortcutDialog,/Part of/);
  assert.doesNotMatch(shortcutDialog,/Depends on|الروابط المسموحة للأبناء/);
}
assert.doesNotMatch(renderShortcutRelations(null, 'alias'),/الرابط مع الأب/);
function RelationColumnProbe(){presentation=useTreePresentation(relationColumnTree);return null;}
await act(async()=>{instance=create(React.createElement(RelationColumnProbe));});
await act(async()=>presentation.setView('table'));
assert.ok(presentation.keys.includes('relationTypeId'));
assert.ok(presentation.keys.includes('allowedChildRelationTypeIds'));
assert.ok(presentation.keys.includes('allowedParentRelationTypeIds'));
assert.equal(presentation.label('allowedParentRelationTypeIds'),'الروابط المسموحة مع الأب');
assert.equal(presentation.label('relationTypeId'),'الرابط مع الأب');
assert.equal(presentation.cell(root,'relationTypeId'),'');
assert.equal(presentation.cell(relationColumnTree.nodes[0],'allowedChildRelationTypeIds'),'Part of');
assert.equal(presentation.cell(relationColumnTree.nodes[1],'allowedChildRelationTypeIds'),'لا أنواع مسموحة');
assert.equal(presentation.cell(root,'allowedChildRelationTypeIds'),'كل الأنواع');
assert.equal(presentation.cell(root,'allowedParentRelationTypeIds'),'كل الأنواع');
assert.equal(presentation.cell(relationColumnTree.nodes[1],'allowedParentRelationTypeIds'),'Part of');
assert.equal(presentation.cell({...leaf,shortcutTo:'root'},'allowedChildRelationTypeIds'),'');
assert.equal(presentation.cell(relationColumnTree.nodes[1],'relationTypeId'),'Part of');
assert.deepEqual(presentation.fieldInfo('relationTypeId').optionLabels,{part:'Part of',depends:'Depends on'});
await act(async()=>presentation.setFilterRule('relationTypeId',{operator:'equals',value:'part',exclude:false,caseSensitive:false}));
assert.equal(presentation.matchingExportFilters(relationColumnTree.nodes[1]),true);
assert.equal(presentation.matchingExportFilters(root),false);
await act(async()=>instance.unmount());
const taskTree={...tree,type:'tasks',nodes:[{...root,done:true},{...leaf,status:'blocked'}]};
const taskViews = {
  tree: taskTree,
  activeType: baseTypes.find((type) => type.id === 'tasks'),
  keys: ['name', 'status'],
  label: (key) => key,
  current: taskTree.nodes[0],
  levelNodes: taskTree.nodes,
  outlineRows: visibleOutline(taskTree.nodes,null,new Set(['root'])),
  visibleRows: flatten(taskTree.nodes),
};
for (const view of ['tree','grid','slides','table']) {
  const markup = render({component: WorkspaceScreen, view, extra: taskViews});
  if (view === 'table') assert.equal((markup.match(/class="node-status"/g) || []).length, 2);
  else assert.doesNotMatch(markup, /class="node-status"/, view);
  assert.match(markup, /data-task-effect="done"/, view);
}
console.log('PASS the task status appears only in its table column; completion styling remains across views');
const {quizColumnValue, quizColumns}=await import('../src/domain/trees/quiz-columns.ts');
const quizLeaf={...leaf,quiz:{points:5,kind:'choice',prompt:'Pick both',choices:['Alpha','Beta','Gamma'],correct:'0,2',correctExplanation:'Because',wrongExplanation:'Try again'}};
const quizTree={...tree,type:'quiz',nodes:[root,quizLeaf]};
assert.equal(quizColumnValue(quizLeaf,'quizCorrect',undefined,undefined,(text)=>text),'Alpha · Gamma');
assert.equal(quizColumnValue(quizLeaf,'quizYourAnswer',undefined,'1,2',(text)=>text),'Beta · Gamma');
function QuizTableProbe(){presentation=useTreePresentation(quizTree);return null;}
await act(async()=>{instance=create(React.createElement(QuizTableProbe));});
assert.ok(!presentation.keys.includes('quizPrompt'));
await act(async()=>presentation.setView('table'));
assert.ok(quizColumns.every((column)=>presentation.keys.includes(column)));
assert.equal(presentation.cell(root,'quizPoints'),'5');
assert.equal(presentation.cell(quizLeaf,'quizPrompt'),'Pick both');
assert.equal(presentation.cell(quizLeaf,'quizGrade'),'0');
assert.equal(presentation.fieldInfo('quizPoints').type,'number');
await act(async()=>presentation.setFilterRule('quizKind',{operator:'equals',value:'',values:['choice'],exclude:false,caseSensitive:false}));
assert.deepEqual(presentation.visibleRows.map(({node})=>node.id),['leaf']);
await act(async()=>instance.unmount());
const quizDirectionMarkup=render({view:'table',extra:{
  tree:quizTree,current:quizLeaf,visibleRows:flatten(quizTree.nodes),
  keys:['name','quizOptions','quizCorrect'],label:key=>key,
  cell:(n,key)=>key==='name'?n.name:key==='quizOptions'&&n.kind==='item'?'Berlin! · برلين!':key==='quizCorrect'&&n.kind==='item'?'Berlin!':'',
}});
assert.match(quizDirectionMarkup,/<bdi dir="rtl">Berlin! · برلين!<\/bdi>/);
assert.match(quizDirectionMarkup,/<bdi dir="rtl">Berlin!<\/bdi>/);
console.log('PASS quiz table columns: all question fields, text names for choices, category totals and question-type filter');
function TaskPresentationProbe({type}){presentation=useTreePresentation({...taskTree,type});return null;}
await act(async()=>{instance=create(React.createElement(TaskPresentationProbe,{type:'tasks'}));});
assert.ok(presentation.keys.includes('status'));
assert.equal(presentation.fieldInfo('status').type,'select');
assert.equal(presentation.cell(taskTree.nodes[0],'status'),'مكتملة');
await act(async()=>presentation.setFilterRule('status',{operator:'equals',value:'',values:['blocked'],exclude:false,caseSensitive:false}));
assert.deepEqual(presentation.visibleRows.map(r=>r.node.id),['leaf']);
await act(async()=>presentation.setSort({key:'status',dir:1}));
await act(async()=>instance.update(React.createElement(TaskPresentationProbe,{type:'content'})));
assert.ok(!presentation.keys.includes('status'));
assert.equal(presentation.sort,null);
assert.equal(presentation.sortActive,false);
assert.ok(presentation.matching(taskTree.nodes[0]),'stale task filter cannot hide nodes after type changes');
await act(async()=>instance.unmount());
const { useTaskCollaboration } = await import('../src/features/tree-editor/components/tasks/TaskCollaboration.tsx');
const { taskAssigneeColumn: assigneeKey } = await import('../src/domain/trees/tasks.ts');
const anotherTask={...leaf,id:'another',name:'Another task'};
const assignedTree={...taskTree,nodes:[...taskTree.nodes,anotherTask]};
const signedIn={id:'signed-in',must_change:0};
const fetchBeforeAssignment=globalThis.fetch;
const assignmentRequests=[];
globalThis.fetch=async(path,...args)=>{
  if(!String(path).startsWith('/api/task-collaboration?treeId=')) return fetchBeforeAssignment(path,...args);
  assignmentRequests.push(path);
  return new Response(JSON.stringify({
    types:[], entries:[
      {nodeId:root.id,assigneeId:'candidate'},
      {nodeId:leaf.id,assigneeId:'candidate'},
      {nodeId:anotherTask.id,assigneeId:null,hasUnavailableAssignee:true},
    ],
    candidates:[{id:'candidate',name:'Sara أحمد'}], canAssign:true,
  }));
};
function AssignedTaskProbe({viewer}){
  const collaboration=useTaskCollaboration(assignedTree,viewer,true);
  presentation=useTreePresentation(assignedTree,baseTypes,viewer?.id??null,undefined,collaboration.assignee);
  return null;
}
try{
  await act(async()=>{instance=create(React.createElement(AssignedTaskProbe,{viewer:signedIn}));});
  await act(async()=>presentation.setView('table'));
  assert.ok(presentation.keys.includes(assigneeKey));
  assert.equal(presentation.label(assigneeKey),'متولّي المهمة');
  assert.equal(presentation.cell(leaf,assigneeKey),'Sara أحمد');
  assert.equal(presentation.cell(root,assigneeKey),'');
  assert.equal(presentation.cell({...leaf,shortcutTo:'another'},assigneeKey),'');
  assert.equal(presentation.cell(anotherTask,assigneeKey),'لم يعد المسؤول متاحاً');
  const html=render({view:'table',extra:{...presentation,tree:assignedTree,view:'table',visibleRows:flatten(assignedTree.nodes)}});
  assert.match(html,/<bdi>Sara أحمد<\/bdi>/);
  await act(async()=>presentation.setFilterRule(assigneeKey,{operator:'equals',value:'Sara أحمد',exclude:false,caseSensitive:false}));
  assert.deepEqual(presentation.visibleRows.map(r=>r.node.id),['leaf']);
  await act(async()=>instance.update(React.createElement(AssignedTaskProbe,{viewer:null})));
  assert.ok(!presentation.keys.includes(assigneeKey));
  assert.equal(presentation.cell(leaf,assigneeKey),'');
  assert.equal(assignmentRequests.length,1,'no task-collaboration request as a guest');
  await act(async()=>instance.unmount());
}finally{globalThis.fetch=fetchBeforeAssignment;}
console.log('PASS task assignee column: authenticated display names, unavailable assignees, filtering and guest privacy');
const {default:ColumnFilterOptions}=await import('../src/features/tree-editor/components/table/ColumnFilterOptions.tsx');
let chosen;
function ColumnFilterProbe(){const [rule,setRule]=React.useState({operator:'equals',value:'5',exclude:false,caseSensitive:false});chosen=rule;return React.createElement(ColumnFilterOptions,{rule,type:'number',label:'Cost',options:[],onChange:setRule});}
await act(async()=>{instance=create(React.createElement(ColumnFilterProbe));});
await act(async()=>instance.root.findByProps({'aria-label':'أكبر من'}).props.onClick());assert.equal(chosen.operator,'gt');assert.equal(chosen.value,'5');
await act(async()=>instance.root.findByProps({'aria-label':'استثناء القيم المطابقة'}).props.onClick());assert.equal(chosen.exclude,true);assert.equal(chosen.operator,'gt');
assert.ok(instance.root.findByProps({'aria-haspopup':'dialog'}).props['aria-label'].includes('أكبر من'));
assert.equal(instance.root.findByProps({'aria-label':'أكبر من'}).props['aria-pressed'],true);
assert.equal(instance.root.findAllByType('dialog').length,1);
await act(async()=>instance.unmount());
console.log('PASS symbolic column filter: operator/include-exclude choices retain the value, selected state and accessible summary');
const {default:SearchControl}=await import('../src/features/tree-editor/components/toolbar/SearchControl.tsx');
const searchMarkup=render({component:SearchControl});assert.ok(searchMarkup.includes('column-filter-dialog'));assert.ok(searchMarkup.includes('البحث ضمن'));assert.ok(!searchMarkup.includes('<details'));
const {default:LogicFilterEditor}=await import('../src/features/tree-editor/components/toolbar/LogicFilterEditor.tsx');
function TextFilterLayoutProbe({advanced}) {
  const [rule, onChange]=React.useState({operator:'contains',value:'Example',exclude:false,caseSensitive:false});
  return React.createElement(ColumnFilterOptions,{
    rule,type:'text',label:'Search',options:[],onChange,
    advancedContent:advanced ? React.createElement(LogicFilterEditor,{
      current:{expressions:[{name:'first',expression:'TRUE'},{name:'second',expression:'FALSE'}],result:'second'},
      fields:[],onApply(){},
    }) : undefined,
  });
}
await act(async()=>{instance=create(React.createElement(TextFilterLayoutProbe,{advanced:true}));});
const sensitive=()=>instance.root.findByType('dialog').findAllByType('button').find(button=>button.props.children==='Aa');
const advancedToggle=()=>instance.root.findAllByType('button').find(button=>button.props.className==='dialog-advanced-toggle');
const advancedPanel=()=>instance.root.findByType('dialog').findAllByType('fieldset').find(fieldset=>fieldset.props.className==='dialog-advanced-section');
assert.equal(advancedPanel().props.hidden,true);
assert.ok(sensitive(),'case sensitivity is present without opening the advanced section');
for (let parent=sensitive().parent;parent;parent=parent.parent) assert.notEqual(parent.props.hidden,true);
await act(async()=>sensitive().props.onClick());
assert.equal(sensitive().props['aria-pressed'],true);
assert.equal(advancedPanel().props.hidden,true);
await act(async()=>advancedToggle().props.onClick({currentTarget:{}}));
assert.equal(advancedPanel().props.hidden,false);
const bindingRows=()=>instance.root.findAllByType('div').filter(el=>el.props.className==='logic-filter-binding');
const bindings=bindingRows();
assert.equal(bindings.length,2);
const nameLabel=bindings[0].findAllByType('label').find(el=>el.props.htmlFor===bindings[0].findByType('input').props.id);
const remove=bindings[0].findAllByType('button').find(el=>el.props['aria-label']==='حذف التعبير 1');
assert.equal(nameLabel.parent,remove.parent,'expression title and delete button share a row');
await act(async()=>remove.props.onClick());
assert.equal(bindingRows().length,1);
assert.equal(bindingRows()[0].findByType('input').props.value,'second');
await act(async()=>instance.update(React.createElement(TextFilterLayoutProbe,{advanced:false})));
assert.equal(advancedToggle(),undefined,'no empty advanced section on ordinary column filters');
assert.equal(sensitive().props['aria-pressed'],true);
await act(async()=>instance.unmount());
console.log('PASS filter layout: case sensitivity is immediately usable and expression deletion sits beside its label');
const preferencesMemory=new Map();
globalThis.localStorage={getItem:key=>preferencesMemory.get(key)||null,setItem:(key,value)=>preferencesMemory.set(key,value)};
globalThis.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
let quizColumnsState;
function QuizColumnsProbe(){
  quizColumnsState=useTableColumns(['name','image',...quizColumns],'guest:quiz-column-test');
  return null;
}
preferencesMemory.set('aghsan-columns-v1:guest:quiz-column-test',JSON.stringify({
  hidden:['image','quizCorrect','quizCorrectExplanation'], pinned:['name','quizPoints'],
  pinnedOrder:['name','quizPoints'],freeOrder:['name','image',...quizColumns],
}));
await act(async()=>{instance=create(React.createElement(QuizColumnsProbe));});
assert.ok(quizColumns.every((column)=>quizColumnsState.ordered.includes(column)));
assert.deepEqual(quizColumnsState.hidden,['image']);
assert.deepEqual(quizColumnsState.pinned,['name','quizPoints']);
await act(async()=>quizColumnsState.toggleVisibility('quizCorrect'));
assert.ok(!quizColumnsState.ordered.includes('quizCorrect'));
await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(QuizColumnsProbe));});
assert.ok(!quizColumnsState.ordered.includes('quizCorrect'));
assert.ok(quizColumnsState.ordered.includes('quizCorrectExplanation'));
await act(async()=>quizColumnsState.setVisibilityFor(quizColumns, true));
assert.ok(quizColumns.every((column)=>quizColumnsState.ordered.includes(column)));
await act(async()=>instance.unmount());
let columnsState;
function ColumnsProbe({identity}){columnsState=useTableColumns(['name','kind','description'],identity);return null;}
await act(async()=>{instance=create(React.createElement(ColumnsProbe,{identity:'u:tree-a'}));});
await act(async()=>columnsState.togglePin('description'));
await act(async()=>columnsState.move('description','name'));
assert.deepEqual(columnsState.pinned,['description','name']);
await act(async()=>columnsState.toggleVisibility('description'));
assert.deepEqual(columnsState.pinned,['name']);
assert.deepEqual(columnsState.hidden,['description']);
await act(async()=>instance.update(React.createElement(ColumnsProbe,{identity:'u:tree-b'})));
assert.deepEqual(columnsState.pinned,['name']);
await act(async()=>instance.update(React.createElement(ColumnsProbe,{identity:'u:tree-a'})));
assert.deepEqual(columnsState.hidden,['description']);
assert.deepEqual(columnsState.pinned,['name']);
await act(async()=>columnsState.toggleVisibility('description'));
assert.deepEqual(columnsState.pinned,['description','name']);
await act(async()=>columnsState.toggleVisibility('name'));
await act(async()=>columnsState.setVisibilityFor(['name','kind','description'], true));
assert.deepEqual(columnsState.hidden,[]);
assert.deepEqual(columnsState.pinned,['description','name']);
await act(async()=>instance.update(React.createElement(ColumnsProbe,{identity:'other:tree-a'})));
assert.deepEqual(columnsState.pinned,['name']);
await act(async()=>instance.unmount());
function RequiredColumnsProbe(){columnsState=useTableColumns(['name','status'],'u:required',['status']);return null;}
preferencesMemory.set('aghsan-columns-v1:u:required', JSON.stringify({hidden:['status']}));
await act(async()=>{instance=create(React.createElement(RequiredColumnsProbe));});
assert.ok(columnsState.ordered.includes('status'));
await act(async()=>columnsState.toggleVisibility('status'));
assert.ok(columnsState.ordered.includes('status'));
await act(async()=>columnsState.togglePin('status'));
assert.ok(columnsState.pinned.includes('status'));
await act(async()=>instance.unmount());
delete globalThis.localStorage;delete globalThis.matchMedia;
console.log('PASS unified search dialog and browser preference persistence, per-tree/user separation, saved column order restoration');
const {nodePath}=await import('../src/domain/trees/model.ts');
assert.deepEqual(nodePath([root,leaf],'leaf').map(n=>n.id),['root','leaf']);
assert.deepEqual(nodePath([root,leaf],null),[]);
assert.deepEqual(nodePath([root,leaf],'missing'),[]);
const deepNodes=Array.from({length:15000},(_,i)=>({...leaf,id:'path-'+i,parentId:i?'path-'+(i-1):null}));
assert.equal(nodePath(deepNodes,'path-14999').length,15000);
assert.equal(nodePath([{...root,parentId:'leaf'},leaf],'leaf').length,2,'corrupt cycles cannot loop forever');
const deepBreadcrumb=render({component:Breadcrumb,extra:{current:leaf,selected:'leaf',scope:'root'}});
assert.ok(deepBreadcrumb.indexOf('Root category')<deepBreadcrumb.indexOf('Leaf item'));
assert.ok(deepBreadcrumb.includes('aria-current="location"'));
let nextScope='leaf',nextSelected='leaf';
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{tree,current:leaf,scope:'root',owned:false,$tr:v=>v,setScope:v=>nextScope=v,setSelected:v=>nextSelected=v}},React.createElement(Breadcrumb)));});
await act(async()=>instance.root.findAllByType('button').find(b=>b.props.title==='Root category').props.onClick());
assert.equal(nextScope,'root');assert.equal(nextSelected,'root');
await act(async()=>instance.root.findAllByType('button')[0].props.onClick());
assert.equal(nextScope,null);assert.equal(nextSelected,null);
await act(async()=>instance.unmount());
const {default:CanvasActions}=await import('../src/features/tree-editor/components/toolbar/CanvasActions.tsx');
let nextExpanded;
const actionContext={view:'table',owned:false,multiIds:new Set(),levelNodes:[],visibleRows:[],tree,expanded:new Set(),sortActive:false,searchActive:false,$tr:v=>v,setExpanded:v=>nextExpanded=v};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:actionContext},React.createElement(CanvasActions)));});
await act(async()=>instance.root.findByProps({'aria-label':'فتح الكل'}).props.onClick());assert.deepEqual([...nextExpanded],['root']);
await act(async()=>instance.update(React.createElement(WorkspaceContext.Provider,{value:{...actionContext,expanded:nextExpanded}},React.createElement(CanvasActions))));
await act(async()=>instance.root.findByProps({'aria-label':'إغلاق الكل'}).props.onClick());assert.equal(nextExpanded.size,0);
await act(async()=>instance.update(React.createElement(WorkspaceContext.Provider,{value:{...actionContext,sortActive:true}},React.createElement(CanvasActions))));
assert.equal(instance.root.findByProps({'aria-label':'فتح الكل'}).props.disabled,true);
await act(async()=>instance.unmount());
for (const view of ['tree', 'table']) {
  for (const fullscreen of [false, true]) {
    const draw = (favoritesOnly) => React.createElement(WorkspaceContext.Provider, {
      value: {...actionContext, view, favoritesOnly, expanded:new Set(['root'])},
    }, React.createElement(CanvasActions, {fullscreen}));
    await act(async()=>{instance=create(draw(false));});
    const readButton = () => instance.root.findByProps({'data-level-action':'expand'});
    assert.equal(readButton().props.disabled, false);
    await act(async()=>instance.update(draw(true)));
    assert.equal(readButton().props.disabled, true, 'favorites keep the level action visible but disabled');
    assert.equal(readButton().props['aria-label'], 'إغلاق الكل', 'favorites preserve the existing expansion state');
    nextExpanded=undefined;
    await act(async()=>readButton().props.onClick());
    assert.equal(nextExpanded, undefined);
    await act(async()=>instance.update(draw(false)));
    assert.equal(readButton().props.disabled, false);
    await act(async()=>readButton().props.onClick());
    assert.equal(nextExpanded.size, 0);
    await act(async()=>instance.unmount());
  }
}
console.log('PASS favorites keep expand/collapse visible and disabled in tree and table, normal and fullscreen');

console.log('PASS complete iterative current-node paths, deep/corrupt trees, clickable ancestor/root navigation, table expand/collapse-all and filtered/sorted flat mode');

const operationsTable=render({view:'table'});assert(operationsTable.indexOf('table-actions')<operationsTable.indexOf('data-column-key="name"'));assert.match(operationsTable,/<td class="table-pinned table-actions"[^>]*><div class="node-buttons">/);
console.log('PASS table operations: independent first pinned column outside reorderable field headers');
const {translateText}=await import('../src/shared/i18n/i18n.ts');
const {default:UpdateNotice}=await import('../src/workspace/components/UpdateNotice.tsx');
let polls=0,reloads=0;const deferred=new Map();const oldFetch=globalThis.fetch,oldDocument=globalThis.document,oldWindow=globalThis.window,oldSetInterval=globalThis.setInterval,oldClearInterval=globalThis.clearInterval;
let remoteBuild = "2026-12-19T08:00:00.000Z";
globalThis.fetch=async()=>{polls++;return {ok:true,json:async()=>({version:remoteBuild, release:"3.5.4"})}};
globalThis.document={visibilityState:'visible',addEventListener(){},removeEventListener(){}};
globalThis.window={addEventListener(){},removeEventListener(){}};
globalThis.location={reload(){reloads++}};
globalThis.localStorage={getItem:k=>deferred.get(k)||null,setItem:(k,v)=>deferred.set(k,v)};
globalThis.setInterval=()=>7;globalThis.clearInterval=()=>{};
const notice=(dirty=false,modal=null)=>React.createElement(WorkspaceContext.Provider,{value:{language:'en',dirty,modal,busy:false,leaving:false,updateApplication:()=>{if(!dirty)location.reload()},$tr:(v,...args)=>translateText(v,'en',args)}},React.createElement(UpdateNotice));
await act(async()=>{instance=create(notice(true));});assert.equal(polls,1);const refresh=instance.root.findAllByType('button')[0];assert.equal(refresh.props.disabled,false);await act(async()=>refresh.props.onClick());assert.equal(reloads,0);
await act(async()=>instance.update(notice(false)));assert.equal(instance.root.findAllByType('button')[0].props.disabled,false);
await act(async()=>instance.update(notice(false,'import')));assert.equal(instance.root.findAllByType('button')[0].props.disabled,false);
await act(async()=>instance.root.findAllByType('button')[1].props.onClick());assert.equal(instance.toJSON(),null);assert(JSON.parse(deferred.get('aghsan-release-snooze')).until>Date.now());
await act(async()=>instance.unmount());await act(async()=>{instance=create(notice(false));});assert.equal(instance.toJSON(),null);assert.equal(reloads,0);await act(async()=>instance.unmount());
remoteBuild = "2026-12-19T09:00:00.000Z";
await act(async()=>{instance=create(notice(false));});
assert.equal(instance.root.findByType("span").children.join(""), "Update 3.5.4 is available.");
await act(async()=>instance.unmount());
globalThis.fetch=oldFetch;globalThis.document=oldDocument;globalThis.window=oldWindow;globalThis.setInterval=oldSetInterval;globalThis.clearInterval=oldClearInterval;delete globalThis.location;delete globalThis.localStorage;
console.log('PASS update UI: silent version polling, no forced reload, unsaved/dialog protection, 24-hour snooze persists across remounts');
const plainOps=render({component:WorkspaceScreen,modal:'treeOps'});assert(!plainOps.includes('transfer-group'));assert(!plainOps.includes('group="استيراد وتصدير"'));assert(plainOps.includes('>استيراد</button>'));assert(plainOps.includes('>تصدير</button>'));
const automaticImport=render({component:WorkspaceScreen,modal:'import',extra:{importFlow:{importFormat:'auto'}}});assert(!automaticImport.match(/type="file"[^>]*accept=/));assert(automaticImport.includes('field-menu-trigger'));assert(!automaticImport.includes('نسخة أغصان JSON'));assert(automaticImport.includes('معلومات الاستيراد'));assert(automaticImport.includes('دون استبدال بياناتها'));
const {default:TemplateFields}=await import('../src/features/tree-editor/components/tree-settings/TemplateFields.tsx');
let templateState;globalThis.requestAnimationFrame=fn=>fn();
function TemplateProbe(){const [options,setOptions]=React.useState({template:'{{name}}'});templateState=options;return React.createElement(WorkspaceContext.Provider,{value:{language:'en',$tr:v=>translateText(v,'en'),exportOptions:options,setExportOptions:setOptions,keys:['name','p:cost','p:color'],label:k=>({name:'Name','p:cost':'Cost','p:color':'Color'}[k])}},React.createElement(TemplateFields));}
await act(async()=>{instance=create(React.createElement(TemplateProbe));});
const chooserCheckbox=instance.root.findAllByType('input').filter(i=>i.props.type==='checkbox');await act(async()=>chooserCheckbox[0].props.onChange({target:{checked:true}}));
await act(async()=>instance.root.findByType(FieldMenu).props.onValueChange('custom'));
const customField=instance.root.findAllByType('input').find(i=>i.props.type!=='checkbox');await act(async()=>customField.props.onChange({target:{value:' — '}}));
const insertButton=instance.root.findAllByType('button').find(b=>b.children.includes('Insert selected properties'));await act(async()=>insertButton.props.onClick());assert.equal(templateState.template,'{{name}} — {{p:cost}}');assert(!templateState.template.includes('p:color'));await act(async()=>instance.unmount());delete globalThis.requestAnimationFrame;
console.log('PASS template picker UI, plain import/export menu buttons, unfiltered automatic picker and JSON label');
const destinationMarkup=render({component:WorkspaceScreen,modal:'importPreview',extra:{importFlow:{importTarget:'current',importParent:'root',importPosition:0,importNodes:[root,leaf],importNeedsPreview:false}}});assert(destinationMarkup.includes('الإدراج تحت العقدة'));assert(destinationMarkup.includes('موضع الإدراج'));assert(destinationMarkup.includes('إدراج ضمن الشجرة'));assert(!destinationMarkup.includes('<label>اسم الشجرة'));assert(destinationMarkup.includes('معلومات الاستيراد'));
const infoMarkup=render({component:WorkspaceScreen,modal:'export'});assert(infoMarkup.includes('transfer-info-button'));assert(infoMarkup.includes('<dialog'));assert(infoMarkup.includes('معلومات التصدير'));
const {useTreeEditor}=await import('../src/features/tree-editor/hooks/useTreeEditor.ts');const {importIntoTree}=await import('../src/features/import/import-into-tree.ts');let editor;
function ImportEditorProbe(){editor=useTreeEditor({id:'u',must_change:0},e=>{throw Error(e)});return null;}
await act(async()=>{instance=create(React.createElement(ImportEditorProbe));});await act(async()=>editor.setTree(tree));const original=structuredClone(tree);const staged=importIntoTree(tree,[{...leaf,id:'external',parentId:null,name:'Imported'}],[],root.id,0);await act(async()=>editor.commit(staged.nodes,staged.propertyDefinitions));assert(editor.dirty);assert.equal(editor.tree.nodes.length,3);assert.equal(editor.tree.name,original.name);await act(async()=>editor.undo());assert.deepEqual(editor.tree.nodes,original.nodes);await act(async()=>editor.redo());assert.equal(editor.tree.nodes.length,3);await act(async()=>instance.unmount());
console.log('PASS contextual import destination and undo/redo without renaming or replacing the destination tree; transfer explanations live in information dialogs');
const emptyCells=render({view:'table',extra:{keys:['name','description','image','p:zero'],cell:(_n,k)=>k==='p:zero'?0:''}});assert.equal((emptyCells.match(/class="[^"]*table-empty"/g)||[]).length,4);assert.equal((emptyCells.match(/class="table-empty-value"/g)||[]).length,4);assert.equal((emptyCells.match(/<bdi>0<\/bdi>/g)||[]).length,2);assert(!emptyCells.includes('dir="auto"'));assert(emptyCells.includes('<bdi>Root category</bdi>'));
console.log('PASS table missing values: centered markers for empty/image fields, zero stays visible and content keeps inherited application alignment');

assert(tableMarkup.includes('aria-label="خيارات الجدول"'));
assert(!tableMarkup.includes('column-visibility-dialog'));
assert.match(library, /<button[^>]+class="brand-home"[^>]+aria-label="الصفحة الرئيسية"[^>]*>[\s\S]*?class="brand-mark"[\s\S]*?<strong>أغصان<\/strong>[\s\S]*?<\/button>/);
globalThis.location={hash:''};
globalThis.document = menuDocument({documentElement:{lang:'ar',dir:'rtl',dataset:{}},title:''});
globalThis.window={addEventListener(){},removeEventListener(){}};
globalThis.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
let sidebarModal;
function LibraryRootProbe() {
  const [folderExpanded, setFolderExpanded]=React.useState(new Set(['a','child']));
  const [librarySearch,setLibrarySearch]=React.useState('');
  return React.createElement(Harness,{component:LibrarySidebar,extra:{...extra,folderExpanded,setFolderExpanded,librarySearch,setLibrarySearch,setModal:modal=>{sidebarModal=modal;}}});
}
let libraryRootFixture;
await act(async()=>{libraryRootFixture=create(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(LibraryRootProbe)));});
await act(async()=>libraryRootFixture.root.findByProps({className:'account-identity'}).props.onClick());
assert.equal(sidebarModal,'account');
const searchInput=()=>libraryRootFixture.root.findByProps({'aria-label':'بحث في المكتبة'});
const clearSearchButton=()=>libraryRootFixture.root.findAllByProps({className:'library-search-clear'});
assert.equal(clearSearchButton().length,0);
await act(async()=>searchInput().props.onChange({target:{value:'not in this library'}}));
assert.equal(clearSearchButton().length,1);
assert.ok(!libraryRootFixture.root.findAllByType('button').some(node=>node.props['aria-label']==='Workspace tree'));
await act(async()=>clearSearchButton()[0].props.onClick());
assert.equal(searchInput().props.value,'');
assert.equal(clearSearchButton().length,0);
assert.ok(libraryRootFixture.root.findAllByType('button').some(node=>node.props['aria-label']==='Workspace tree'));
const rootToggle=()=>libraryRootFixture.root.findByProps({className:'library-root-name'});
const catalog=()=>libraryRootFixture.root.findByType('nav');
const showsFolder=(name)=>catalog().findAllByType('button').some(node=>node.props['aria-label']===name);
assert.ok(showsFolder('Nested folder'));
await act(async()=>rootToggle().props.onClick({detail:1}));
assert.equal(catalog().props.hidden,true);
assert.equal(rootToggle().props['aria-expanded'],false);
await act(async()=>rootToggle().props.onClick({detail:1}));
assert.equal(catalog().props.hidden,false);
assert.ok(showsFolder('First folder'));
assert.ok(!showsFolder('Nested folder'));
await act(async()=>rootToggle().props.onClick({detail:1}));
const down={isPrimary:true,button:0,pointerId:1,clientX:10,clientY:20};
await act(async()=>rootToggle().props.onPointerDown(down));
await act(async()=>new Promise(resolve=>setTimeout(resolve,520)));
assert.equal(catalog().props.hidden,false);
assert.ok(showsFolder('Nested folder'));
await act(async()=>{rootToggle().props.onPointerUp();rootToggle().props.onClick({detail:1});});
assert.ok(showsFolder('Nested folder'),'release must not toggle the expansion closed');
await act(async()=>{rootToggle().props.onPointerDown(down);rootToggle().props.onPointerUp();rootToggle().props.onClick({detail:1});});
assert.equal(catalog().props.hidden,true);
await act(async()=>{rootToggle().props.onPointerDown(down);rootToggle().props.onPointerMove({...down,clientY:48});});
await act(async()=>new Promise(resolve=>setTimeout(resolve,520)));
assert.equal(catalog().props.hidden,true,'swipe cancels the long press');
await act(async()=>rootToggle().props.onKeyDown({key:'Enter',shiftKey:true,preventDefault(){}}));
assert.ok(showsFolder('Nested folder'));
await act(async()=>libraryRootFixture.unmount());
console.log('PASS library root: tap collapses and reopens only the first level, hold/keyboard expands all, swipe cancels');
const {default:WorkspaceActionConfirmation}=await import('../src/workspace/components/WorkspaceActionConfirmation.tsx');
for (const [modal,action] of [['confirmLogout','تسجيل الخروج'],['confirmMetaTree','الانتقال إلى الشجرة']]) {
  const calls=[];
  let fixture;
  await act(async()=>{fixture=create(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(Harness,{
    component:WorkspaceActionConfirmation,modal,
    extra:{...extra,busy:false,protect:()=>true,closeModal:()=>calls.push('cancel'),
      setModal:value=>calls.push(value),logout:()=>calls.push('logout'),openMetaTree:()=>calls.push('meta')}
  })));});
  assert.deepEqual(calls,[]);
  const buttons=fixture.root.findAllByType('button');
  assert.equal(buttons.length,2);
  assert.ok(buttons[0].children.includes(action));
  await act(async()=>buttons[1].props.onClick());
  assert.deepEqual(calls,['cancel']);
  await act(async()=>buttons[0].props.onClick());
  assert.deepEqual(calls,['cancel',null,modal==='confirmLogout'?'logout':'meta']);
  await act(async()=>fixture.unmount());
}
let rowSelected = null;
let controlOwnClick = 0;
let rowFixture;
await act(async()=>{rowFixture=create(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(Harness,{view:'table',extra:{owned:true,sortActive:false,searchActive:false,setSelected:id=>{rowSelected=id;},toggleBranchForNode:()=>{controlOwnClick++;}}})));});
const selectableRow = rowFixture.root.findAllByType('tr').find(row=>row.props['data-node-id']===root.id);
const pointer = (insideControl) => ({defaultPrevented:false,target:{closest:()=>insideControl ? {} : null}});
await act(async()=>selectableRow.props.onClick(pointer(false)));
assert.equal(rowSelected,root.id,'clicks in a normal table cell select its row');
rowSelected=null;
await act(async()=>{selectableRow.findByProps({className:'disclosure'}).props.onClick();selectableRow.props.onClick(pointer(true));});
assert.equal(controlOwnClick,1);
assert.equal(rowSelected,null,'a disclosure click does not also select the row');
await act(async()=>selectableRow.findByProps({className:'node-name'}).props.onClick());
assert.equal(rowSelected,root.id,'name button keeps accessible keyboard selection');
assert.equal(selectableRow.findAllByProps({title:'سحب للنقل والترتيب'}).length,0,'editable rows do not show a drag icon');
assert.equal(selectableRow.props.draggable,true,'the full editable table row stays draggable');
assert.equal(selectableRow.props['data-touch-drag-row'],true,'full table row handles touch drag');
assert.equal(selectableRow.findByProps({className:'node-name'}).props['data-drag-row-trigger'],true,'node title is a drag origin but remains clickable');
const mockRow={draggable:true};
selectableRow.props.onPointerDownCapture({currentTarget:mockRow,pointerType:'touch'});
assert.equal(mockRow.draggable,false,'touch uses the hold path instead of native HTML drag');
selectableRow.props.onPointerDownCapture({currentTarget:mockRow,pointerType:'mouse'});
assert.equal(mockRow.draggable,true,'a mouse can still drag the full row');

await act(async()=>rowFixture.unmount());
console.log('PASS table row selection from cells preserves button and keyboard actions');
const {default:TableSettingsPanel}=await import('../src/features/tree-editor/components/table/TableSettingsPanel.tsx');
let clearCalls = 0;
function TableSettingsProbe(){
  const [active,setActive]=React.useState(true);
  return React.createElement(Harness,{view:'table',component:TableSettingsPanel,
    extra:{owned:true,searchActive:active,sortActive:false,clearFilters:()=>{clearCalls++;setActive(false);}}});
}
await act(async()=>{rowFixture=create(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(TableSettingsProbe)));});
const optionsPanel=()=>rowFixture.root.findByProps({className:'table-settings-panel'});
assert.ok(optionsPanel().findAllByType('button').some(node=>node.props['aria-label']?.includes('تثبيت العمود')));
assert.ok(optionsPanel().findAllByType('input').some(node=>node.props.type==='checkbox'));
const tableCommandRows = () => optionsPanel().findAllByType('button')
  .filter(node => node.props.className.includes('preference-menu-option'));
assert.equal(tableCommandRows().length,2);
for (const button of tableCommandRows()) {
  assert.equal(button.findByType('svg').props['aria-hidden'],'true');
  assert.ok(button.findByType('span').children[0]);
}
const columnsLabels=optionsPanel().findAllByType('label');
assert.ok(columnsLabels.length);
for (const label of columnsLabels) {
  assert.equal(label.findByType('input').props.type,'checkbox');
  assert.ok(label.findByType('bdi').children[0]);
}
const resetButton=()=>tableCommandRows().find(node=>node.findByType('span').children.includes('مسح الفلاتر والفرز'));
assert.equal(resetButton().props.disabled,false);
await act(async()=>resetButton().props.onClick());
assert.equal(clearCalls,1);
assert.equal(resetButton().props.disabled,true,'clearing filters updates the still-mounted settings list');
await act(async()=>rowFixture.unmount());
const AuthenticationDialog=(await import('../src/features/accounts/components/AuthenticationDialog.tsx')).default;
for(const authMode of ['login','register']){
  await act(async()=>{rowFixture=create(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(Harness,{component:AuthenticationDialog,modal:'auth',extra:{authMode}})));});
  const names=rowFixture.root.findAllByProps({autoComplete:'name'});
  assert.equal(names.length,authMode==='register'?1:0);
  if(names.length){assert.equal(names[0].props.required,true);assert.equal(names[0].props.dir,undefined);}
  await act(async()=>rowFixture.unmount());
}
console.log('PASS new account asks for a display name; existing sign-in does not');

delete globalThis.matchMedia;
globalThis.fetch=async(path)=>({ok:true,json:async()=>path==='/api/preferences'
  ? {owner:null,values:{}}
  : {user:null,trees:[],folders:[],types:[]}});
let homeController;
function HomeProbe(){homeController=useWorkspaceController();return null;}
await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:"ar"},withPrompts(React.createElement(HomeProbe))));});
// Use the real editable workspace controller: selection must not act as the
// branch disclosure scope, regardless of how many checkboxes are checked.
const forest = {
  ...tree,
  nodes: [root, leaf, { ...root, id: 'other', order: 1 },
    { ...leaf, id: 'other-leaf', parentId: 'other' }],
};
const allForestIds = forest.nodes.map(node => node.id);
await act(async()=>{homeController.setUser({id:'u',email:'test@example.test',role:'user',must_change:0});homeController.setTree(forest);});
assert.equal(homeController.canEdit, true);
for (const view of ['tree', 'table']) {
  await act(async()=>{homeController.setView(view);homeController.setExpanded(new Set(['root','other']));homeController.setMultiIds(new Set(allForestIds));});
  await act(async()=>homeController.toggleBranchForNode('root'));
  assert.deepEqual([...homeController.expanded], ['other'], `${view}: only the clicked branch closes`);
  assert.deepEqual([...homeController.multiIds], allForestIds, `${view}: all nodes remain checked`);
  await act(async()=>homeController.toggleBranchForNode('root'));
  assert.deepEqual([...homeController.expanded].sort(), ['other','root'], `${view}: only the clicked branch reopens`);
}
await act(async()=>{homeController.setTree(tree);homeController.setDirty(true);});
const previousConfirm=globalThis.confirm;
globalThis.confirm=()=>false;
await act(async()=>homeController.goHome());assert.equal(homeController.tree.id,tree.id);assert.equal(homeController.dirty,true);assert.equal(homeController.leaveOpen,true);
await act(async()=>homeController.cancelLeave());assert.equal(homeController.leaveOpen,false);
globalThis.confirm=()=>true;
await act(async()=>{homeController.setDirty(false)});
await act(async()=>homeController.goHome());assert.equal(homeController.tree,null);assert.equal(homeController.dirty,false);assert.equal(homeController.sidebar,false);
globalThis.confirm=previousConfirm;
// Explicit canonical navigation returns to the workspace that opened it.
// An already-open property projection is restored rather than cleared.
let returned=0;
await act(async()=>homeController.openAdvancedPropertyTree(schemaSource,()=>returned++));
assert.equal(homeController.propertySource.id,schemaSource.id);
await act(async()=>homeController.setDirty(true));
await act(async()=>homeController.returnToPropertySource());
assert.equal(homeController.leaveOpen,true);
await act(async()=>homeController.cancelLeave());
assert.equal(homeController.propertySource.id,schemaSource.id);
assert.equal(returned,0);
await act(async()=>homeController.setDirty(false));
await act(async()=>homeController.returnToPropertySource());
assert.equal(homeController.propertySource,null);
assert.equal(returned,1);
const homeFetch=globalThis.fetch;
globalThis.fetch=async(path,...args)=>String(path)==='/api/trees?id=t'
  ? {ok:true,json:async()=>tree} : homeFetch(path,...args);
try {
  await act(async()=>{homeController.setUser(null);homeController.setTree(tree);});
  await act(async()=>homeController.openPropertyTree());
  assert.equal(homeController.propertySource.id,tree.id);
  await act(async()=>homeController.openAdvancedPropertyTree(schemaSource));
  assert.equal(homeController.propertySource.id,schemaSource.id);
  await act(async()=>homeController.returnToPropertySource());
  assert.equal(homeController.propertySource.id,tree.id);
  await act(async()=>homeController.returnToPropertySource());
  assert.equal(homeController.tree.id,tree.id);
  assert.equal(homeController.propertySource,null);
} finally {globalThis.fetch=homeFetch;}
await act(async()=>instance.unmount());
console.log('PASS home navigation: canceled confirmation preserves edits; confirmed navigation clears active tree and closes sidebar; column visibility picker is accessible');

const {useDialogNavigation}=await import('../src/workspace/hooks/useDialogNavigation.ts');
let navigation;
function DialogNavigationProbe(){navigation=useDialogNavigation();return null;}
await act(async()=>{instance=create(React.createElement(DialogNavigationProbe));});
await act(async()=>navigation.setModal('account'));
await act(async()=>navigation.openChildModal('password'));
assert.equal(navigation.modal,'password');
await act(async()=>navigation.closeModal());assert.equal(navigation.modal,'account');
await act(async()=>navigation.openChildModal('forgot'));
await act(async()=>navigation.setModal('auth'));
await act(async()=>navigation.closeModal());assert.equal(navigation.modal,null,'completed root transition clears stale account history');
await act(async()=>navigation.setModal('treeOps'));
await act(async()=>{navigation.openChildModal('import');navigation.openChildModal('importPreview');navigation.openChildModal('importPreview');});
await act(async()=>navigation.closeModal());assert.equal(navigation.modal,'import','preview refresh does not push duplicate parents');
await act(async()=>navigation.closeModal());assert.equal(navigation.modal,'treeOps');
await act(async()=>navigation.closeModal());assert.equal(navigation.modal,null);
await act(async()=>navigation.setOps('root'));
await act(async()=>navigation.openChildModal('node'));
assert.equal(navigation.ops,null);
await act(async()=>navigation.closeModal());assert.equal(navigation.ops,'root');assert.equal(navigation.modal,null);
await act(async()=>navigation.openChildModal('move'));
await act(async()=>navigation.setModal(null));
await act(async()=>navigation.closeModal());assert.equal(navigation.ops,null);assert.equal(navigation.modal,null,'completed operations never resurrect caller menus');
let restored=0;
await act(async()=>navigation.setModal('folderOps'));
await act(async()=>navigation.openChildModal('folder',()=>restored++));
await act(async()=>navigation.closeModal());assert.equal(restored,1);assert.equal(navigation.modal,'folderOps');
await act(async()=>navigation.openChildModal('folder',()=>restored++));
await act(async()=>navigation.setModal(null));
await act(async()=>navigation.closeModal());assert.equal(restored,1,'restore callbacks run on cancellation, not successful completion');
await act(async()=>instance.unmount());
const {default:CountLabel}=await import('../src/shared/ui/CountLabel.tsx');
for(const label of ['عقدة','nodes','Knoten','عقدة ظاهرة','فرع']){
 const html=renderToString(React.createElement(CountLabel,{count:0,label})).replace(/<!--.*?-->/g,'');
 assert(html.includes('>0 '+label+'</span>'));
}
assert(heading.replace(/<!--.*?-->/g,'').includes('>2 عقدة</span>'));
console.log('PASS nested dialog navigation: account and tree children return to caller, multi-level import backtracking, duplicate suppression, node-menu restoration, folder-context rollback and completed-action history clearing; count labels retain explicit spaces and numeric zero');

let moveRequest;
globalThis.fetch=async(path,options)=>{if(options?.method==='POST'&&JSON.parse(options.body).action==='moveLibrary'){moveRequest=JSON.parse(options.body);return {ok:true,json:async()=>({treeUpdates:[{id:'t',previousVersion:1,version:2,folder:'dest'}]})}}return {ok:true,json:async()=>({user:{id:'u',email:'test@example.test',must_change:0},trees:[{...tree,version:moveRequest?2:1,folder:moveRequest?'dest':null}],folders:[{id:'dest',owner:'u',name:'Destination',parent:null,color:'#abcdef',sort_order:0}],types:[],folderRevision:0})}};
await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:"ar"},withPrompts(React.createElement(HomeProbe))))});
await act(async()=>{homeController.setTree({...tree,nodes:[{...root,name:'Unsaved local edit'}]});homeController.setDirty(true)});
await act(async()=>homeController.moveLibraryItem({kind:'tree',id:'t'},'dest'));
assert.equal(moveRequest.action,'moveLibrary');assert.equal(moveRequest.treeVersions.t,1);assert(!('nodes' in moveRequest));assert.equal(homeController.tree.nodes[0].name,'Unsaved local edit');assert.equal(homeController.tree.folder,'dest');assert.equal(homeController.tree.version,2);assert.equal(homeController.dirty,true);
await act(async()=>instance.unmount());
console.log('PASS library controller: metadata-only drag move preserves unsaved node edits and dirty state while updating folder and concurrency version');
const multiColumnsMarkup=render({view:'table',extra:{fieldInfo:k=>({type:k==='color'||k==='kind'?'select':'text',options:k==='color'?['#73dcc5']:['category','item'],swatches:k==='color'})}});
assert(multiColumnsMarkup.includes('multi-filter-button'));assert(!multiColumnsMarkup.includes('خيارات الفلترة اللون'));assert(!multiColumnsMarkup.includes('خيارات الفلترة التمثيل'));
assert(!library.includes('الأشجار العامة للآخرين'));assert(!library.includes('library-touch-handle'));assert(multiColumnsMarkup.split('</thead>')[0].includes('column-title-draggable'));assert(multiColumnsMarkup.split('</thead>')[0].includes('column-sort-trigger'));assert(!multiColumnsMarkup.includes('column-reorder-grip'));assert(!multiColumnsMarkup.split('</thead>')[1].includes('lucide-grip-vertical'),'reorder grips belong to column headers, not body rows');
console.log('PASS library/table UI: shared rows live directly under folders, no extra dot handles, enum/color column comparison controls removed');

let outsideClosed=false;
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...extra,$tr:x=>x,types:[],trees:[],librarySearch:'',sidebar:true,tree:null,setSidebar:v=>{outsideClosed=v===false},libraryDropProps:()=>({}),libraryItemDropProps:()=>({}),libraryOrder:{}}},React.createElement(LibrarySidebar)));});
await act(async()=>instance.root.findByProps({className:'sidebar-backdrop'}).props.onClick());assert(outsideClosed);await act(async()=>instance.unmount());
console.log('PASS mobile sidebar: backdrop closes the library without forwarding the click to workspace actions');

const {default:NodeCard}=await import('../src/features/tree-editor/components/cards/NodeCard.tsx');
let depthCalls=0;
const cardContext={...extra,$tr:x=>x,multiIds:new Set(),selected:null,drag:{current:null},drop(){},view:'grid',depth(){depthCalls++},setSelected(){},activeType:{semantics:'content'},tree,cardFace:'image',toggleMulti(){},setShowProps(){},setOps(){}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:cardContext},React.createElement(NodeCard,{node:{...root,image:'/picture.jpg'}})));});
assert.equal(liveRoot(instance).findAllByType('img').length,1);assert.equal(instance.root.findAllByProps({className:'description'}).length,0);
await act(async()=>instance.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));await finishCardFlip(instance);assert.equal(liveRoot(instance).findAllByType('img').length,0);assert.equal(liveRoot(instance).findByProps({className:'card-face-content'}).findByType('bdi').children[0],'Root description');assert.equal(depthCalls,0);
await act(async()=>instance.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));await finishCardFlip(instance);assert.equal(liveRoot(instance).findAllByType('img').length,1);
await act(async()=>instance.update(React.createElement(WorkspaceContext.Provider,{value:{...cardContext,cardFace:'description'}},React.createElement(NodeCard,{node:{...root,image:'/picture.jpg'}}))));await finishCardFlip(instance);assert.equal(liveRoot(instance).findAllByType('img').length,0);
await act(async()=>instance.unmount());
const {default: CardFacesEditor}=await import('../src/features/tree-editor/components/cards/CardFacesEditor.tsx');
const {TransientSettings: CardTestSettings,useSettings: useCardTestSettings}=await import('../src/features/preferences/settings-store.tsx');
const metaAlias={...leaf,id:'metadata-alias',shortcutTo:leaf.id,name:'Test shortcut',relationTypeId:'part',allowedParentRelationTypeIds:['part']};
const cardMetaTree={...relationColumnTree,id:'card-meta',nodes:[...relationColumnTree.nodes,metaAlias],
  nodeAudit:{[metaAlias.id]:{createdAt:1700000000000,createdBy:{primaryName:'Private creator',arabicName:'صاحب خاص'},
    updatedAt:1700300000000,updatedBy:{primaryName:'Private updater',arabicName:'معدّل خاص'}}}};
let openOriginalCount=0, stopCount=0, cardPrefs, cardMetaPresentation;
const field = (key, expression='')=>({key,showName:true,expression});
const metaFaces={front:[field('shortcutOriginal'),field('relationTypeId'),field('allowedParentRelationTypeIds'),
  field('nodeCreatedAt'),field('nodeCreatedBy')],back:[field('nodeUpdatedAt'),field('nodeUpdatedBy')]};
function CardMetadataProbe({viewer,mode='grid',node=metaAlias}) {
  const ui=useTreePresentation(cardMetaTree,baseTypes,viewer);
  const settings=useCardTestSettings();
  cardMetaPresentation=ui;
  cardPrefs=()=>settings.set('tree:card-meta:cardFaces',metaFaces);
  return React.createElement(WorkspaceContext.Provider,{value:{...cardContext,...ui,tree:cardMetaTree,view:mode,
    openNodeShortcut:n=>{assert.equal(n.id,metaAlias.id);openOriginalCount++;return true}}},
    React.createElement(CardFacesEditor),React.createElement(NodeCard,{node}));
}
const metadataCard=(viewer,mode)=>React.createElement(CardTestSettings,{owner:viewer??'guest'},
  React.createElement(CardMetadataProbe,{viewer,mode}));
const contents=()=>liveRoot(instance).findByProps({className:'card-face-content'});
const visibleValues=()=>contents().findAllByType('bdi').map(el=>el.children.join(''));
await act(async()=>{instance=create(metadataCard('u','grid'));});
assert.equal(cardMetaPresentation.builtInCardFields.length,10);
assert.deepEqual(cardMetaPresentation.builtInCardFields.slice(-2).map(f=>f.key),['directChildCount','descendantCount']);
assert.equal(cardMetaPresentation.keys.includes('nodeCreatedBy'),false,'audit table columns are still table-only');
assert(!contents().findAllByProps({className:'card-original-link'}).length,'new fields default off');
assert(visibleValues().every(v=>!v.includes('Part of')));
const [frontMetadata,backMetadata]=instance.root.findAllByType('section')
  .filter((section)=>section.props['data-card-field-group']==='metadata');
const pickMetadata=(group,name)=>group.findAllByType('label')
  .find((label)=>label.findAllByType('bdi').some((item)=>item.children.join('')===name)).findByType('input');
assert.equal(pickMetadata(frontMetadata,'العقدة الأصلية').props.checked,false);
await act(async()=>pickMetadata(frontMetadata,'العقدة الأصلية').props.onChange({target:{checked:true}}));
assert.equal(pickMetadata(frontMetadata,'العقدة الأصلية').props.checked,true);
assert.equal(pickMetadata(backMetadata,'العقدة الأصلية').props.checked,false);
assert(visibleValues().includes(leaf.name));
await act(async()=>cardPrefs());
assert.equal(visibleValues().filter(v=>v==='Part of').length,2);
assert(visibleValues().includes('صاحب خاص'));
assert(visibleValues().includes(leaf.name));
await act(async()=>contents().findByProps({className:'card-original-link'}).props.onClick({stopPropagation(){stopCount++}}));
assert.equal(openOriginalCount,1);assert.equal(stopCount,1);
await act(async()=>instance.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
await finishCardFlip(instance);
assert(visibleValues().includes('معدّل خاص'));
assert(!visibleValues().includes('صاحب خاص'));
await act(async()=>instance.unmount());
await act(async()=>{instance=create(metadataCard('non-owner','slides'));});
await act(async()=>cardPrefs());
assert.equal(cardMetaPresentation.cell(metaAlias,'nodeCreatedBy'),'','non-owner cannot read private audit even if present in the fixture');
assert(!cardMetaPresentation.builtInCardFields.some(f=>f.key.startsWith('nodeCreated')));
assert(!visibleValues().includes('صاحب خاص'));
assert(visibleValues().includes(leaf.name));
assert(visibleValues().includes('Part of'));
await act(async()=>instance.unmount());
console.log('PASS grid/slides metadata: opt-in fields per face, original navigation, relationship values and owner-only audit');
// A face template renders only permitted references; it never exposes an audit value.
{
  let settings;
  function CardTemplateProbe() {
    settings = useCardTestSettings();
    return React.createElement(WorkspaceContext.Provider,{value:{
      ...cardContext, tree:cardMetaTree, builtInCardFields: [],
    }},React.createElement(NodeCard,{node:{...root,image:'/picture.jpg'}}));
  }
  await act(()=>{instance=create(React.createElement(CardTestSettings,{owner:'template-test'},
    React.createElement(CardTemplateProbe)));});
  await act(()=>settings.set('tree:card-meta:cardFaces',{
    front:[field('image')], back:[field('description')],
    templates:{front:'Name: {{name}}\n{{image}}{{nodeCreatedBy}}',back:'Other: {{description}}'},
  }));
  const contents=()=>liveRoot(instance).findByProps({className:'card-face-template'});
  assert.deepEqual(contents().findAllByType('bdi').map((item)=>item.children[0]),[root.name]);
  assert.equal(liveRoot(instance).findAllByType('img').length,1);
  await act(()=>instance.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
  await finishCardFlip(instance);
  assert.deepEqual(contents().findAllByType('bdi').map((item)=>item.children[0]),[root.description]);
  assert.equal(liveRoot(instance).findAllByType('img').length,0);
  await act(()=>instance.unmount());
}
const renderPreviewCard = (view, cardFace = 'image') =>
  React.createElement(WorkspaceContext.Provider, {value: {...cardContext, view, cardFace}},
    React.createElement(NodeCard, {node: {...root, image: '/picture.jpg'}}));
await act(async()=>{instance=create(renderPreviewCard('slides'));});
const slide = liveRoot(instance);
const slideHeader = slide.findByProps({className: 'card-preview-controls'});
const slideScroller = slide.findByProps({role: 'region', 'aria-label': root.name});
const slideHeaderElements = slideHeader.children.filter(child=>typeof child !== 'string');
assert.deepEqual(slideHeaderElements.map(child=>child.props.className), ['card-selection', 'card-representation-icon', 'card-title', 'card-face-indicator'], 'slide title sits between type and flip controls');
assert.equal(slideHeader.findByType('h3').findByType('bdi').children[0], root.name);
assert.equal(slideScroller.props.tabIndex, 0, 'keyboard users can scroll the slide content');
assert.equal(slideScroller.findByType('img').props.src, '/picture.jpg');
assert.equal(slideScroller.findByType('img').props.loading, 'eager');
assert.equal(slideScroller.findByType('img').props.fetchPriority, 'high');
assert.equal(slideScroller.findAllByProps({className: 'card-footer node-buttons card-action-footer'}).length, 0, 'slide actions do not scroll');
assert.equal(slide.findAllByProps({className: 'card-footer node-buttons card-action-footer'}).length, 1);
assert.equal(slideScroller.findAllByType('h3').length, 0);
await act(async()=>instance.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
await finishCardFlip(instance);
assert.equal(slideHeader.findByType('h3').findByType('bdi').children[0], root.name);
assert.equal(liveRoot(instance).findByProps({role: 'region', 'aria-label': root.name}).findByProps({className: 'card-face-content'}).findByType('bdi').children[0], root.description);
await act(async()=>instance.unmount());
await act(async()=>{instance=create(renderPreviewCard('grid'));});
assert.equal(liveRoot(instance).findByProps({className: 'card-preview-controls'}).findAllByType('h3').length, 0, 'grid keeps its title below its controls');
const gridCard = liveRoot(instance);
const gridScroll = () => liveRoot(instance).findByProps({role: 'region', 'aria-label': root.name});
assert.match(gridScroll().props.className, /^grid-card-scroll /);
assert.equal(gridScroll().findByType('img').props.src, '/picture.jpg');
assert.equal(gridScroll().findByType('img').props.loading, 'lazy');
assert.equal(gridScroll().findAllByProps({className: 'card-footer node-buttons card-action-footer'}).length, 0);
assert.equal(gridCard.findAllByProps({className: 'card-footer node-buttons card-action-footer'}).length, 1);
assert.equal(instance.root.findAllByProps({className: 'card-size-face'}).length, 0, 'bounded grid cards do not render a hidden measuring face');
await act(async()=>instance.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
await finishCardFlip(instance);
assert.equal(gridScroll().findByProps({className: 'card-face-content'}).findByType('bdi').children[0], root.description);
await act(async()=>instance.unmount());
const {default:MediaPreviewProbe}=await import('../src/features/tree-editor/components/cards/MediaPreview.tsx');
const verifiedUpload='/api/media?id=1debe07e-195d-43bd-81f9-47979433748a';
const previousMediaFetch=globalThis.fetch;
let metadataFetches=0;
globalThis.fetch=async()=>{metadataFetches++;return {ok:false}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{
  ...cardContext,tree:{...tree,imageAttachments:{[verifiedUpload]:true}},
}},React.createElement(MediaPreviewProbe,{src:verifiedUpload,label:'Uploaded image',priority:true})))});
assert.equal(instance.root.findByType('img').props.src,verifiedUpload);
assert.equal(metadataFetches,0,'recognized uploads never block on a HEAD request before drawing');
await act(async()=>instance.unmount());
globalThis.fetch=previousMediaFetch;
console.log('PASS separate slide and grid content scrolling, fixed actions, and card faces');
const {default:DraftsDialog}=await import('../src/features/drafts/components/DraftsDialog.tsx');
const drafts=[{key:'a',owner:'u',treeId:'a',updated:1,tree:{name:'Draft alpha'}},{key:'b',owner:'u',treeId:'b',updated:1,tree:{name:'Draft beta'}},{key:'v',owner:'v',treeId:'a',updated:1,tree:{name:'Hidden draft'}}];
const scopedDrafts=render({component:DraftsDialog,extra:{...extra,draftItems:drafts,draftTreeId:'a'}});assert(scopedDrafts.includes('Draft alpha'));assert(!scopedDrafts.includes('Draft beta'));assert(!scopedDrafts.includes('Hidden draft'));assert(scopedDrafts.includes('حذف المسودة'));
const allDrafts=render({component:DraftsDialog,extra:{...extra,draftItems:drafts,draftTreeId:null}});assert(allDrafts.includes('Draft alpha'));assert(allDrafts.includes('Draft beta'));
console.log('PASS card faces and drafts: individual image/description flip, global face reset, no accidental depth navigation, tree-scoped archive, all-account archive and private owner filtering');
await act(async()=>{instance=create(React.createElement(PresentationProbe));});assert.equal(presentation.cardFace,'image');await act(async()=>presentation.toggleCardFace());assert.equal(presentation.cardFace,'description');await act(async()=>presentation.toggleCardFace());assert.equal(presentation.cardFace,'image');await act(async()=>instance.unmount());
console.log('PASS tree-wide face toggle: image to description and back without changing node content');
const {default:TreeViewTabs}=await import('../src/features/tree-editor/components/toolbar/TreeViewTabs.tsx');
function RepeatedViewProbe({compact}){
  const [view,setView]=React.useState('table');
  const [cardFace,setCardFace]=React.useState('image');
  return React.createElement(WorkspaceContext.Provider,{value:{
    $tr:message=>message,view,setView,
    toggleCardFace:()=>setCardFace(face=>face==='image'?'description':'image')
  }},React.createElement(TreeViewTabs,{compact}),React.createElement('output',null,cardFace));
}
for (const compact of [false,true]) {
  await act(async()=>{instance=create(React.createElement(RepeatedViewProbe,{compact}));});
  const choose=async name=>act(async()=>instance.root.findAllByType('button')
    .find(button=>button.props['aria-label']===name).props.onClick());
  const face=()=>instance.root.findByType('output').children[0];
  await choose('جدول');
  assert.equal(face(),'image','reselecting table does not flip');
  for (const name of ['شبكي','شرائح']) {
    await choose(name);
    assert.equal(face(),'image','first click switches view without flipping');
    assert.equal(instance.root.findAllByType('button').find(button=>button.props['aria-label']===name).props['aria-pressed'],true);
    await choose(name);
    assert.equal(face(),'description','active view flips to back');
    await choose(name);
    assert.equal(face(),'image','same button returns to front');
  }
  await act(async()=>instance.unmount());
}

{
  const historyCalls = [];
  const renderTabs = (showHistory, canUndo, canRedo) => React.createElement(
    WorkspaceContext.Provider,
    { value: {
      $tr: msg => msg, view: 'tree', canEdit: true, busy: false,
      past: canUndo ? [{}] : [], future: canRedo ? [{}] : [],
      undo: () => historyCalls.push('undo'), redo: () => historyCalls.push('redo'),
    }},
    React.createElement(TreeViewTabs, { compact: true, showHistory }),
  );
  const buttons = () => instance.root.findAllByType('button');
  const views = () => buttons().map(button => button.props['data-layout-view']).filter(Boolean);
  await act(async () => { instance = create(renderTabs(false, true, false)); });
  assert.deepEqual(views(), ['tree', 'table', 'grid', 'slides']);
  await act(async () => instance.update(renderTabs(true, true, false)));
  assert.deepEqual(views(), ['tree', 'table']);
  assert.deepEqual(buttons().slice(2).map(button => button.props.disabled), [false, true]);
  await act(async () => buttons()[2].props.onClick());
  await act(async () => instance.update(renderTabs(true, false, true)));
  assert.deepEqual(buttons().slice(2).map(button => button.props.disabled), [true, false]);
  await act(async () => buttons()[3].props.onClick());
  assert.deepEqual(historyCalls, ['undo', 'redo']);
  await act(async () => instance.update(renderTabs(false, false, true)));
  assert.deepEqual(views(), ['tree', 'table', 'grid', 'slides']);
  await act(async () => instance.unmount());
  console.log('PASS mobile fullscreen edit swaps grid and slides for undo and redo');
}


// A single selected node survives view switches, even inside a deeper branch.
const otherRoot = {...root,id:'other-root',order:1};
const secondLeaf = {...leaf,id:'second-leaf',order:1};
const navigationTree = {...tree,id:'selection-fixture',nodes:[root,leaf,secondLeaf,otherRoot]};
function SharedSelectionProbe(){presentation=useTreePresentation(navigationTree);return null;}
await act(async()=>{instance=create(React.createElement(SharedSelectionProbe));});
await act(async()=>presentation.setSelected(otherRoot.id));
await act(async()=>presentation.setView('slides'));
assert.equal(presentation.levelNodes[presentation.slide].id,otherRoot.id);
await act(async()=>presentation.setInspectorCollapsed(true));
await act(async()=>presentation.setSlide(index=>index-1));
assert.equal(presentation.selected,root.id);
assert.equal(presentation.inspectorCollapsed,true,'slide navigation does not reopen the inspector');
await act(async()=>presentation.setView('table'));
assert.equal(presentation.selected,root.id);
await act(async()=>presentation.setSelected(secondLeaf.id));
await act(async()=>presentation.setView('grid'));
assert.equal(presentation.scope,root.id);
assert.equal(presentation.selected,secondLeaf.id);
await act(async()=>presentation.setView('slides'));
assert.equal(presentation.levelNodes[presentation.slide].id,secondLeaf.id);
await act(async()=>presentation.setSlide(index=>index-1));
assert.equal(presentation.selected,leaf.id);
await act(async()=>presentation.setView('tree'));
assert.equal(presentation.selected,leaf.id);
assert(presentation.outlineRows.some(({node})=>node.id===leaf.id));
await act(async()=>presentation.depth(root));
assert.equal(presentation.selected,root.id,'entering a branch preserves the branch context');
assert.equal(presentation.slide,0);
assert(presentation.outlineRows.some(({node})=>node.id===otherRoot.id),'entering a branch in tree view keeps other branches');
await act(async()=>presentation.setExpanded(new Set()));
await act(async()=>presentation.depth(leaf));
assert.equal(presentation.selected,leaf.id);
assert(presentation.outlineRows.some(({node})=>node.id===leaf.id),'a nested target is revealed even if its parent was collapsed');
assert(presentation.outlineRows.some(({node})=>node.id===otherRoot.id),'entering a leaf does not hide the rest of the tree');
await act(async()=>presentation.setView('table'));
assert(presentation.visibleRows.some(({node})=>node.id===otherRoot.id),'table retains unrelated branches');
await act(async()=>presentation.depth(root));
assert(presentation.visibleRows.some(({node})=>node.id===secondLeaf.id),'table opens the entered branch');
assert(presentation.visibleRows.some(({node})=>node.id===otherRoot.id),'table retains full tree after entering branch');
await act(async()=>presentation.setView('grid'));
assert.deepEqual(new Set(presentation.levelNodes.map(node=>node.id)),new Set([leaf.id,secondLeaf.id]),'grid still shows only the entered level');
await act(async()=>presentation.setView('slides'));
assert(presentation.levelNodes.every(node=>node.parentId===root.id),'slides still show only the entered level');
await act(async()=>instance.unmount());
console.log('PASS shared selection and full tree/table context, while grid and slides retain branch depth');


async function finishCardFlip(instance){for(let i=0;i<2;i++){const element={};await act(async()=>flipSurface(instance).props.onAnimationEnd({target:element,currentTarget:element}));}}

function liveRoot(instance){return instance.root.findAllByProps({className:"card-live-face"})[0]||instance.root;}

function flipSurface(instance){return instance.root.findAll(n=>typeof n.props.className==='string' && n.props.className.includes('card-fixed-faces'))[0];}

// Grouping operations must preserve read-only and clipboard permissions.
const {default:NodeOperations}=await import('../src/features/tree-editor/components/node-actions/NodeOperations.tsx');
for(const owned of [false,true]){
 const html=render({component:NodeOperations,extra:{...extra,owned,ops:root.id,clipboard:{root:'leaf',tree:'t'}}});
 assert(html.includes('دخول إلى الفروع'));assert(html.includes('نسخ الفرع'));
 assert.equal(html.includes('حذف مع كل الفروع'),owned);assert.equal(html.includes('لصق كفرع'),owned);
 const menu=render({component:WorkspaceScreen,modal:'treeOps',extra:{...extra,owned,clipboard:{root:'leaf',tree:'t'}}});
 assert(menu.includes('تصدير'));assert.equal(menu.includes('>حذف الشجرة</button>'),owned);assert.equal(menu.includes('لصق في المستوى الحالي'),owned);
}
const draftIcons=render({component:DraftsDialog,extra:{...extra,draftItems:drafts,draftTreeId:null}});
assert.equal((draftIcons.match(/aria-label="حذف المسودة"/g)||[]).length,2);assert(!draftIcons.includes('>حذف المسودة</button>'),'draft deletion is an accessible icon without a text button');
console.log('PASS grouped operations: public copy/view retained, editing/paste/delete limited to owners, draft delete icons stay labelled');

// A virtual meta root shares the editor but never offers root deletion or publication.
const metaTree={...tree,id:'meta_u',name:'إدارة متقدمة',visibility:'private',nodes:[{...root,id:'folder:f'}, {...leaf,id:'tree:t',parentId:'folder:f'}]};
assert.ok(render({component:WorkspaceScreen,modal:'settings',extra:{user:null}}).includes('أشجار الأصول'));
assert.ok(render({component:WorkspaceScreen,modal:'settings',extra}).includes('أشجار الأصول'));
const {default:TreeOpsDialog}=await import('../src/features/tree-editor/components/tree-settings/TreeOpsDialog.tsx');
const metaMenu=render({component:() => withPrompts(React.createElement(TreeOpsDialog)),modal:'treeOps',extra:{...extra,tree:metaTree}});
assert.ok(!metaMenu.includes('حذف الشجرة'));
assert.ok(!metaMenu.includes('نشر للعامة'));
assert.ok(!metaMenu.includes('إعادة تسمية'));
assert.ok(metaMenu.includes('خصائص الشجرة'));
assert.ok(metaMenu.includes('تصدير'));
for(const view of ['tree','grid','table','slides'])
  assert.ok(render({component:TreeCanvas,view,extra:{...extra,tree:metaTree,levelNodes:metaTree.nodes,outlineRows:metaTree.nodes.map(node=>({node,depth:0})),visibleRows:metaTree.nodes.map(node=>({node,depth:0}))}}).includes('folder:f'),view);
console.log('PASS meta UI: signed-in settings entry, protected root operations and four ordinary editor views');

assert.match(tableMarkup,/class="column-resize-handle" role="separator" aria-orientation="vertical"/);
const treeCreation = render({component:WorkspaceScreen,modal:'tree'});
assert.match(treeCreation, /<header class="modal-title dialog-header">[\s\S]*?aria-label="معلومات إنشاء الشجرة"/);
const treeCreationDialog = treeCreation.match(/<dialog\b[^>]*>[\s\S]*?<\/dialog>/g)?.find(html => html.includes('معلومات إنشاء الشجرة'));
assert.ok(treeCreationDialog, "tree-creation dialog is present");
assert.doesNotMatch(treeCreationDialog, /class="dialog-advanced-toggle"/, "tree creation has no advanced fields");
assert.match(treeCreationDialog, /aria-label="ترجمة البيانات"/, "tree-name translation stays available");
assert.match(treeCreation, /<button[^>]+type="button"[^>]+aria-label="أنشئ مجلدًا جديدًا"[^>]*><svg[^>]*aria-hidden="true"/);
assert.doesNotMatch(treeCreation, /<option[^>]*>أنشئ مجلدًا جديدًا<\/option>/);
assert.ok(!treeCreation.includes((await import('../src/shared/i18n/translations.ts')).messages.newTreesArePrivatePublicAccessRequires));
const folderCreation = render({component:WorkspaceScreen,modal:'folder',extra:{...extra,folderForm:{...extra.folderForm,id:null,name:''}}});
assert.match(folderCreation, /<button[^>]+aria-label="ترجمة البيانات"/);
assert.match(folderCreation, /class="button folder-picker-create" aria-label="أنشئ مجلدًا جديدًا"/);
assert.ok(!folderCreation.includes((await import('../src/shared/i18n/translations.ts')).messages.changingTheParentMovesThisFolderWith));
const localizedTree = {...tree,localizedName:{source:tree.name,variants:{ar:'شجرتي المترجمة'}}};
assert.match(render({component:TreeHeading,extra:{...extra,trees:[localizedTree]}}), /شجرتي المترجمة/);
assert.match(render({component:LibrarySidebar,extra:{...extra,trees:[localizedTree],librarySearch:'المترجمة'}}), /شجرتي المترجمة/);

const existingParent = {id:'parent',parent:null,name:'Existing parent',color:'#abcdef',sort_order:0};
const nestedFolder = {id:'new-folder',parent:existingParent.id,name:'From the tree dialog',color:'#abcdef',sort_order:0};
const higherFolder = {id:'higher-folder',parent:existingParent.id,name:'New parent draft',color:'#abcdef',sort_order:0};
const workspaceFetch = globalThis.fetch;
const {SettingsStore:TreeTestSettings} = await import('../src/features/preferences/settings-store.tsx');
let creationController, pushedFolder;
const createdFolders = [];
globalThis.fetch = async (path,options) => {
  if (path === '/api/preferences') return {ok:true,json:async()=>({owner:'u',values:{}})};
  if (path === '/api/workspace' && options?.method === 'POST') {
    pushedFolder = JSON.parse(options.body);
    const folder = pushedFolder.name === higherFolder.name ? higherFolder : {...nestedFolder,parent:pushedFolder.parent};
    createdFolders.push(folder);
    return {ok:true,json:async()=>({id:folder.id,revision:createdFolders.length})};
  }
  return {ok:true,json:async()=>({user:{id:'u',email:'test@example.test',role:'user',must_change:0},
    trees:[],folders:[existingParent,...createdFolders],
    types:baseTypes,folderRevision:createdFolders.length})};
};
const {default:TreeCreateForm} = await import('../src/features/tree-editor/components/tree-settings/TreeDialog.tsx');
const {default:FolderCreateForm} = await import('../src/features/library/components/FolderDialog.tsx');
function TreeWithFolderProbe(){
  creationController = useWorkspaceController();
  return React.createElement(WorkspaceContext.Provider,{value:creationController},React.createElement(TreeCreateForm),React.createElement(FolderCreateForm));
}
await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(TreeTestSettings,null,withPrompts(React.createElement(TreeWithFolderProbe)))));});
await act(async()=>{
  creationController.setNewTree({ name:'Unsaved tree name',type:'tasks',folder:existingParent.id });
  creationController.setModal('tree');
});
const openFolder = () => instance.root.findByProps({ className: 'button folder-picker-create' }).props.onClick();
const treeExample = () => instance.root.findAllByType('input').find(input => input.props['aria-describedby']);
await act(async()=>treeExample().props.onChange({target:{checked:true}}));
await act(async()=>openFolder());
assert.equal(creationController.modal,'folderFromTree');
assert.equal(creationController.folderForm.parent,existingParent.id);
await act(async()=>creationController.closeModal());
assert.equal(pushedFolder,undefined);
assert.equal(creationController.modal,'tree');
assert.equal(treeExample().props.checked,true);
await act(async()=>openFolder());
await act(async()=>creationController.setFolderForm(form=>({...form,name:nestedFolder.name})));
const submitFolder = (name) => {
  const form = instance.root.findAllByType('form').find(form =>
    form.findAllByType('input').some(input=>input.props.value===name));
  form.props.onSubmit({preventDefault(){}});
};
await act(async()=>openFolder());
assert.equal(creationController.modal,'folderParent');
assert.equal(creationController.folderForm.parent,existingParent.id);
await act(async()=>openFolder());
assert.equal(creationController.dialogDepth,3,'same titled parent form allows a deeper draft');
await act(async()=>creationController.closeModal());
assert.equal(creationController.modal,'folderParent');
await act(async()=>creationController.closeModal());
assert.equal(creationController.folderForm.name,nestedFolder.name);
assert.equal(creationController.folderForm.parent,existingParent.id);
assert.equal(pushedFolder,undefined);
await act(async()=>openFolder());
await act(async()=>creationController.setFolderForm(form=>({...form,name:higherFolder.name})));
await act(async()=>submitFolder(higherFolder.name));
assert.equal(pushedFolder.parent,existingParent.id);
assert.equal(creationController.modal,'folderFromTree');
assert.equal(creationController.folderForm.name,nestedFolder.name);
assert.equal(creationController.folderForm.parent,higherFolder.id);
await act(async()=>submitFolder(nestedFolder.name));
assert.equal(pushedFolder.action,'folder');
assert.equal(pushedFolder.parent,higherFolder.id);
assert.equal(creationController.modal,'tree');
assert.deepEqual(creationController.newTree,{name:'Unsaved tree name',type:'tasks',folder:nestedFolder.id});
assert.equal(treeExample().props.checked,true);
assert(creationController.folderExpanded.has(existingParent.id));
assert(instance.root.findAllByType(FieldMenu).some(menu=>optionsOf(menu).includes(nestedFolder.id)));
const customizeExample = instance.root.findAllByType('input').find(input =>
  input.props.type === 'checkbox' && !input.props['aria-describedby']);
await act(async()=>customizeExample.props.onChange({target:{checked:true}}));
const sampleField = (name) => instance.root.findByProps({name, type:'number'});
await act(async()=>sampleField('nodes').props.onChange({target:{value:'12'}}));
await act(async()=>sampleField('depth').props.onChange({target:{value:'5'}}));
assert.equal(sampleField('shortcuts').props.max, 7);
assert.equal(sampleField('relations').props.max, 11);
const { messages: sampleMessages } = await import('../src/shared/i18n/translations.ts');
const importFromCreate = instance.root.findAllByType('button').find(button => button.props['aria-label'] === creationController.$tr(sampleMessages.import));
assert.equal(importFromCreate.props.type,'button');
await act(async()=>importFromCreate.props.onClick());
assert.equal(creationController.modal,'import');
assert.equal(creationController.importFlow.importTarget,'new');
await act(async()=>creationController.closeModal());
assert.equal(creationController.modal,'tree');
assert.equal(sampleField('nodes').props.value,12);

await act(async()=>instance.unmount());
globalThis.fetch=workspaceFetch;
console.log('PASS folder creation from a tree draft: cancel has no side effects; saving selects the new folder without changing the draft name, type, or example option');

const treeFormatting={density:'compact',spacing:'wide',guides:true};
const outlineFormatting=render({view:'tree',extra:{outlineFormat:treeFormatting}});
assert.match(outlineFormatting,/data-outline-density="compact" data-outline-guides="true"/);
assert.match(outlineFormatting,/--ui-node-indent:46px/);
assert.match(outlineFormatting,/class="outline-depth-guides"/);
const hiddenSlideCount=render({view:'slides',extra:{slideFormat:{counter:false,image:'cover',transition:false}}});
assert.match(hiddenSlideCount,/data-slide-image-fit="cover"/);
assert.doesNotMatch(hiddenSlideCount,/slide-position-count/);
assert.match(hiddenSlideCount,/slide-controls/);

let cardBranchOpened = '', fullDetailOpened = '';
const liveGestureCard = React.createElement(WorkspaceContext.Provider, {
  value: {...cardContext, view:'grid', depth(node){cardBranchOpened=node.id;}},
}, React.createElement(NodeCard,{node:root,onOpenFullDetails(node){fullDetailOpened=node.id;}}));
await act(async()=>{instance=create(liveGestureCard)});
const cardArticle = () => instance.root.findByType('article');
const targetFor = interactive => ({closest: () => interactive ? {} : null});
const eventFor = (time, interactive=false) => ({timeStamp:time,detail:1,clientX:40,clientY:50,target:targetFor(interactive),preventDefault(){},stopPropagation(){}});
await act(async()=>cardArticle().props.onDoubleClick(eventFor(10,true)));
assert.equal(fullDetailOpened,'','double-clicking a control does not trigger the details dialog');
await act(async()=>cardArticle().props.onDoubleClick(eventFor(20)));
assert.equal(fullDetailOpened,'','desktop double click does not open details on a branch');
assert.equal(cardBranchOpened,root.id,'double click enters grid branches');
cardBranchOpened='';
fullDetailOpened='';
await act(async()=>cardArticle().props.onPointerDownCapture({pointerType:'touch'}));
await act(async()=>cardArticle().props.onClick(eventFor(100)));
assert.equal(fullDetailOpened,'','one tap only selects');
await act(async()=>cardArticle().props.onClick(eventFor(240)));
assert.equal(fullDetailOpened,root.id,'two nearby taps open the full details');
assert.equal(cardBranchOpened,'','double tap does not enter the branch');
await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{
  value:{...cardContext,view:'slides',depth(node){cardBranchOpened=node.id;}},
},React.createElement(NodeCard,{node:root,onOpenFullDetails(node){fullDetailOpened=node.id;}})))});
fullDetailOpened='';
await act(async()=>cardArticle().props.onDoubleClick(eventFor(10)));
assert.equal(cardBranchOpened,root.id,'slide double click enters the branch');
assert.equal(fullDetailOpened,'','slide branch does not open details');
await act(async()=>instance.unmount());


// The checkbox in slide formatting controls the slide-specific preference.
{
  const { ViewFormatDialog } = await import('../src/features/tree-editor/components/toolbar/ViewFormatControl.tsx');
  const target = () => React.createElement(ViewFormatDialog, { open: true, mode: 'slides', onClose() {} });
  let flipPreference;
  await act(() => {
    instance = create(React.createElement(Preferences, {initialLanguage: "ar"},
      React.createElement(Harness, { component: target, view: 'slides', extra: {
        ...extra, slideFlipOnClick: true, ownSlideFlipOnClick: true, setSlideFlipOnClick: (value) => { flipPreference = value; },
      } })));
  });
  const group = instance.root.findByProps({ className: 'slide-format-fields' });
  const label = group.findAllByType('label').find(({children}) =>
    children.some((text) => text === 'قلب البطاقة بالضغط عليها'));
  const check = label.findByType('input');
  assert.equal(check.props.checked, true);
  await act(() => check.props.onChange({ target: { checked: false } }));
  assert.equal(flipPreference, false);
  await act(() => instance.unmount());
}

// Each card view opts in independently and keeps the swipe and details behavior.
{
  const { validPreferenceKey, validatePreferenceValue } =
    await import('../src/shared/preferences/preference-keys.ts');
  for (const pref of ['tree:t:gridFlipOnClick', 'tree:t:slideFlipOnClick']) {
    assert.equal(validPreferenceKey(pref), true);
    assert.equal(validatePreferenceValue(false, pref), 'false');
    assert.equal(validatePreferenceValue(true, pref), 'true');
    assert.throws(() => validatePreferenceValue('true', pref));
  }
  const click = eventFor;
  let details = 0;
  let selectedCard = '';
  async function mount(view, gridFlipOnClick, slideFlipOnClick = false, node = root) {
    await act(() => {
      instance = create(React.createElement(WorkspaceContext.Provider, {
        value: { ...cardContext, view, gridFlipOnClick, slideFlipOnClick, selected: '', setSelected(id) { selectedCard = id; } },
      }, React.createElement(NodeCard, { node, onOpenFullDetails() { details++; } })));
    });
  }
  async function finishFlip() {
    const target = {};
    for (let i = 0; i < 2; i++) {
      const fx = instance.root.findAllByType('div').find(({props}) =>
        props.className?.startsWith('card-fixed-faces '));
      await act(() => fx.props.onAnimationEnd({target, currentTarget: target}));
    }
  }
  const pointer = (kind, x = 40) => ({
    button: 0, isPrimary: true, pointerId: 7, pointerType: kind, clientX: x, clientY: 50,
  });
  for (const [view, enabled] of [['grid', false], ['slides', true]]) {
    await mount(view, enabled);
    await act(() => cardArticle().props.onClick(click(10)));
    await finishFlip();
    assert.equal(cardArticle().props['data-card-face'], 'front');
    await act(() => instance.unmount());
  }
  await mount('grid', false, true);
  await act(() => cardArticle().props.onClick(click(10)));
  await finishFlip();
  assert.equal(cardArticle().props['data-card-face'], 'front', 'slide preference never affects grid');
  await act(() => instance.unmount());
  await mount('slides', false, true);
  await act(() => cardArticle().props.onPointerDownCapture(pointer('touch')));
  await act(() => cardArticle().props.onPointerMoveCapture(pointer('touch', 80)));
  await act(() => cardArticle().props.onClick(click(10)));
  await finishFlip();
  assert.equal(cardArticle().props['data-card-face'], 'front', 'a slide swipe never flips the card');
  await act(() => cardArticle().props.onPointerDownCapture(pointer('touch')));
  await act(() => cardArticle().props.onClick(click(100)));
  await finishFlip();
  assert.equal(cardArticle().props['data-card-face'], 'back', 'a slide tap flips with its preference enabled');
  await act(() => cardArticle().props.onPointerDownCapture(pointer('touch')));
  await act(() => cardArticle().props.onClick(click(200)));
  await finishFlip();
  assert.equal(details, 1, 'slide double-tap opens details without another flip');
  assert.equal(cardArticle().props['data-card-face'], 'back');
  await act(() => instance.unmount());
  details = 0;
  await mount('grid', true, false, leaf);
  await act(() => cardArticle().props.onClick(click(10, true)));
  await finishFlip();
  assert.equal(cardArticle().props['data-card-face'], 'front', 'interactive descendants do not flip');
  await act(() => cardArticle().props.onPointerDownCapture(pointer('mouse')));
  await act(() => cardArticle().props.onClick(click(20)));
  await finishFlip();
  assert.equal(selectedCard, leaf.id, 'body click still selects');
  assert.equal(cardArticle().props['data-card-face'], 'back', 'body click flips the current card');
  await act(() => cardArticle().props.onClick({...click(30), detail: 2}));
  await act(() => cardArticle().props.onDoubleClick(click(30)));
  await finishFlip();
  assert.equal(details, 1, 'double-click still opens details');
  assert.equal(cardArticle().props['data-card-face'], 'back', 'second mouse click does not flip again');
  await act(() => cardArticle().props.onPointerDownCapture(pointer('touch')));
  await act(() => cardArticle().props.onPointerMoveCapture(pointer('touch', 80)));
  await act(() => cardArticle().props.onClick(click(400)));
  await finishFlip();
  assert.equal(cardArticle().props['data-card-face'], 'back', 'swipe and drag do not flip');
  await act(() => cardArticle().props.onPointerDownCapture(pointer('touch')));
  await act(() => cardArticle().props.onClick(click(500)));
  await finishFlip();
  assert.equal(cardArticle().props['data-card-face'], 'front', 'first touch flips');
  await act(() => cardArticle().props.onPointerDownCapture(pointer('touch')));
  await act(() => cardArticle().props.onClick(click(610)));
  await finishFlip();
  assert.equal(details, 2, 'double-tap still opens details');
  assert.equal(cardArticle().props['data-card-face'], 'front', 'second touch does not flip again');
  const target = {};
  await act(() => cardArticle().props.onKeyDown({
    key: ' ', target, currentTarget: target, preventDefault() {}, stopPropagation() {},
  }));
  await finishFlip();
  assert.equal(cardArticle().props['data-card-face'], 'back', 'Space flips the focused card');
  await act(() => instance.unmount());
}

const { default: TrainingWorkspace } = await import('../src/features/training/TrainingWorkspace.tsx');
const { makeTrainingTree, nextStep, tourSteps, targetFolderId, closedBranchId, trainingOwner } = await import('../src/features/training/training-tour.ts');
const { validateNodes } = await import('../src/domain/trees/model.ts');
const tutorial = makeTrainingTree(text => text);
assert.equal(tutorial.owner, trainingOwner);
assert.equal(validateNodes(tutorial.nodes).length, 7);
assert.ok(tutorial.nodes.some(({ parentId }) => parentId === closedBranchId));
assert.ok(tutorial.nodes.some(({ parentId }) => parentId === targetFolderId));
assert.equal(nextStep('done'), 'done');
assert.deepEqual(tourSteps.slice(0,-1).map(nextStep), tourSteps.slice(1));
const tourMarkup = renderToString(React.createElement(Preferences,{initialLanguage:"ar"},
  withPrompts(React.createElement(TrainingWorkspace, { onExit() {} }))));
assert.match(tourMarkup, /data-tour-step="intro"/);
assert.match(tourMarkup, /ابدأ التدريب/);
assert.match(tourMarkup, /رحلة نهاية الأسبوع/);
assert.doesNotMatch(tourMarkup, /مشاركة الشجرة|حفظ التغييرات/);
assert.match(render({component:WorkspaceScreen,modal:'settings'}), /جولة تدريبية/);
console.log('PASS guided tour: opt-in settings entry, separate seven-node fixture, all exercise transitions and no publication controls');

const { managedConfigKey, defaultManagementConfig, normalizeManagementConfig, shiftOrder } =
  await import('../src/shared/preferences/management-config.ts');
const { managedKeyCommand, managedShortcutProps } = await import('../src/features/tree-editor/editor-shortcuts.ts');
const { validPreferenceKey, validatePreferenceValue } = await import('../src/shared/preferences/preference-keys.ts');
const { TransientSettings, useSettings: useTransientSettings } = await import('../src/features/preferences/settings-store.tsx');
const mg = normalizeManagementConfig({
  groups: ['search','search','unknown','views'],
  utilities: {desktop: ['translation','favorites']},
  hidden: {desktop: ['favorites','unknown'], compact: ['translation']},
  shortcuts: {add:'digit4', save:'digit4', undo:'off', unknown:'digit3', redo:'digit9'},
});
assert.deepEqual(mg.groups, ['search','views','selection','utilities','edit']);
assert.deepEqual(mg.utilities.desktop, ['translation','favorites','savedViews','results']);
assert.deepEqual(mg.hidden.desktop, ['favorites']);
assert.deepEqual(mg.hidden.compact, ['translation']);
assert.deepEqual(mg.shortcuts,{add:'digit4',undo:'off',redo:'digit9'});
assert.deepEqual(shiftOrder(mg.groups,'search',-1),mg.groups);
assert.equal(shiftOrder(mg.groups,'search',1)[1],'search');
assert.equal(validPreferenceKey(managedConfigKey),true);
assert.deepEqual(JSON.parse(validatePreferenceValue(mg,managedConfigKey)),mg);
const keysEvent = (overrides) => ({altKey:false,ctrlKey:false,metaKey:false,shiftKey:false,key:"",code:"",repeat:false,isComposing:false,defaultPrevented:false,...overrides});
assert.equal(managedKeyCommand(keysEvent({altKey:true,shiftKey:true,code:'Digit4'}),mg.shortcuts),'add');
assert.equal(managedKeyCommand(keysEvent({ctrlKey:true,key:'Enter'}),mg.shortcuts),null);
assert.equal(managedKeyCommand(keysEvent({ctrlKey:true,key:'z',code:'KeyZ'}),mg.shortcuts),null);
assert.equal(managedKeyCommand(keysEvent({ctrlKey:true,key:'s',code:'KeyS'}),mg.shortcuts),'save');
assert.equal(managedShortcutProps('Add','add',mg.shortcuts)['aria-keyshortcuts'],'Alt+Shift+4');
assert.equal(managedShortcutProps('Undo','undo',mg.shortcuts)['aria-keyshortcuts'],undefined);
let setTourPref;
function ManagedToolbarProbe({desktop}) {
  const settings = useTransientSettings();
  setTourPref = config => settings.set(managedConfigKey, config);
  return React.createElement(WorkspaceHarness,{extra:{...extra,current:root},component:() => React.createElement(WorkspaceToolbar,{desktop})});
}
const managedToolbar = desktop => withPrompts(React.createElement(TransientSettings,{owner:'test'},
  React.createElement(ManagedToolbarProbe,{desktop})));
await act(async()=>{instance=create(managedToolbar(true));});
assert.equal(instance.root.findAllByProps({'aria-label':'عرض المفضّلة فقط'}).length, 1);
await act(async()=>setTourPref(mg));
const bar = instance.root.findByProps({className:'workspace-toolbar workspace-command-bar'});
assert.equal(bar.findAllByType('div')[1].props.className,'workspace-search-group');
assert.equal(bar.findAllByProps({'aria-label':'عرض المفضّلة فقط'}).length,0);
assert.equal(bar.findAllByProps({'aria-keyshortcuts':'Alt+Shift+4'}).length > 0,true);
await act(async()=>setTourPref(defaultManagementConfig()));
assert.equal(instance.root.findAllByProps({'aria-label':'عرض المفضّلة فقط'}).length,1);
await act(async()=>instance.unmount());
console.log('PASS app management: real toolbar reordering/visibility, saved default reset, conflict-safe shortcut routing and preference validation');

const { makeSystemTree, knownSystemCodePath } = await import('../src/features/app-management/system-tree-model.ts');
const { systemSourcePath } = await import('../src/features/app-management/system-source-ref.ts');
const { default: SystemTreeWorkspace } = await import('../src/features/app-management/SystemTreeWorkspace.tsx');
const systemOps = makeSystemTree('operations', text => text, mg, {theme:'فاتح'});
assert.ok(systemOps.tree.nodes.some(n => n.id === 'op-add' && n.props.some(p => p.value === 'Alt+Shift+4')));
assert.deepEqual(systemOps.entries.get('setting-theme').binding,{kind:'setting',id:'theme'});
assert.ok(systemOps.tree.nodes.length > 20);
assert.equal(validateNodes(systemOps.tree.nodes).length,systemOps.tree.nodes.length);
const codeGuest=makeSystemTree('code',text=>text,mg,{},false);
const codeAdmin=makeSystemTree('code',text=>text,mg,{},true);
assert.equal(codeGuest.tree.nodes.some(n=>!!n.image), false);
assert.equal(knownSystemCodePath('app/page.tsx'),true);
assert.equal(knownSystemCodePath('.dev.vars'),false);
const page=codeAdmin.tree.nodes.find(n=>n.id==='file-app/page.tsx');
assert.equal(systemSourcePath(page.image),'app/page.tsx');
assert.equal(page.parentId,'dir-app');
assert.ok(page.description);
const interfaceTree=makeSystemTree('interface',text=>text,mg);
assert.equal(interfaceTree.tree.nodes.find(n=>n.parentId==='interface-toolbar').id,'group-search');
const mappedInterface = normalizeManagementConfig({ shortcuts:{ favorites:'digit2', viewGrid:'digit5', results:'digit2' } });
assert.deepEqual(mappedInterface.shortcuts, {favorites:'digit2', viewGrid:'digit5'});
for (const [id, command, digit] of [['utility-favorites','favorites','2'], ['toolbar-grid','viewGrid','5']]) {
  const ui = makeSystemTree('interface', text=>text, mappedInterface);
  assert.equal(ui.entries.get(id).shortcutCommand, command);
  assert.equal(ui.tree.nodes.find(n=>n.id===id).props.find(p=>p.id==='sys-shortcut').value,'Alt+Shift+'+digit);
  assert.equal(managedKeyCommand(keysEvent({altKey:true,shiftKey:true,code:'Digit'+digit}),mappedInterface.shortcuts), command);
  assert.equal(managedShortcutProps(id, command, mappedInterface.shortcuts)['aria-keyshortcuts'],'Alt+Shift+'+digit);
}
assert.equal(interfaceTree.entries.get('toolbar-add').shortcutCommand, 'add');
assert.equal(interfaceTree.entries.get('utility-results').shortcutCommand, 'results');
assert.equal(interfaceTree.entries.get('interface-sidebar').shortcutCommand, undefined);
const priorManagementSettings = structuredClone(mg);
for (const kind of ['interface','operations','code']) {
  const reopened = makeSystemTree(kind, text=>text, mg, {}, true);
  assert.ok(reopened.sourceReview.checked > 0);
  assert.deepEqual(reopened.sourceReview.missing, [], kind + ': unresolved source references');
  assert.equal(new Set(reopened.tree.nodes.map(node=>node.id)).size, reopened.tree.nodes.length);
  assert.deepEqual(reopened.tree.nodes.map(node=>node.id),
    makeSystemTree(kind,text=>text,mg,{},true).tree.nodes.map(node=>node.id));
}
assert.deepEqual(mg,priorManagementSettings);
assert.equal(interfaceTree.entries.get('node-field-attachment').path,'src/shared/ui/FileField.tsx');
assert.equal(interfaceTree.entries.get('new-node-field-file').path,'src/shared/ui/FileField.tsx');
assert.match(render({component:()=>React.createElement(SystemTreeWorkspace,{kind:'interface',onExit(){}})}), /شجرة الواجهات/);
// Real Interface Tree alias navigation uses the same presentation hook as all
// views, including revealing canonical categories from collapsed/filtered views.
const {isInterfaceConditionColumn,interfaceVisibilityProperty,visibilityKindProperty,visibilityDescriptionProperty,activationKindProperty,activationDescriptionProperty,retiredInterfaceConditionColumns}=await import('../src/features/app-management/interface-condition-keys.ts');
const visibilityColumn="p:"+interfaceVisibilityProperty, visibilityKind="p:"+visibilityKindProperty, visibilityText="p:"+visibilityDescriptionProperty,
  activationKind="p:"+activationKindProperty, activationText="p:"+activationDescriptionProperty;
const {interfaceConditionFor}=await import('../src/features/app-management/interface-conditions.ts');
function InterfaceShortcutProbe(){presentation=useTreePresentation(interfaceTree.tree,baseTypes,null,key=>key==="kind"||isInterfaceConditionColumn(interfaceTree.tree.id,key));return null;}
await act(async()=>{instance=create(React.createElement(InterfaceShortcutProbe));});
const treeAlias=interfaceTree.tree.nodes.find(n=>n.id==="menu-file-new-tree-to-dialog-tree");
const saveAlias=interfaceTree.tree.nodes.find(n=>n.id==="menu-file-save");
await act(async()=>{presentation.setExpanded(new Set());presentation.setShortcutMode("only");});
assert.equal(presentation.shortcutTarget(treeAlias).kind,"category");
await act(async()=>{assert.equal(presentation.openNodeShortcut(treeAlias),true);});
assert.equal(presentation.selected,"dialog-tree");
assert.ok(presentation.expanded.has("sidebar-new-tree"));
assert.ok(presentation.visibleRows.some(row=>row.node.id==="dialog-tree"));
await act(async()=>{presentation.setExpanded(new Set());presentation.setShortcutMode("all");});
await act(async()=>{assert.equal(presentation.openNodeShortcut(saveAlias),true);});
assert.equal(presentation.selected,"toolbar-save");
assert.ok(presentation.expanded.has("group-edit"));
assert.ok(presentation.expanded.has("interface-toolbar"));
assert.deepEqual(presentation.fieldInfo("kind").options, interfaceTree.tree.nodeLevels.map(level=>level.id));
for (const level of interfaceTree.tree.nodeLevels) {
  await act(async()=>presentation.setFilterRule("kind",{...presentation.filterRule("kind"),values:[level.id],value:"",operator:"equals"}));
  const matches=interfaceTree.tree.nodes.filter(n=>n.levelId===level.id).map(n=>n.id).sort();
  assert.ok(matches.length, level.id);
  assert.deepEqual(presentation.visibleRows.map(r=>r.node.id).sort(),matches,"table representation matches "+level.id);
  const matchingOutline=presentation.outlineRows.filter(r=>presentation.matching(r.node)).map(r=>r.node.id).sort();
  assert.deepEqual(matchingOutline,matches,"tree representation matches "+level.id);
}
await act(async()=>presentation.clearFilters());
for(const key of [visibilityColumn,visibilityKind,visibilityText,activationKind,activationText]){
  assert.ok(presentation.keys.includes(key));
  assert.ok(presentation.tableColumns.ordered.includes(key),"new condition column visible by default");
  assert.equal(presentation.fieldInfo(key).type,[visibilityText,activationText].includes(key)?"text":"select");
  assert.ok(presentation.cell(saveAlias,key),"condition rendered on secondary occurrence");
  assert.ok(presentation.propsFor(saveAlias).some(p=>"p:"+p.id===key));
  assert.equal(isInterfaceConditionColumn("ordinary-tree",key),false);
}
assert(retiredInterfaceConditionColumns.every(key=>!presentation.keys.includes(key)));
const canonicalSave=interfaceTree.tree.nodes.find(n=>n.id==="toolbar-save");
const saveCondition=interfaceConditionFor(saveAlias)[1].ar;
const aliasVisibility=interfaceConditionFor(saveAlias)[0].ar;
assert.notEqual(presentation.cell(canonicalSave,visibilityText),presentation.cell(saveAlias,visibilityText));
assert.equal(presentation.cell(canonicalSave,activationText),presentation.cell(saveAlias,activationText));
const setSelect=async(key,value,join="and")=>act(async()=>presentation.setFilterRule(key,{...presentation.filterRule(key),values:[value],value:"",operator:"equals",join}));
const setText=async(key,value,join="and")=>act(async()=>presentation.setFilterRule(key,{...presentation.filterRule(key),value,operator:"equals",join}));
const visible=()=>presentation.visibleRows.map(r=>r.node.id).sort();
await setSelect(visibilityColumn,"visible");
await setSelect(visibilityKind,"view-layout");
await setSelect(activationKind,"permission");
await setText(activationText,saveCondition);
assert.deepEqual(visible(),["fullscreen-save","menu-file-save","toolbar-save"],"Visibility and activation scope intersect independently");
assert.deepEqual(presentation.outlineRows.filter(r=>presentation.matching(r.node)).map(r=>r.node.id).sort(),visible());
await setText(visibilityText,aliasVisibility);
assert.deepEqual(visible(),["menu-file-save"],"Visibility description is the actual location's guard");
await setText(visibilityText,saveCondition);
assert.deepEqual(visible(),[],"Activation text must not match visibility description");
await setText(visibilityText,aliasVisibility);
await setSelect(activationKind,"view-layout");
assert.deepEqual(visible(),[],"Visibility category must not match activation type");
await setText(activationText,saveCondition,"or");
assert.deepEqual(visible(),["fullscreen-save","menu-file-save","toolbar-save"],"OR follows generic left-to-right order");
await act(async()=>presentation.clearFilters());
await act(async()=>presentation.setFilters({[retiredInterfaceConditionColumns[0]]:{operator:"equals",value:"obsolete",values:["never"]},
  [retiredInterfaceConditionColumns[2]]:{operator:"equals",value:"obsolete",values:["hide"]},
  [visibilityColumn]:{operator:"contains",value:"obsolete old marker",exclude:false,caseSensitive:false}}));
assert.equal(presentation.sortActive,false,"retired selected enum or incompatible old marker cannot silently narrow a saved view");
await act(async()=>instance.unmount());
console.log("PASS interface shortcuts: reveal collapsed original categories and toolbar controls in shortcut-only and normal views");

const { assignCapabilityFilters, selectedCapabilities, capabilityProperty, capabilityValues, capabilityColumn, compileCapabilityFilter } = await import('../src/features/app-management/interface-capabilities.ts');
const capabilityFilters = assignCapabilityFilters({ name:{operator:'contains',value:'some',exclude:false,caseSensitive:false} }, ['hide','shortcut']);
assert.deepEqual(selectedCapabilities(capabilityFilters),['hide','shortcut']);
assert.deepEqual(Object.keys(assignCapabilityFilters(capabilityFilters,[])),['name']);
assert.equal(compileCapabilityFilter(capabilityFilters[capabilityColumn]).test('hide,shortcut,move'),true);
assert.equal(compileCapabilityFilter(capabilityFilters[capabilityColumn]).test('shortcut,move'),false);
for (const [nodeId,hide,shortcut,move,file] of [
  ['utility-favorites',true,true,true,true],['toolbar-grid',false,true,true,true],
  ['header-theme',true,false,true,true],['interface-sidebar',false,false,false,true],
]) {
  const ui=makeSystemTree('interface',text=>text,mg,{},true);
  const props=ui.tree.nodes.find(n=>n.id===nodeId).props;
  const values=capabilityValues(props.find(p=>p.id===capabilityProperty).value);
  for (const [id,supported] of Object.entries({hide,shortcut,move,file}))
    assert.equal(values.includes(id),supported,nodeId + ':' + id);
  assert.equal(props.filter(p=>p.id===capabilityProperty).length,1);
}
assert.ok(!capabilityValues(interfaceTree.tree.nodes.find(n=>n.id==='utility-favorites').props.find(p=>p.id===capabilityProperty).value).includes('file'));
const { moveOperationItems, operationStep, arrangeOperationNodes } = await import('../src/features/app-management/operation-layout.ts');
const movedOps=moveOperationItems(systemOps.tree.nodes,['op-undo','op-redo'],'operation-find','inside');
assert.ok(movedOps);
const afterMove=arrangeOperationNodes(systemOps.tree.nodes,movedOps);
assert.deepEqual(afterMove.filter(n=>['op-undo','op-redo'].includes(n.id)).map(n=>n.parentId),['operation-find','operation-find']);
assert.equal(moveOperationItems(systemOps.tree.nodes,['operation-history'],'operation-find','inside'),null);
assert.equal(moveOperationItems(systemOps.tree.nodes,['op-undo'],'op-redo','inside'),null);
const outStep=operationStep(afterMove,'op-undo','outdent');
assert.deepEqual(outStep,{id:'operation-find',zone:'after'});
const afterOut=arrangeOperationNodes(afterMove,moveOperationItems(afterMove,['op-undo'],outStep.id,outStep.zone));
assert.equal(afterOut.find(n=>n.id==='op-undo').parentId,'system-actions');
assert.deepEqual(operationStep(afterOut,'op-undo','indent'),{id:'operation-find',zone:'inside'});
const savedOps=normalizeManagementConfig({...mg,operationPositions:movedOps});
assert.equal(makeSystemTree('operations',x=>x,savedOps).tree.nodes.find(n=>n.id==='op-undo').parentId,'operation-find');
assert.equal(makeSystemTree('interface',x=>x,savedOps).tree.nodes.find(n=>n.id==='toolbar-add').parentId,'group-edit');
const { default: SystemNodeEditor } = await import('../src/features/app-management/SystemNodeEditor.tsx');
const shortcutEditorHtml = render({component:()=>React.createElement(SystemNodeEditor,{
  node:{...root,description:'Shortcut explanation'},binding:{kind:'shortcut',id:'favorites'},onClose(){},onApplied(){},
})});
const shortcutDescription = shortcutEditorHtml.indexOf('Shortcut explanation');
const shortcutField = shortcutEditorHtml.indexOf('system-node-editor-fields');
const shortcutActions = shortcutEditorHtml.indexOf('confirmation-actions');
assert.ok(shortcutDescription >= 0 && shortcutDescription < shortcutField && shortcutField < shortcutActions);
assert.match(shortcutEditorHtml.slice(shortcutActions), /class="action-button button primary"[^>]*>تطبيق التغييرات<\/button>.*class="action-button button"[^>]*>إلغاء<\/button>/s);
console.log('PASS native system trees: hierarchy, node-bound preferences/shortcuts, real view, and admin-only file attachment metadata');

const { resolveWorkspaceDialog } = await import('../src/workspace/workspace-dialogs.ts');
const { messages: dialogMessages } = await import('../src/shared/i18n/translations.ts');
const guestDialog = { user: null, authMode: 'login', editId: null, folderId: null };
const adminDialog = { ...guestDialog, user: { role: 'admin', must_change: 0 } };
const inactiveAdminDialog = { ...adminDialog, user: { role: 'admin', must_change: 1 } };
assert.equal(resolveWorkspaceDialog('auth', guestDialog).title, dialogMessages.welcomeBack);
assert.equal(resolveWorkspaceDialog('auth', { ...guestDialog, authMode: 'register' }).title, dialogMessages.newAccount);
assert.equal(resolveWorkspaceDialog('node', { ...guestDialog, editId: 'n' }).title, dialogMessages.editNode);
assert.equal(resolveWorkspaceDialog('folder', { ...guestDialog, folderId: 'f' }).title, dialogMessages.editFolder);
assert.deepEqual(resolveWorkspaceDialog('exportLibraryAll', guestDialog), resolveWorkspaceDialog('export', guestDialog));
assert.deepEqual(resolveWorkspaceDialog('exportLibrarySelected', guestDialog), resolveWorkspaceDialog('export', guestDialog));
const importPreviewMetadata = resolveWorkspaceDialog('importPreview', guestDialog);
const archivePreviewMetadata = resolveWorkspaceDialog('importArchivePreview', guestDialog);
assert.equal(importPreviewMetadata.expandable, true, 'file mapping is an optional section of normal import preview');
assert.deepEqual(archivePreviewMetadata, {...importPreviewMetadata, expandable:false}, 'ZIP confirmation retains the same heading and has no optional settings');
assert.equal(resolveWorkspaceDialog('adminUsers', adminDialog).canRender, true);
assert.equal(resolveWorkspaceDialog('adminUsers', inactiveAdminDialog).canRender, false);
assert.equal(resolveWorkspaceDialog('community', guestDialog).canRender, false);
assert.equal(resolveWorkspaceDialog('archivedTrees', guestDialog).canRender, false);
assert.equal(resolveWorkspaceDialog('backups', inactiveAdminDialog).canRender, true);
assert.equal(resolveWorkspaceDialog('toString', guestDialog), undefined);
assert.equal(resolveWorkspaceDialog('languageSettings', guestDialog), undefined);

const { default: TreeActions } = await import('../src/features/tree-editor/components/toolbar/TreeActions.tsx');
const { collaboratorRole, proposalDifference } = await import('../src/features/collaboration/collaboration-ui-model.ts');
const proposerToolbar = render({component:TreeActions,extra:{...extra,owned:false,canEdit:true,proposesEdits:true}});
assert.match(proposerToolbar,/aria-label="إرسال للمراجعة"/);
assert.doesNotMatch(proposerToolbar,/aria-label="حفظ التغييرات"/);
const readonlyToolbar = render({component:TreeActions,extra:{...extra,owned:false,canEdit:false}});
assert.doesNotMatch(readonlyToolbar,/tree-save-action|add-node-action/);
assert.match(treeOps,/صلاحيات الشجرة/);
assert.doesNotMatch(render({component:WorkspaceScreen,modal:"treeOps",extra:{...extra,owned:false,canEdit:true}}),/حذف الشجرة|نشر للعامة/);
assert.equal(collaboratorRole({...tree,collaborationAccess:"owner"}),null);
assert.equal(collaboratorRole({...tree,collaborationAccess:"edit"}),"edit");
const proposal = proposalDifference(tree,{...tree,nodes:[{...root,name:"Edited root"}],relationTypes:[{id:"r",label:"Requires"}]});
assert.deepEqual(proposal.nodeChanges.map(({id,before,after})=>[id,!!before,!!after]),[["root",true,true],["leaf",true,false]]);
assert.ok(proposal.structure);
assert.deepEqual(proposalDifference(tree,structuredClone(tree)),{nodeChanges:[],structure:null});
console.log("PASS collaboration UI: read-only versus proposal affordances, owner-only management, and review differences");

const { default: ColumnFilterJoin } = await import('../src/features/tree-editor/components/table/ColumnFilterJoin.tsx');
const booleanTree = {...tree,id:'boolean-filters',nodes:[
  {...root,id:'matching-name',name:'Match',color:'#73dcc5'},
  {...leaf,id:'matching-kind',name:'Another',parentId:null,color:'#fca5a5'},
  {...leaf,id:'neither',name:'Neither',kind:'category',parentId:null,color:'#fca5a5'},
]};
function BooleanFilterProbe() {
  presentation=useTreePresentation(booleanTree);
  return React.createElement(WorkspaceContext.Provider,{value:{...presentation,$tr:(s)=>s}},
    React.createElement(ColumnFilterJoin,{column:'kind'}));
}
await act(async()=>{instance=create(React.createElement(BooleanFilterProbe));});
const logicalButton=()=>instance.root.findByType('button');
const buttonText=()=>logicalButton().findByType('span').children[0];
assert.equal(buttonText(),'AND');
await act(async()=>presentation.setView('table'));
const equals=(value,values)=>({operator:'equals',value,values,exclude:false,caseSensitive:false});
await act(async()=>{
  presentation.setFilterRule('name',equals('Match'));
  presentation.setFilterRule('kind',equals('', ['item']));
  presentation.setFilterRule('color',equals('', ['#73dcc5']));
});
const directlyMatching=()=>booleanTree.nodes.filter(presentation.matchingExportFilters).map(n=>n.id);
assert.deepEqual(directlyMatching(),[]);
await act(async()=>logicalButton().props.onClick());
assert.equal(buttonText(),'OR');
assert.deepEqual(directlyMatching(),['matching-name'],'AND is evaluated after OR in this order');
await act(async()=>presentation.tableColumns.move('color','kind'));
assert.deepEqual(directlyMatching(),['matching-name','matching-kind'],'reordered columns change the result');
await act(async()=>presentation.setSearch('Another'));
assert.deepEqual(directlyMatching(),['matching-kind'],'global search narrows the column formula');
await act(async()=>presentation.setSearch(''));
await act(async()=>presentation.clearFilters());
assert.deepEqual(directlyMatching(),['matching-name','matching-kind','neither']);
assert.equal(buttonText(),'AND','clearing filters restores default connectors');
await act(async()=>instance.unmount());
console.log('PASS mixed column filters: accessible toggle, order-sensitive evaluation, global search and reset');

const { compileLogicFilter, maxLogicExpressions } = await import('../src/domain/filtering/advanced-filter.ts');
const advanced = {
  expressions: [
    {name:'مهمة عاجلة', expression:'{{name}} CONTAINS "match" OR {{p:points}} >= 10'},
    {name:'Keep', expression:'{{مهمة عاجلة}} AND NOT ({{name}} = "Neither")'},
    {name:'Available', expression:'Keep && ({{p:points}} >= 5 OR {{name}} = "Match")'},
  ],
  result:'Available OR (false AND true)',
};
const logicKeys=['name','p:points'];
const logic=compileLogicFilter(advanced,logicKeys);
assert.equal(logic.error,null);
assert.equal(logic.test(key=>({name:'Other','p:points':'12'})[key]),true);
assert.equal(logic.test(key=>({name:'Neither','p:points':'20'})[key]),false);
assert.equal(logic.test(key=>({name:'Other','p:points':''})[key]),false);
assert.equal(compileLogicFilter({expressions:[], result:'true OR false AND false'},[]).test(()=>''), true);
assert.equal(compileLogicFilter({expressions:[], result:'(true OR false) AND false'},[]).test(()=>''), false);
assert.equal(compileLogicFilter({expressions:[], result:'ليس false و true'},[]).test(()=>''), true);
const math = (result, expressions=[]) => compileLogicFilter({expressions,result},logicKeys);
assert.equal(math('2+3*4 = 14 AND (2+3)*4 = 20').test(()=>''), true);
assert.equal(math('2^3^2 = 512 AND -2^2 = -4 AND 2^-2 = .25').test(()=>''), true);
assert.equal(math('١٢٫٥ × ٢ ÷ ٥ − ١ = ٤ AND 7 % 4 = 3').test(()=>''), true);
assert.equal(math('Total > 100 AND Half = 60', [
  {name:'Total',expression:'{{p:points}} * 3'},
  {name:'Half',expression:'Total / 2'},
]).test(()=>'٤٠'), true);
assert.equal(math('true', [{name:'Unused',expression:'1/0'}]).test(()=>''),true);
assert.equal(math('NOT (1 / 0 > 100)').test(()=>''),false);
assert.equal(math('{{p:points}} * 2 > 5').test(()=>'missing'),false);
assert.equal(math('2 + true = 3').error.code,'number');
assert.equal(math('2 + 3').error.code,'boolean');
const bad = [
  [{expressions:[{name:'a',expression:'b'},{name:'b',expression:'true'}],result:'a'},'reference',0],
  [{expressions:[{name:'a',expression:'a'}],result:'a'},'reference',0],
  [{expressions:[{name:'a',expression:'true'},{name:'A',expression:'true'}],result:'a'},'duplicate',1],
  [{expressions:[{name:'name',expression:'true'}],result:'true'},'duplicate',0],
  [{expressions:[{name:'or',expression:'true'}],result:'true'},'name',0],
  [{expressions:[],result:'{{name}}'},'boolean',null],
  [{expressions:[],result:'alert("no")'},'reference',null],
  [{expressions:[],result:'true; false'},'syntax',null],
  [{expressions:[],result:'{{removed-field}} = "a"'},'reference',null],
  [{expressions:Array(maxLogicExpressions+1).fill({name:'a',expression:'true'}),result:'true'},'limit',null],
];
for (const [rule,code,row] of bad){
  const invalid=compileLogicFilter(rule,logicKeys);
  assert.equal(invalid.error.code,code);
  assert.equal(invalid.error.row,row);
  assert.equal(invalid.test(()=>''),false);
}
await act(async()=>{instance=create(React.createElement(BooleanFilterProbe));});
await act(async()=>{
  presentation.setSearch('irrelevant old search');
  presentation.setSearchOptions((previous)=>({...previous,logic:{
    expressions:[{name:'MatchName',expression:'{{name}} CONTAINS "match"'}],
    result:'MatchName OR {{name}} = "Another"',
  }}));
});
assert.equal(presentation.searchActive,true);
assert.deepEqual(directlyMatching(),['matching-name','matching-kind']);
const savedOptions=JSON.parse(JSON.stringify(presentation.searchOptions));
await act(async()=>presentation.setFilterRule('name',equals('Another')));
assert.deepEqual(directlyMatching(),['matching-kind'],'column rules still narrow the final expression');
await act(async()=>presentation.clearFilters());
assert.equal(presentation.searchOptions.logic,undefined);
assert.deepEqual(directlyMatching(),['matching-name','matching-kind','neither']);
await act(async()=>presentation.setSearchOptions(savedOptions));
assert.deepEqual(directlyMatching(),['matching-name','matching-kind'],'saved views can restore the same expression program');
await act(async()=>instance.unmount());
console.log('PASS advanced logical filter: ordered bindings, localized names, typed comparisons, limits, and shared search/export matching');

const { default: MultiSelectFilter } = await import("../src/features/tree-editor/components/toolbar/MultiSelectFilter.tsx");
const fixedSelect = renderToString(React.createElement(Preferences,{initialLanguage:"ar"},
  React.createElement(MultiSelectFilter, {
    rule: { value: "", operator: "equals", values: ["later"] },
    options: ["later", "urgent"],
    optionLabels: { urgent: "عاجل", later: "لاحق" },
    label: "فلترة الأولوية",
    onChange() {},
    valueOrder: { values: ["urgent", "later"], active: true, onApply() {}, onReset() {} },
  }),
));
assert.ok(fixedSelect.indexOf("<bdi>عاجل</bdi>") < fixedSelect.indexOf("<bdi>لاحق</bdi>"));
assert.ok(fixedSelect.includes('aria-label="تقديم القيمة عاجل"'));
assert.ok(fixedSelect.includes("فرز حسب ترتيب القيم"));
assert.equal((fixedSelect.match(/checked=""/g) ?? []).length, 1, "ordering does not change checked filter values");
let movedOrder;
await act(async()=>{
  instance=create(React.createElement(Preferences,{initialLanguage:"ar"}, React.createElement(MultiSelectFilter, {
    rule: { value: "", operator: "equals" },
    options: ["first", "second"],
    label: "فلترة",
    onChange: () => assert.fail("moving a value must not change its filter"),
    valueOrder: { values: ["first", "second"], active: true,
      onApply: (next) => { movedOrder=next; }, onReset() {} },
  })));
});
const moveSecond=instance.root.findAllByType('button').find(button=>button.props['aria-label']==='تقديم القيمة second');
await act(async()=>moveSecond.props.onClick());
assert.deepEqual(movedOrder,["second","first",""]);
const moveEmpty = instance.root.findAllByType('button').find(button => button.props['aria-label'] === 'تقديم القيمة بدون قيمة');
assert.ok(moveEmpty);
await act(async()=>moveEmpty.props.onClick());
assert.deepEqual(movedOrder,["first","","second"]);
await act(async()=>instance.unmount());

// Exercise the actual column settings panel and persisted hook together.
{
  const { default: Panel } = await import('../src/features/tree-editor/components/table/TableSettingsPanel.tsx');
  const { messages: m } = await import('../src/shared/i18n/translations.ts');
  const { columnSortableDom } = await import("./helpers/column-sortable-dom.mjs");
  const { slot, carries } = columnSortableDom();
  const settingsKeys = ['name', 'status', 'kind', 'description', 'createdAt', 'p:budget'];
  function SettingsProbe() {
    const tableColumns = useTableColumns(settingsKeys, 'u:column-settings-regression', ['status']);
    return React.createElement(WorkspaceContext.Provider, {
      value: { $tr: (message, ...args) => message.replace(/\{(\d+)\}/g, (_, i) => args[i] ?? ''), keys: settingsKeys, label: (key) => key, tableColumns },
    }, React.createElement(Panel));
  }
  let panel;
  await act(() => {
    panel = create(React.createElement(SettingsProbe), {
      createNodeMock(element) {
        if (element.props.className !== 'table-settings-panel') return null;
        return {
          closest: () => null,
          querySelectorAll: () => settingsKeys.map((key, index) => slot({ columnSettingsKey: key }, {
            left: 0, right: 200, width: 200, top: index * 36, bottom: (index + 1) * 36, height: 36,
          })),
        };
      },
    });
  });
  const click = (text) => act(() => {
    const button = panel.root.findAllByType('button').find((button) =>
      button.props.children === text ||
      button.findAllByType('span').some((label) => label.props.children === text));
    assert.ok(button, text);
    button.props.onClick();
  });
  const rows = () => panel.root.findAll((instance) => instance.type === 'div' && instance.props['data-column-settings-key']);
  const categorized = Object.fromEntries(panel.root.findAllByType('section')
    .map((section) => [section.props['data-column-settings-group'],
      section.findAllByType('div')
        .map((row) => row.props['data-column-category-key']).filter(Boolean)]));
  assert.deepEqual(categorized, {
    general: ['name', 'kind', 'description'],
    metadata: ['createdAt'],
    treeType: ['status'],
    custom: ['p:budget'],
  });
  const groups = ['general', 'metadata', 'treeType', 'custom'];
  const actions = (group) => panel.root.findByProps({ 'data-column-settings-group': group })
    .findAll((item) => (item.type === 'button' || item.type === 'input') && item.props['data-column-category-action']);
  const action = (group, id) => actions(group).find((item) => item.props['data-column-category-action'] === id);
  const apply = async (group, id) => {
    const control = action(group, id);
    if (!control.props.disabled) await act(() => (control.props.onChange ?? control.props.onClick)());
  };
  const categoryRow = (key) => panel.root.findByProps({ 'data-column-category-key': key });
  const visibility = (key) => categoryRow(key).findByType('input').props.checked;
  const isPinned = (key) => categoryRow(key).findByType('button').props['aria-pressed'];
  assert.equal(action('treeType', 'visibility').props.disabled, true, 'required-only category cannot hide');
  assert.match(action('general', 'visibility').props['aria-label'], /الأعمدة العامة/);
  for (const group of groups) {
    assert.deepEqual(actions(group).map((item) => [item.type, item.props['data-column-category-action']]),
      [['input', 'visibility'], ['button', 'pinning']]);
    assert.equal(action(group, 'visibility').props.type, 'checkbox');
    assert.equal(action(group, 'pinning').props.className, 'icon-button column-settings-pin');
  }
  assert.equal(action('general', 'visibility').props.checked, true);
  await act(() => categoryRow('name').findByType('input').props.onChange());
  assert.equal(action('general', 'visibility').props['aria-checked'], 'mixed');
  await apply('general', 'visibility');
  assert.deepEqual(categorized.general.map(visibility), [true, true, true]);
  const hideLabel = action('general', 'visibility').props['aria-label'];
  const metadataBefore = visibility('createdAt');
  await apply('general', 'visibility');
  assert.notEqual(action('general', 'visibility').props['aria-label'], hideLabel);
  assert.equal(visibility('name'), false);
  assert.equal(visibility('createdAt'), metadataBefore, 'hiding one category preserves other visibility');
  await apply('general', 'pinning');
  assert.equal(isPinned('name'), true, 'hidden column can be pinned from its category');
  assert.equal(isPinned('createdAt'), false, 'pinning one category preserves other pins');
  await apply('general', 'visibility');
  assert.equal(visibility('name'), true);
  assert.equal(isPinned('name'), true, 're-showing a category preserves pins');
  await apply('general', 'pinning');
  assert.equal(isPinned('name'), false);
  for (const [group, key] of [['general', 'name'], ['metadata', 'createdAt'], ['custom', 'p:budget']]) {
    if (visibility(key)) await apply(group, 'visibility');
  }
  assert.equal(visibility('p:budget'), false);
  assert.equal(visibility('status'), true);
  await click(m.tableColumnsDisplayOrder);
  assert.deepEqual(rows().map(({props}) => props['data-column-settings-key']), ['status']);
  assert.equal(panel.root.findAll((item) => item.props['data-column-category-action']).length, 0);
  await click(m.tableColumnsCategories);
  for (const group of groups) await apply(group, 'pinning');
  for (const group of groups) await apply(group, 'visibility');
  await click(m.tableColumnsDisplayOrder);
  assert.equal(panel.root.findAllByType('section').length, 1, 'hidden columns were pinned too');
  const handle = rows()[0].findByProps({ className: 'column-grip column-settings-drag' });
  const event = {
    button: 0, pointerId: 5, isPrimary: true, clientX: 10, clientY: 10,
    currentTarget: { setPointerCapture() {} },
    preventDefault() {}, stopPropagation() {},
  };
  await act(() => handle.props.onPointerDown(event));
  await act(() => handle.props.onPointerMove({ ...event, clientY: 202 }));
  assert.equal(rows().at(-1).props['data-column-settings-target'], 'after');
  assert.equal(rows()[0].props['data-column-settings-held'], true);
  assert.equal(rows()[1].props.style?.translate, undefined);
  assert.equal([...carries][0]?.style.transform, 'translate3d(0px, 192px, 0)');
  await act(() => handle.props.onPointerUp({ ...event, clientY: 202 }));
  assert.deepEqual(rows().map(({props}) => props['data-column-settings-key']), ['status', 'kind', 'description', 'createdAt', 'p:budget', 'name']);
  await click(m.tableColumnsCategories);
  for (const group of groups) await apply(group, 'pinning');
  assert.equal(panel.root.findAll((item) => item.type === 'button' && item.props['aria-pressed'] === true && item.props.className === 'icon-button column-settings-pin').length, 0);
  await act(() => panel.unmount());
}

// An owner can stage a tree-level plan without creating a personal attempt.
{
  const { default: QuizExam } = await import('../src/features/tree-editor/components/toolbar/QuizExam.tsx');
  const { messages: examMessages } = await import('../src/shared/i18n/translations.ts');
  const childCategory = { ...root, id: 'quiz-subcategory', parentId: root.id, name: 'Nested category' };
  const question = { ...quizLeaf, parentId: childCategory.id };
  const recorded = [];
  const noop = () => {};
  const plan = { count: 1, minimumPoints: 3, totalPoints: 10 };
  const ExamProbe = () => React.createElement(QuizExam, {
    treeId: 'quota-fixture', nodes: [root, childCategory, question], ready: true, open: true,
    onBack: noop, onClose: noop, plan, onSavePlan: (data) => recorded.push(data),
  });
  const markup = render({component: ExamProbe});
  assert.match(markup, /عدد العلامات الكلي/);
  assert.match(markup, /data-exam-total-points=""[^>]*value="10"/);
  assert.doesNotMatch(markup, /Nested category|quiz-exam-quota|quiz-exam-points-maximum|المحاولات غير المكتملة/);
  let setupExam;
  await act(() => {
    setupExam = create(React.createElement(Preferences, {initialLanguage: "ar"},
      React.createElement(Harness, {component: ExamProbe})));
  });
  const totalPoints = () => setupExam.root.findAllByType('input').find(
    (input) => 'data-exam-total-points' in input.props,
  );
  const savePlan = () => setupExam.root.findAllByType('button').find(
    (button) => [examMessages.quizExamApplyPlan, examMessages.quizExamPlanStaged,
      'اعتماد إعدادات الاختبار', 'تم الاعتماد'].includes(button.props.children),
  );
  const changeTotal = (value) => act(() => totalPoints().props.onChange({currentTarget: {value}}));
  assert.equal(totalPoints().props.value, 10);
  await changeTotal('0');
  assert.equal(savePlan().props.disabled, true, 'explicit total must be positive');
  await changeTotal('12.5');
  await act(() => savePlan().props.onClick());
  assert.deepEqual(recorded, [{ count: 1, minimumPoints: 3, totalPoints: 12.5 }]);
  assert.equal(savePlan().props.disabled, true, 'already staged');
  await changeTotal('');
  await act(() => savePlan().props.onClick());
  assert.deepEqual(recorded.at(-1), { count: 1, minimumPoints: 3 }, 'blank keeps natural question weights');
  assert.equal(setupExam.root.findAllByType('form').length, 1, 'saving does not start the exam');
  await act(() => setupExam.unmount());
}
