import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {renderToString} from 'react-dom/server';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);let source=readFileSync(file,'utf8');if(file.endsWith('/hooks/useDialogChild.ts'))source=source.replace('import { createPortal } from \"react-dom\";','const createPortal=content=>content;');return {format:'module',source:ts.transpileModule(source,{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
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
const {CompactField}=await import('../src/shared/ui/CompactField.tsx');
for(const [direction,text] of [['rtl','Revenue 2026 + VAT'],['ltr','عنوان 2026 + ضريبة']]){
  const markup=renderToString(React.createElement('main',{dir:direction},React.createElement(CompactField,{label:'Name'},React.createElement('input',{value:text,readOnly:true}))));
  assert.match(markup,/dir="auto"/);assert.ok(markup.includes(text));
  const options=renderToString(React.createElement('main',{dir:direction},React.createElement(FieldMenu,{value:'x'},React.createElement('option',{value:'x'},text))));
  assert.ok(options.includes('<span dir="auto">'+text+'</span>'));
}
const initial=renderToString(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(App)));assert.ok(initial.includes('جارٍ تجهيز مساحة العمل'));assert.ok(!initial.includes('عرض الأشجار حسب'));assert.ok(initial.includes('aria-label="إعدادات اللغة"'));
for(const view of ['tree','grid','table','slides']){const html=render({view});assert.ok(html.includes('Root category'),view);assert.ok(html.includes('الغرض الحالي'),view);assert.ok(html.includes('Weight'),view);assert.ok(html.includes('node-buttons'),view);if(view==='tree'||view==='table')assert.ok(html.includes('Leaf item'));if(view==='table')assert.ok(html.includes('table-pinned'));if(view==='slides')assert.ok(html.includes('slide-controls'));}
for(const view of ["tree","table","grid","slides"]){
 const surface=render({view,extra:{owned:false,canEdit:false,selectionOnly:true,multiIds:new Set([root.id])}});
 assert.match(surface,/class="node-selection"/,view+" selection checkbox");
 assert.match(surface,/data-tree-select-all/,view+" select all");
 assert.doesNotMatch(surface,/draggable="true"/,view+" no generic dragging");
 assert.doesNotMatch(surface,/bulk-edit-button/,view+" no generic bulk editing");
}
assert.ok(render({component:LibrarySidebar}).includes('Workspace tree'));
for(const modal of ['auth','password','help','export','treeOps']){const html=render({component:WorkspaceScreen,modal});assert.ok(html.includes('role="dialog"'),modal);if(modal==='auth'||modal==='password')assert.ok(html.includes('type="password"'),modal);}
console.log('PASS workspace: actual React rendering of empty state, four views, property cards, table hierarchy, public library, authentication/help/export/operations dialogs after refactoring');
for (const [modal,count] of [['auth',2],['password',2],['forgot',1],['reset',0],['tree',1]]) {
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
const folderMenu=render({component:WorkspaceScreen,modal:'folderOps',extra});assert.ok(!folderMenu.includes('نقل المجلد وإعادة ترتيبه'));assert.ok(!folderMenu.includes('تقديم المجلد'));assert.ok(!folderMenu.includes('تأخير المجلد'));assert.ok(library.includes('تغيير مستوى المجلد أو الشجرة في المكتبة'));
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
assert.match(desktopHeading, /Workspace tree<\/bdi><\/button><\/h1>[\s\S]*?<span class="workspace-tree-type"[\s\S]*?<span class="workspace-tree-audience" data-audience="public" title="عامة"/);
assert.match(render({component:DesktopTreeHeading,extra:{...extra,tree:{...tree,visibility:'private'}}}), /data-audience="private" title="خاصة"/);
assert.match(render({component:DesktopTreeHeading,extra:{...extra,tree:{...tree,owner:'someone-else'}}}), /data-audience="others" title="مشتركة"/);
assert.doesNotMatch(heading, /aria-label="مشاركة الشجرة"/);
assert.match(desktopHeading, /workspace-visible-count[\s\S]*aria-label="مشاركة الشجرة"/);
assert.ok(!heading.includes('خصائص الشجرة'));
assert.match(heading.replaceAll('<!-- -->',''), /<h1[^>]*><button[^>]*aria-label="تحديث: Workspace tree"[^>]*><bdi>Workspace tree<\/bdi><\/button><\/h1>[\s\S]*?<span class="workspace-tree-type"[\s\S]*?workspace-tree-meta[\s\S]*?2 عقدة/);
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

for (const label of ['اضافة فرع','تراجع','إعادة الإجراء','عمليات الشجرة','حفظ التغييرات']) {
  assert.ok(actionsRow.includes('aria-label="'+label+'"'),label);
}
console.log('PASS compact navigation: schema and password actions remain in their menus only; icon controls retain accessible names and selected view state');

assert.ok(library.includes('class="sidebar-top ui-fixed-region"'));
assert.ok(/class="library-tools">[\s\S]*class="new-tree primary"[^>]*aria-label="شجرة جديدة"[\s\S]*class="library-search"[^>]*>/.test(library));
assert.ok(/<nav class="library ui-scroll-region"[^>]*>[\s\S]*<div class="sidebar-bottom ui-fixed-region">/.test(library));
assert.ok(treeOps.includes('operation-menu embedded tree-operations-menu'));
for(const language of ['ar','en','de']){
  const markup=renderToString(React.createElement(Preferences,{initialLanguage:language},React.createElement(Harness,{component:WorkspaceScreen,modal:'treeOps',extra:{owned:true}})));
  const group=markup.slice(markup.indexOf('data-focus-group="tree-data"'),markup.indexOf('data-focus-group="tree-save"'));
  assert.equal((group.match(/compact-field-row/g)||[]).length,3);
  assert.equal((group.match(/field-menu-trigger/g)||[]).length,3);
  assert.ok(group.includes('color-field-trigger'));
  assert.equal((group.match(/class="compact-field-label-icon"/g)||[]).length,3);
  assert.match(group,/lucide-list-tree[\s\S]*lucide-palette[\s\S]*lucide-folder/);
  assert.ok(group.includes('action-button'));
}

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
assert.match(headerActions, /إعدادات اللغة[\s\S]*?lucide-globe[\s\S]*?ستايل الواجهة[\s\S]*?معلومات[\s\S]*?lucide-info[\s\S]*?promo-video-button[\s\S]*?lucide-video[\s\S]*?workspace-app-logo[^>]*>[\s\S]*?brand-mark[\s\S]*?lucide-git-branch/);
for (const [language, help] of [['ar','معلومات'],['en','Information'],['de','Informationen']]) {
  const markup=renderToString(React.createElement(Preferences,{initialLanguage:language},React.createElement(Harness,{component:WorkspaceHeader,extra})));
  const helpButton=markup.match(new RegExp('<button[^>]*aria-label="'+help+'"[^>]*>[\\s\\S]*?<\\/button>'))?.[0];
  assert.ok(helpButton, language + ': help accessible name');
  assert.match(helpButton,/lucide-info/);
  assert.match(helpButton,new RegExp('title="'+help+'"'));
  assert.doesNotMatch(helpButton,new RegExp('>'+help+'<'));
}
const accountSettings = render({component:WorkspaceScreen,modal:'account',extra});
// The actual workspace dialog header must contain one merged Info action,
// never both an old information icon and a general help button.
const {messages:headerMessages}=await import('../src/shared/i18n/translations.ts');
for(const [route,title,expected] of [
  ['tree',headerMessages.newTree,1],['node',headerMessages.editNode,1],
  ['export',headerMessages.export,1],['import',headerMessages.import,1],
  ['importPreview',headerMessages.previewImportedData,1],['treePermissions',headerMessages.collaborationPermissions,1],
  ['account',headerMessages.accountSettings,1],['help',headerMessages.desktopHelp,0],['confirmLogout',headerMessages.logOut,0],
]){
  const html=render({component:WorkspaceScreen,modal:route,extra:{...extra,editId:leaf.id,draft:leaf}});
  const start=html.indexOf('data-motion-content="'+title+'"');assert(start>=0,route);
  const header=html.slice(html.indexOf('<header',start),html.indexOf('</header>',start)+9);
  assert.equal((header.match(/class="icon-button transfer-info-button"/g)||[]).length,expected,route+' header');
  assert.doesNotMatch(header,/general-help-button|context-help-button/);
}
assert.match(accountSettings, /dialog-header[\s\S]*?title="معلومات إعدادات الحساب"[\s\S]*?lucide-info/);
const {catalog:accountCopy}=await import('../src/shared/i18n/translations.ts');
for(const lang of ['ar','en','de']){
  const html=renderToString(React.createElement(Preferences,{initialLanguage:lang},React.createElement(Harness,{component:WorkspaceScreen,modal:'account',extra})));
  assert(html.includes('aria-label="'+accountCopy.accountSettingsInformation[lang]+'"'));
  assert(!html.includes(accountCopy.accountUsernameHelp[lang]));
  assert(!html.includes(accountCopy.communityVisibilityHelp[lang]));
  assert(html.includes(accountCopy.emailNotVerified[lang]), 'email verification status remains visible');
  assert(html.includes(accountCopy.sendEmailVerificationLink[lang]));
}
assert.match(accountSettings, /حفظ التغييرات[\s\S]*?<hr class="account-settings-divider"\/>[\s\S]*?<bdi>[^<]+@[^<]+<\/bdi>/);
assert.match(accountSettings, /إعادة تعيين[\s\S]*?<footer class="account-legal-links"><a[^>]*href="\/privacy"[\s\S]*?<a[^>]*href="\/delete-account"[\s\S]*?<\/footer>/);

assert.equal((headerActions.match(/<button[^>]*class="icon-button(?: [^"]+)?"/g)||[]).length,4);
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
    const toggleSlot = "workspace-view-shortcuts";
    assert.match(markup,new RegExp(toggleSlot+'[\\s\\S]*workspace-fullscreen-toggle[^>]*aria-label="عرض بملء الشاشة"'),view);
    assert.equal((markup.match(/class="(?:icon-button|button) tree-operations-action"/g)||[]).length,1,view);
    if (desktop) {
      assert.match(markup,/workspace-tree-actions[^>]*>[\s\S]*?class="icon-button tree-operations-action"/,view);
      assert.ok(markup.indexOf('workspace-fullscreen-toggle') < markup.indexOf('workspace-tree-actions'),view);
    }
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
assert.match(tableMarkup, /canvas-header[\s\S]*?canvas-selection-actions[\s\S]*?class="icon-button table-settings-button"[^>]+aria-label="خيارات الجدول"[\s\S]*?lucide-sliders-horizontal[\s\S]*?<table/);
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
assert.match(desktopTableToolbar, /workspace-actions-row[\s\S]*workspace-tree-actions[\s\S]*aria-label="أضف عقدة"[\s\S]*<span>أضف عقدة<\/span>[\s\S]*aria-label="حفظ التغييرات"[\s\S]*<span>حفظ<\/span>[\s\S]*aria-label="تراجع"[\s\S]*aria-label="إعادة الإجراء"[\s\S]*aria-label="عمليات الشجرة"/);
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
const {default:TypesDialog,TypeDetailsDialog}=await import('../src/features/meta/components/TypesDialog.tsx');
const {default:DesktopApplicationMenu}=await import('../src/workspace/components/DesktopApplicationMenu.tsx');
const {MenuSection,MenuItem,isTransientSubmenuFocus}=await import('../src/workspace/components/DesktopMenuPrimitives.tsx');
const {PencilLine,Braces}=await import('lucide-react');
const {catalog:typesCatalog}=await import('../src/shared/i18n/translations.ts');
for(const language of ['ar','en','de']){
  const markup=renderToString(React.createElement(Preferences,{initialLanguage:language},React.createElement(Harness,{component:TypesDialog,modal:'types',extra:{typeForm:{name:'Example',color:'#123456',icon:'★',semantics:'content'}}})));
  assert.match(markup,/class="icon-button data-translation-picker"/);
  const form=markup.slice(markup.indexOf('class="type-form-fields"'));
  assert.equal((form.match(/compact-field-row/g)||[]).length,4);
  for(const key of ['name','icon','color','baseBehavior'])assert(form.includes(typesCatalog[key][language]));

}
const typeFetchBefore=globalThis.fetch;
const typeCreateRequests=[];
globalThis.fetch=async(path,options)=>{assert.equal(path,'/api/workspace');typeCreateRequests.push(JSON.parse(options.body));return Response.json({id:'custom-type'});};
try{
  function TypeTranslationProbe(){
    const [typeForm,setTypeForm]=React.useState({name:'  Project  ',icon:'P',color:'#123456',semantics:'tasks'});
    return React.createElement(WorkspaceContext.Provider,{value:{modal:'types',types:baseTypes,$tr:value=>value,typeForm,setTypeForm,typeName:t=>t.name,run:work=>work(),workspace:async()=>{},setNotice:()=>{},busy:false}},React.createElement(TypesDialog));
  }
  let fixture;
  await act(async()=>{fixture=create(withPrompts(React.createElement(TypeTranslationProbe)));});
  const iconMenu=fixture.root.findAllByType(FieldMenu).find(menu=>menu.props['aria-label']===typesCatalog.icon.ar);
  assert(iconMenu);
  assert(optionsOf(iconMenu).length>20);assert(optionsOf(iconMenu).includes('📚'));
  await act(async()=>iconMenu.props.onValueChange('📚'));
  await act(async()=>fixture.root.findByProps({className:'icon-button data-translation-picker'}).props.onClick());
  const translation=()=>fixture.root.findByProps({className:'data-translation-form'});
  const toggle=language=>translation().findAllByType('button').find(button=>button.findAllByType('bdi').some(span=>span.props.lang===language));
  await act(async()=>toggle('de').props.onClick());
  await act(async()=>toggle('en').props.onClick());
  for(const [language,value] of [['ar','مشروع'],['de','Projekt'],['en','Project']]){
    const input=translation().findAllByProps({lang:language}).find(node=>node.type==='input');
    assert.equal(input.props.dir,'auto');
    await act(async()=>input.props.onChange({target:{value}}));
  }
  await act(async()=>translation().findAllByType('button').find(button=>button.children.includes(typesCatalog.dataTranslationApply.ar)).props.onClick());
  await act(async()=>fixture.root.findByType('form').props.onSubmit({preventDefault(){}}));
  assert.deepEqual(typeCreateRequests[0],{action:'type',name:'  Project  ',icon:'📚',color:'#123456',semantics:'tasks',nameVariants:{ar:'مشروع',en:'Project',de:'Projekt'}});
  const emptyTrigger=fixture.root.findByProps({className:'icon-button data-translation-picker'});
  assert.equal(emptyTrigger.props.disabled,false);
  await act(async()=>emptyTrigger.props.onClick());
  assert.ok(translation().findAllByType('p').some(p=>p.children.includes(typesCatalog.dataTranslationNoText.ar)));
  await act(async()=>translation().findAllByType('button').find(button=>button.children.includes(typesCatalog.dataTranslationApply.ar)).props.onClick());
  assert.equal(typeCreateRequests.length,1,'empty translations must not create another type');
  await act(async()=>fixture.unmount());
}finally{globalThis.fetch=typeFetchBefore;}
const {default:NodeDialog}=await import('../src/features/tree-editor/components/node-actions/NodeDialog.tsx');
const {WorkspaceDeviceActions}=await import('../src/features/preferences/components/PreferenceActions.tsx');
const syncWarning='تعذّر مزامنة التفضيلات. التغييرات محفوظة على هذا الجهاز.';
const deviceMarkup=render({component:WorkspaceDeviceActions,extra:{preferences:{ready:true,error:syncWarning}}});
const syncMessageId=deviceMarkup.match(/<p class="action-hint" id="([^"]+)" role="alert">تعذّر مزامنة التفضيلات/)?.[1];
assert.ok(syncMessageId);
assert.ok(deviceMarkup.includes('aria-describedby="'+syncMessageId+'"'));
assert.match(deviceMarkup,/settings-sync-notice[\s\S]*التغييرات محفوظة على هذا الجهاز\.[\s\S]*إعادة محاولة المزامنة/);
const appearanceMarkup=render({component:NodeDialog,modal:'node',extra:{owned:true,editId:leaf.id,draft:leaf}});
assert.match(appearanceMarkup,/compact-field-row[^"]*"[^>]*><span class="compact-field-label">الاسم[\s\S]*?<span class="compact-field-control"><input[\s\S]*?compact-field-row[^"]*"[^>]*><span class="compact-field-label">مستوى العقدة<\/span><span class="compact-field-control"><button/);
const {default:CheckForUpdatesAction}=await import('../src/workspace/components/CheckForUpdatesAction.tsx');
const updateMarkup=render({component:CheckForUpdatesAction});
assert.match(updateMarkup,/update-check-version/);
const releaseFetch=globalThis.fetch;
try {
  const {catalog,messages}=await import('../src/shared/i18n/translations.ts');
  for(const language of ['ar','en','de']){
    const $tr=(key,...args)=>Object.entries(messages).find(([,value])=>value===key)
      ? catalog[Object.entries(messages).find(([,value])=>value===key)[0]][language].replace(/\{(\d+)\}/g,(_,n)=>args[n]??'')
      : key;
    let fixture;
    await act(async()=>{fixture=create(React.createElement(WorkspaceContext.Provider,{value:{$tr,dirty:false}},React.createElement(CheckForUpdatesAction)));});
    for(const [remote,expected] of [
      ['2026-12-19T07:00:00.000Z',$tr(messages.appIsUpToDate)],
      ['2026-12-25T07:00:00.000Z',$tr(messages.appUpdateVersionAvailable,'3.6.99')],
      [null,$tr(messages.appUpdateCheckFailed)]
    ]){
      globalThis.fetch=async()=>({ok:remote!==null,json:async()=>({version:remote,release:'3.6.99'})});
      await act(async()=>fixture.root.findAllByType('button')[0].props.onClick());
      const status=fixture.root.findByProps({role:'status'});
      assert.equal(status.props.className,'update-check-status');
      assert.equal(status.children.join(''),expected);
    }
    await act(async()=>fixture.unmount());
  }
} finally {globalThis.fetch=releaseFetch;}

for(const [language,representation] of [['en','Node level'],['de','Knotenebene']]){
  const localized=renderToString(React.createElement(Preferences,{initialLanguage:language},React.createElement(Harness,{component:NodeDialog,modal:'node',extra:{owned:true,editId:leaf.id,draft:leaf}})));
  assert.match(localized,new RegExp('compact-field-label">Name[\\s\\S]*?compact-field-control"><input[\\s\\S]*?compact-field-label">'+representation+'</span><span class="compact-field-control"><button'));
  const update=renderToString(React.createElement(Preferences,{initialLanguage:language},React.createElement(Harness,{component:CheckForUpdatesAction})));
  assert.match(update,/update-check-version/);
}

assert.match(appearanceMarkup,/compact-field-group node-identity-fields node-general-fields" data-compact-field-columns="1"[\s\S]*compact-field-label">الاسم[\s\S]*compact-field-label">مستوى العقدة[\s\S]*compact-field-label">اللون[\s\S]*color-field-trigger[\s\S]*compact-field-row node-attachment-field"[\s\S]*compact-field-label">ملف[\s\S]*file-field-button/);
// Verify actual create/edit modal rather than the unwrapped form: the original
// appearance group must stay outside the default folded, disabled advanced fields.
const appearanceSchema=[{id:'option',name:'Optional detail',type:'text',options:[],children:[]}];
for(const [language,color,attachment] of [['ar','اللون','ملف'],['en','Color','File'],['de','Farbe','Datei']]) {
  for(const editId of [undefined,leaf.id]) {
    const nodeModal=renderToString(React.createElement(Preferences,{initialLanguage:language},React.createElement(Harness,{component:WorkspaceScreen,modal:'node',extra:{owned:true,editId,draft:leaf,definitions:appearanceSchema}})));
    const appearancePattern=/class="compact-field-group node-identity-fields node-general-fields" data-compact-field-columns="1"/;
    assertUnfoldedTranslationControl(nodeModal,appearancePattern,language+' '+(editId?'edit':'create')+' color+attachment');
    const position=nodeModal.search(appearancePattern),advanced=nodeModal.indexOf('data-dialog-advanced-toggle',position);
    assert(advanced>position,language+' appearance precedes collapsed advanced fields');
    assert(nodeModal.slice(position,advanced).includes('>'+color+'</span>'));
    assert(nodeModal.slice(position,advanced).includes('>'+attachment+'</span>'));
    assert.match(nodeModal.slice(position,advanced),/color-field-trigger[\s\S]*file-field-button/);
    assert.match(nodeModal.slice(advanced),/fieldset class="dialog-advanced-section" hidden="" disabled=""[\s\S]*Optional detail/);
  }
}
const noOptional=render({component:WorkspaceScreen,modal:'node',extra:{owned:true,editId:leaf.id,draft:leaf,definitions:[]}});
const noOptionalAppearance=noOptional.indexOf('class="compact-field-group node-identity-fields node-general-fields"');
assert.doesNotMatch(noOptional.slice(noOptionalAppearance,noOptional.indexOf('</form>',noOptionalAppearance)),/data-dialog-advanced-toggle/, 'no empty advanced toggle after moving appearance into the general form');
const shortcutAppearance=render({component:WorkspaceScreen,modal:'node',extra:{owned:true,editId:'alias',draft:{...leaf,id:'alias',shortcutTo:'leaf'},definitions:[]}});
assert.match(shortcutAppearance,/node-general-fields[\s\S]*color-field-trigger/);
assert.doesNotMatch(shortcutAppearance,/node-attachment-field/);
console.log('PASS dialog formatting: sync status linked to Retry and general node appearance remains visible while optional settings stay folded');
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
  assert.match(shortcutDialog,/العلاقة مع العقدة الأب/);
  assert.match(shortcutDialog,/العلاقات المسموحة مع الأب/);
  assert.match(shortcutDialog,/Part of/);
  assert.doesNotMatch(shortcutDialog,/Depends on|العلاقات المسموحة للأبناء/);
}
assert.doesNotMatch(renderShortcutRelations(null, 'alias'),/العلاقة مع العقدة الأب/);
function RelationColumnProbe(){presentation=useTreePresentation(relationColumnTree);return null;}
await act(async()=>{instance=create(React.createElement(RelationColumnProbe));});
await act(async()=>presentation.setView('table'));
assert.ok(presentation.keys.includes('relationTypeId'));
assert.ok(presentation.keys.includes('allowedChildRelationTypeIds'));
assert.ok(presentation.keys.includes('allowedParentRelationTypeIds'));
assert.equal(presentation.label('allowedParentRelationTypeIds'),'العلاقات المسموحة مع الأب');
assert.equal(presentation.label('relationTypeId'),'العلاقة مع العقدة الأب');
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
assert.deepEqual(presentation.visibleRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(({node})=>node.id),['leaf']);
await act(async()=>presentation.setSort({key:'quizPoints',dir:1}));
for(const mode of ['grid','slides','tree']){
  await act(async()=>presentation.setView(mode));
  assert.equal(presentation.sort?.key,'quizPoints','a table-only quiz sort remains active in '+mode);
  const matching=mode==='tree'?presentation.outlineRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(r=>r.node):presentation.levelNodes;
  assert.deepEqual(matching.map(n=>n.id),['leaf'],'a table-only filter remains active in '+mode);
}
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
assert.deepEqual(presentation.visibleRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(r=>r.node.id),['leaf']);
await act(async()=>presentation.setSort({key:'status',dir:1}));
await act(async()=>presentation.setView('grid'));
assert.equal(presentation.flatCardSorting,true);
assert.equal(presentation.taskBoard,false,'ordinary sorting must not split flat cards into status lanes');
assert.deepEqual(presentation.levelNodes.map(n=>n.id),['leaf']);
await act(async()=>presentation.setView('slides'));
assert.deepEqual(presentation.levelNodes.map(n=>n.id),['leaf']);
await act(async()=>presentation.setView('table'));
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
  assert.deepEqual(presentation.visibleRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(r=>r.node.id),['leaf']);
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
assert.deepEqual(instance.root.findByProps({className:'filter-comparison-meaning'}).children,['أكبر من']);
await act(async()=>instance.root.findByProps({'aria-label':'استثناء القيم المطابقة'}).props.onClick());assert.equal(chosen.exclude,true);assert.equal(chosen.operator,'gt');
assert.ok(instance.root.findAllByType('button').find(b=>String(b.props.className).startsWith('column-filter-options')).props['aria-label'].includes('أكبر من'));
assert.equal(instance.root.findByProps({'aria-label':'أكبر من'}).props['aria-pressed'],true);
assert.equal(instance.root.findByProps({'aria-label':'استثناء القيم المطابقة'}).props['aria-pressed'],true);
assert.ok(instance.root.findAllByType('button').find(b=>String(b.props.className).startsWith('column-filter-options')).props.title.includes('استثناء القيم المطابقة'));
assert.equal(instance.root.findAllByProps({className:'filter-current-selection'}).length,0);
assert.equal(instance.root.findAllByType('dialog').length,1);
await act(async()=>instance.unmount());
const regexLabels={ar:["تعبير نمطي","دليل التعبيرات النمطية","إغلاق"],en:["Regular expression","Regular expression guide","Close"],de:["Regulärer Ausdruck","Leitfaden für reguläre Ausdrücke","Schließen"]};
const {regexHelpGroups}=await import('../src/domain/filtering/regex-guide.ts');
const {compileFilter:compileRegexGuide}=await import('../src/domain/filtering/filtering.ts');
const verifiedPatterns=regexHelpGroups.flatMap(group=>group.rows.flatMap(row=>row.patterns));
for(const pattern of verifiedPatterns) for(const caseSensitive of [true,false]){
  assert.equal(compileRegexGuide({operator:'regex',value:pattern,caseSensitive,exclude:false}).error,null,pattern);
}
for(const [pattern,yes,no] of [
  ['^(Java|Python)$','Java','JavaScript'],['^a{2,4}$','aaa','aaaaa'],
  [String.raw`^\p{Arabic}+$`,'عرب','abc'],[String.raw`\bword\b`,' word ','sword'],
  [String.raw`\Q[a-z]\E`,'[a-z]','a'],['(?s)^a.b$','a\nb','a\n\nb'],
  ['(?m)^Java$','x\nJava\ny','JavaScript'],['(?i:Java)','JAVA','Python']
]){
  const compiled=compileRegexGuide({operator:'regex',value:pattern,caseSensitive:true,exclude:false});
  assert.equal(compiled.error,null,pattern);assert.equal(compiled.test(yes),true,pattern);assert.equal(compiled.test(no),false,pattern);
}
for(const pattern of ['(?=a)a','(?<=a)b',String.raw`(a)\1`,'a++','(?>a)','a{1001}']){
  assert(compileRegexGuide({operator:'regex',value:pattern,caseSensitive:true,exclude:false}).error,pattern);
}
function RegexFilterProbe(){
  const [rule,onChange]=React.useState({operator:'contains',value:'Java',exclude:false,caseSensitive:false});
  return React.createElement(ColumnFilterOptions,{rule,type:'text',label:'Search',options:[],onChange});
}
const regexPriorElement=globalThis.document.documentElement;
globalThis.document.documentElement={lang:'ar',dir:'rtl',dataset:{}};
try { for(const [language,[label,guideTitle,closeLabel]] of Object.entries(regexLabels)){
  const doc={activeElement:null,addEventListener(){},removeEventListener(){}};
  const nativeDialog=()=>({ownerDocument:doc,open:false,isConnected:true,
    querySelector(){return null;},contains(){return false;},showModal(){this.open=true;},close(){this.open=false;}});
  const filterPanel=nativeDialog(),guidePanel=nativeDialog();
  await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:language},React.createElement(RegexFilterProbe)),{
    createNodeMock:e=>e.type==='dialog'?(e.props.className.includes('regex-guide-dialog')?guidePanel:filterPanel):null
  });});
  await act(async()=>instance.root.findAllByType('button').find(b=>String(b.props.className).startsWith('column-filter-options')).props.onClick());
  assert.equal(filterPanel.open,true);
  assert.equal(instance.root.findAllByProps({className:'icon-button regex-help-trigger'}).length,0);
  await act(async()=>instance.root.findByProps({'aria-label':label}).props.onClick());
  const meaning=instance.root.findByProps({className:'filter-comparison-meaning'});
  const hint=instance.root.findByProps({className:'icon-button regex-help-trigger'});
  assert.equal(meaning.children.join(''),label);
  assert.equal(hint.parent,meaning.parent,'the icon is beside the selected comparison');
  assert.equal(hint.props['aria-label'],guideTitle);
  assert.equal(instance.root.findAllByType('dialog').length,1);
  assert.equal(instance.root.findAllByProps({className:'filter-regex-example'}).length,0);
  await act(async()=>hint.props.onClick({currentTarget:{ownerDocument:doc,closest:()=>filterPanel}}));
  assert.equal(filterPanel.open,false,'caller is suspended even when a touch button is not focused');
  assert.equal(guidePanel.open,true);
  const help=instance.root.findByProps({className:'app-dialog modal regex-guide-dialog'});
  assert(help.findAllByType('h2').some(h=>h.children.includes(guideTitle)));
  assert.equal(help.findAllByProps({className:'regex-guide-group'}).length,regexHelpGroups.length);
  assert.deepEqual(help.findAllByType('code').map(node=>node.children.join('')),verifiedPatterns);
  assert(help.findAllByType('bdi').every(node=>node.props.dir==='ltr'));
  await act(async()=>help.findByProps({'aria-label':closeLabel}).props.onClick());
  assert.equal(guidePanel.open,false);
  assert.equal(filterPanel.open,true,'closing help restores the same filter dialog');
  assert.equal(instance.root.findAllByType('dialog').length,1);
  assert.equal(instance.root.findByProps({'aria-label':label}).props['aria-pressed'],true);
  await act(async()=>instance.unmount());
}} finally {if(regexPriorElement)globalThis.document.documentElement=regexPriorElement;else delete globalThis.document.documentElement;}
console.log('PASS symbolic column filter: operator/include-exclude choices retain the value, selected state and accessible summary');
const {default:SearchControl}=await import('../src/features/tree-editor/components/toolbar/SearchControl.tsx');
const searchMarkup=render({component:SearchControl});assert.ok(searchMarkup.includes('column-filter-dialog'));assert.ok(searchMarkup.includes('البحث ضمن'));assert.ok(!searchMarkup.includes('<details'));
const {default:LogicFilterEditor,logicFilterHelpGroups}=await import('../src/features/tree-editor/components/toolbar/LogicFilterEditor.tsx');
assert.deepEqual(logicFilterHelpGroups.slice(0,4).map(group=>group.syntax),['AND / &&','OR / ||','NOT / !','CONTAINS']);
assert.ok(logicFilterHelpGroups.every(group=>!/[\u0600-\u06ff]/u.test(group.syntax)));
let allowCascade=false,confirmText="";
function TextFilterLayoutProbe({advanced}) {
  const [rule, onChange]=React.useState({operator:'contains',value:'Example',exclude:false,caseSensitive:false});
  const [current,setCurrent]=React.useState({expressions:[{name:'first',expression:'TRUE',localizedName:{source:'first',variants:{ar:'الأول'}}},{name:'second',expression:'FALSE'}],result:'second'});
  return withPrompts(React.createElement(ColumnFilterOptions,{
    rule,type:'text',label:'Search',options:[],onChange,
    advancedContent:advanced ? React.createElement(LogicFilterEditor,{
      current,fields:[],onApply:setCurrent,
    }) : undefined,
  }),{confirmAction:async(text)=>{confirmText=text;return allowCascade;}});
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
const bindingRows=()=>instance.root.findAllByType('div').filter(el=>el.props['data-logic-saved-expression']);
assert.equal(bindingRows().length,2);
assert.ok(bindingRows()[0].findByProps({'aria-label':'تعديل التعبير: الأول'}));
assert.ok(instance.root.findByProps({'aria-label':'دليل التعبيرات المنطقية'}));
assert.ok(instance.root.findByProps({'data-expression-reference':'first'}));
await act(async()=>bindingRows()[1].findByProps({'aria-label':'حذف التعبير: second'}).props.onClick());
assert.equal(bindingRows().length,2,'cancel preserves referenced expression');assert(confirmText.includes('second'));
await act(async()=>bindingRows()[0].findByProps({'aria-label':'حذف التعبير: الأول'}).props.onClick());
assert.equal(bindingRows().length,1);
assert.equal(bindingRows()[0].props['data-logic-saved-expression'],'second');
allowCascade=true;await act(async()=>instance.root.findByProps({'data-delete-all-expressions':''}).props.onClick());assert.equal(bindingRows().length,0,'confirmed delete-all removes the reference and alias');
await act(async()=>instance.update(React.createElement(TextFilterLayoutProbe,{advanced:false})));
assert.equal(advancedToggle(),undefined,'no empty advanced section on ordinary column filters');
assert.equal(sensitive().props['aria-pressed'],true);
await act(async()=>instance.unmount());
console.log('PASS filter layout: case sensitivity is immediately usable and expression deletion sits beside its input');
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
const {catalog:importCatalog}=await import('../src/shared/i18n/translations.ts');
for(const language of ['ar','en','de']){
  const markup=renderToString(React.createElement(Preferences,{initialLanguage:language},React.createElement(Harness,{component:WorkspaceScreen,modal:'import',extra:{importFlow:{importFormat:'pdf'}}})));
  const start=markup.indexOf('class="import-options"');
  assert.ok(start>=0);
  const fields=markup.slice(start);
  assert.match(fields,/class="compact-field-group import-format-fields" data-compact-field-columns="2"/);
  assert.equal((fields.match(/compact-numeric-field/g)||[]).length,4);
  const indent=fields.indexOf(importCatalog.indentationSpacesTab[language]);
  assert.ok(indent>=0 && indent<fields.indexOf(importCatalog.excelHeaderRow[language]));
  assert.ok(!fields.includes(importCatalog.importSettingsAndFieldMapping[language]));
  assert.equal((fields.match(new RegExp('class="compact-field-label">'+importCatalog.ocrLanguage[language],'g'))||[]).length,1);
}
const {PropertyFieldBranches}=await import('../src/shared/ui/PropertyFieldBranches.tsx');
const propertyHierarchy=[{key:'grand',name:'Grandparent',children:[{key:'parent',name:'Parent',children:[{key:'leaf',name:'Leaf',field:{key:'leaf'},children:[]}]}]}];
for(const direction of ['ltr','rtl']){
  const markup=renderToString(React.createElement('div',{dir:direction},React.createElement(PropertyFieldBranches,{fields:propertyHierarchy,render:(field,name)=>name,disclosureLabel:name=>name})));
  assert.match(markup,/data-property-field-depth="0"[\s\S]*data-property-field-depth="1"[\s\S]*data-property-field-depth="2"/);
  assert.match(markup,/data-property-field-depth="2"[^>]*><div class="property-field-line"><span class="disclosure property-field-leaf" aria-hidden="true"><\/span>/);
}
const currentImport=render({component:WorkspaceScreen,modal:'import',extra:{importFlow:{importTarget:'current',importParent:'root',importPosition:0}}});
assert.match(currentImport,/import-entry-fields[\s\S]*import-destination[\s\S]*الإدراج تحت العقدة[\s\S]*موضع الإدراج/);
const automaticImport=render({component:WorkspaceScreen,modal:'import',extra:{importFlow:{importFormat:'auto'}}});assert(!automaticImport.match(/type="file"[^>]*accept=/));assert(automaticImport.includes('field-menu-trigger'));assert(!automaticImport.includes('نسخة أغصان JSON'));assert(automaticImport.includes('معلومات الاستيراد'));assert(!automaticImport.includes('دون استبدال بياناتها'),'import information stays behind its single info icon');
const {default:TemplateFields}=await import('../src/features/tree-editor/components/tree-settings/TemplateFields.tsx');
let templateState,templateSettings;
const {TransientSettings: TemplateTestSettings,useSettings:useTemplateTestSettings}=await import('../src/features/preferences/settings-store.tsx');
const templateText='Old {{name}}',levelText='Item {{name}}';
const originalTemplate={template:templateText,templateRichText:{text:templateText,marks:[{start:0,end:3,bold:true}]},levelTemplates:{item:{template:levelText,richText:{text:levelText,marks:[{start:0,end:4,italic:true}]}}}};
const templateTree={id:'template-consumer',type:'content',nodeLevels:[{id:'category',label:'Folder'},{id:'item',label:'Invoice'}]};
function TemplateProbe({archive=false,busy=false}={}){templateSettings=useTemplateTestSettings();const [options,setOptions]=React.useState(originalTemplate);templateState=options;return React.createElement(WorkspaceContext.Provider,{value:{tree:templateTree,modal:archive?'exportLibraryAll':'export',busy,language:'en',$tr:v=>translateText(v,'en'),exportOptions:options,setExportOptions:setOptions,keys:['name','p:cost','p:color'],label:k=>k}},React.createElement(TemplateFields));}
await act(async()=>{instance=create(React.createElement(TemplateTestSettings,{owner:'test'},React.createElement(TemplateProbe)));});
assert.equal(instance.root.findByProps({'data-export-empty-templates':''}).props.className,undefined,'empty content template library is normal text, not a warning');
await act(()=>templateSettings.set('account:richExpressions',[{id:'general',name:'General',scope:'general',expression:'General {{name}}'},{id:'alternative',name:'Alternative',scope:'general',expression:'Alternative {{name}}'},{id:'overlap-general',name:'General item',scope:'general',levelIds:['item'],expression:'{{name}}'},{id:'wrong-type',name:'Wrong type',scope:'general',treeTypeId:'tasks',expression:'{{name}}'}]));
await act(()=>templateSettings.set('tree:template-consumer:richExpressions',[{id:'invoice',name:'Invoice',scope:'private',expression:'{{p:cost}}',levelIds:['item']},{id:'folder',name:'Folder',scope:'private',expression:'{{name}}',levelIds:['category']},{id:'overlap',name:'Overlap',scope:'private',expression:'{{name}}',levelIds:['item']},{id:'missing',name:'Incompatible',scope:'private',expression:'{{p:unavailable}}'}]));
const pickExport=id=>instance.root.findByProps({'data-export-expression-id':id});
assert.equal(instance.root.findAllByType('textarea').length,0);
assert(!instance.root.findAllByProps({'data-export-expression-id':'missing'}).length);
assert(!instance.root.findAllByProps({'data-export-expression-id':'wrong-type'}).length);
await act(()=>pickExport('general').props.onChange({currentTarget:{checked:true}}));
await act(()=>pickExport('invoice').props.onChange({currentTarget:{checked:true}}));
assert.equal(pickExport('overlap').props.disabled,false);
await act(()=>pickExport('overlap').props.onChange({currentTarget:{checked:true}}));
assert.deepEqual(templateState.expressionIds,['general','overlap']);
assert.equal(pickExport('invoice').props.checked,false);
assert.equal(pickExport('invoice').props.disabled,false);
await act(()=>pickExport('overlap-general').props.onChange({currentTarget:{checked:true}}));
assert.deepEqual(templateState.expressionIds,['general','overlap-general'],'general and private definitions compete for the same specific level');
await act(()=>pickExport('alternative').props.onChange({currentTarget:{checked:true}}));
assert.deepEqual(templateState.expressionIds,['overlap-general','alternative'],'all-level fallback replaces only the previous fallback');
await act(()=>pickExport('general').props.onChange({currentTarget:{checked:true}}));
await act(()=>pickExport('invoice').props.onChange({currentTarget:{checked:true}}));
await act(()=>pickExport('folder').props.onChange({currentTarget:{checked:true}}));
assert.deepEqual(templateState.expressionIds,['general','invoice','folder']);
await act(()=>templateSettings.set('tree:template-consumer:richExpressions',templateSettings.values['tree:template-consumer:richExpressions'].map(def=>def.id==='invoice'?{...def,usage:'card'}:def)));
assert(!instance.root.findAllByProps({'data-export-expression-id':'invoice'}).length);
assert.equal(instance.root.findByProps({'data-export-unavailable-expressions':''}).props.className,'service-note','unavailable previously selected templates remain a real warning');
assert.deepEqual(templateState.expressionIds,['general','invoice','folder'],'usage change must not remove stored export selection');
await act(()=>pickExport('folder').props.onChange({currentTarget:{checked:false}}));
assert.deepEqual(templateState.expressionIds,['general','invoice'],'changing another setting preserves unavailable selection');
await act(()=>pickExport('overlap').props.onChange({currentTarget:{checked:true}}));
assert.deepEqual(templateState.expressionIds,['general','invoice','overlap'],'an unavailable overlapping definition is retained');
await act(()=>pickExport('overlap').props.onChange({currentTarget:{checked:false}}));
await act(()=>pickExport('folder').props.onChange({currentTarget:{checked:true}}));

await act(()=>templateSettings.set('tree:template-consumer:richExpressions',templateSettings.values['tree:template-consumer:richExpressions'].map(def=>def.id==='invoice'?{...def,usage:'export'}:def)));
assert(pickExport('invoice').props.checked,'restoring export permission restores selection');
await act(()=>instance.update(React.createElement(TemplateTestSettings,{owner:'test'},React.createElement(TemplateProbe,{busy:true}))));
assert.equal(pickExport('overlap').props.disabled,true);
await act(()=>pickExport('overlap').props.onChange({currentTarget:{checked:true}}));
assert.deepEqual(templateState.expressionIds,['general','invoice','folder'],'busy export cannot change selection');
await act(()=>instance.update(React.createElement(TemplateTestSettings,{owner:'test'},React.createElement(TemplateProbe))));


assert.equal(templateState.template,templateText);
assert.deepEqual(templateState.templateRichText,originalTemplate.templateRichText);
assert.deepEqual(templateState.levelTemplates,originalTemplate.levelTemplates);
assert(instance.root.findByProps({'data-export-legacy-template':''}));
await act(()=>pickExport('invoice').props.onChange({currentTarget:{checked:false}}));
assert.equal(pickExport('overlap').props.disabled,false);
await act(()=>instance.update(React.createElement(TemplateTestSettings,{owner:'test'},React.createElement(TemplateProbe,{archive:true}))));
assert(pickExport('general'));
assert(!instance.root.findAllByProps({'data-export-expression-id':'folder'}).length);
await act(async()=>instance.unmount());
console.log('PASS saved export expression selector, scoped selection, readonly legacy fallback and archive restriction');
const {default:ExportDialog}=await import('../src/features/export/components/ExportDialog.tsx');
const {messages:exportMessages}=await import("../src/shared/i18n/translations.ts");
let exportedFormats=[],exportedFontSizes=[],exportDefaults=[],exportState,exportColumns;
const exportFixture={template:'{{name}}',fields:['name','props'],pageColumns:2,font:'Arial',size:12,color:'#222222',imageMode:'link',compact:false,toc:false,pageNumbers:true,rtl:false,sum:false,excelStyled:true};
const tableFixture={ordered:['name','kind'],hidden:[]};
function CompactExportProbe({modal='export',view='grid'}={}){const [options,setOptions]=React.useState(exportFixture),[columns,setColumns]=React.useState(['name']);exportState=options;exportColumns=columns;return React.createElement(WorkspaceContext.Provider,{value:{modal,view,tree,keys:['name'],tableSettingsKeys:['name','kind','status','p:cost'],tableColumns:tableFixture,label:key=>key,$tr:value=>translateText(value,'en'),preferences:{ready:true,set(key,value){if(key==='account:export')exportDefaults.push(value);}},exportOptions:options,setExportOptions:setOptions,columns,setColumns,exportFile(format,scope){exportedFormats.push([format,modal==='export'?scope:'library']);exportedFontSizes.push(options.size);},setNotice(){},busy:false}},React.createElement(ExportDialog));}
const exportType=()=>instance.root.findAllByType(FieldMenu).find(menu=>menu.props['aria-label']==='Export type');
const exportScopeMenu=()=>instance.root.findAllByType(FieldMenu).find(menu=>menu.props['aria-label']==='Export scope');
const exportSubmit=()=>instance.root.findByProps({className:'export-format-actions'}).findByType('button');
const exportSection=(id)=>instance.root.findAllByProps({'data-focus-group':id});
await test("Document export font size allows clearing and retyping while actions receive only a bounded number",async()=>{
  await act(async()=>{instance=create(React.createElement(CompactExportProbe));});
  const fontSize=()=>instance.root.findAllByType('input').find(input=>input.props.type==='number'&&input.props.min===8&&input.props.max===32);
  const enter=async value=>act(async()=>fontSize().props.onChange({currentTarget:{value}}));
  const blur=async()=>act(async()=>fontSize().props.onBlur());
  assert.equal(fontSize().props.value,'12');
  assert.equal(fontSize().props['aria-label'],translateText(exportMessages.size,'en'));
  await enter('');assert.equal(fontSize().props.value,'');assert.equal(exportState.size,12);
  await enter('1');assert.equal(fontSize().props.value,'1');assert.equal(exportState.size,8);
  await enter('14');assert.equal(fontSize().props.value,'14');assert.equal(exportState.size,14);
  // Export while still focused (mobile browsers need not blur the field).
  await act(async()=>exportSubmit().props.onClick());assert.equal(exportedFontSizes.at(-1),14);
  await blur();assert.equal(fontSize().props.value,'14');
  await enter('');await enter('8');
  let prevented=0,blurred=0;
  await act(async()=>fontSize().props.onKeyDown({key:'Enter',nativeEvent:{isComposing:false},preventDefault(){prevented++},currentTarget:{blur(){blurred++;fontSize().props.onBlur();}}}));
  assert.equal(prevented,1);assert.equal(blurred,1);assert.equal(fontSize().props.value,'8');assert.equal(exportState.size,8);
  await enter('99');assert.equal(fontSize().props.value,'99');assert.equal(exportState.size,32);
  const saveDefaults=instance.root.findByProps({className:'export-default-actions'}).findByType('button');
  await act(async()=>saveDefaults.props.onClick());assert.equal(exportDefaults.at(-1).size,32);
  await blur();assert.equal(fontSize().props.value,'32');
  await enter('');await blur();assert.equal(fontSize().props.value,'32');assert.equal(exportState.size,32);
  await enter('NaN');await blur();assert.equal(fontSize().props.value,'32');assert.equal(exportState.size,32);
  for(const format of ['pdf','word-pdf']){
    await act(async()=>exportType().props.onValueChange(format));
    await enter('');await enter('2');await enter('20');
    await act(async()=>exportSubmit().props.onClick());assert.equal(exportedFontSizes.at(-1),20);
    await blur();assert.equal(fontSize().props.value,'20');
  }
  await act(async()=>instance.unmount());exportedFormats=[];exportedFontSizes=[];exportDefaults=[];
});
await act(async()=>{instance=create(React.createElement(CompactExportProbe));});
await act(async()=>exportScopeMenu().props.onValueChange('selected'));
for(const [format,kind] of [['word','document'],['pdf','document'],['word-pdf','document'],['txt','plain'],['excel','excel'],['json','data'],['yaml','data'],['zip','archive']]){
  await act(async()=>exportType().props.onValueChange(format));
  assert.equal(exportType().props.value,format);
  const hasDoc=instance.root.findAllByProps({className:'compact-field-group export-document-format-fields'}).length>0;
  assert.equal(hasDoc,kind==='document');
  assert.equal(exportSection('export-expression').length>0,kind==='document'||kind==='plain');
  assert.equal(exportSection('export-excel-columns').length>0,kind==='excel');
  assert.equal(exportSection('export-data-fields').length>0,kind==='data');
  if(kind==='document'){
    const settings=instance.root.findByProps({className:'export-settings'});
    const sections=settings.findAllByType('section').map(section=>section.props['data-focus-group']);
    assert(sections.indexOf('export-scope')<sections.indexOf('export-format'));
    assert(sections.indexOf('export-general')<sections.indexOf('export-expression'));
    assert.equal(instance.root.findByProps({'data-compact-field-columns':2}).findAllByProps({className:'compact-field-row '}).length,6);
  }
  assert(!exportSubmit().props.disabled);
  await act(async()=>exportSubmit().props.onClick());
}
assert.deepEqual(exportedFormats,[['word','selected'],['pdf','selected'],['word-pdf','selected'],['txt','selected'],['excel','selected'],['json','selected'],['yaml','selected'],['zip','selected']]);
await act(async()=>exportType().props.onValueChange('excel'));
const row=(key)=>instance.root.findByProps({'data-column-category-key':key});
const rowCheck=(key)=>row(key).findByType('input');
assert(!rowCheck('kind').props.checked,'all table setting columns available including fields not visible in active grid');
await act(async()=>rowCheck('kind').props.onChange());
assert(rowCheck('kind').props.checked);
assert(exportColumns.includes('kind'));assert(!exportState.excelColumns.hidden.includes('kind'));
const {default:FieldTextControlsExport}=await import('../src/features/tree-editor/components/FieldTextControls.tsx');
await act(async()=>row('kind').findByType(FieldTextControlsExport).props.change({bold:true,align:'center'}));
assert.equal(exportState.excelColumns.formats.kind.bold,true);
const pin=row('kind').findByProps({className:'icon-button column-settings-pin'});
await act(async()=>pin.props.onClick());
assert(exportState.excelColumns.pinned.includes('kind'));
const excelSectionMenu=()=>instance.root.findAllByType(FieldMenu).find(menu=>menu.props['aria-label']==='Excel columns');
await act(async()=>excelSectionMenu().props.onValueChange('order'));
assert(instance.root.findByProps({'data-column-settings-key':'kind'}));
await act(async()=>excelSectionMenu().props.onValueChange('size'));
const fit=instance.root.findAllByType('button').find(button=>button.props.onClick&&button.findAllByType('span').some(el=>el.children.includes(translateText(exportMessages.fitTableColumnContents,'en'))));
assert(fit);await act(async()=>fit.props.onClick());assert(exportState.excelColumns.fitContent);
assert.deepEqual(tableFixture,{ordered:['name','kind'],hidden:[]},'export options never mutate live table settings');
await act(async()=>exportType().props.onValueChange('json'));
assert.equal(instance.root.findAllByType(FieldTextControlsExport).length,0);
assert(!instance.root.findAllByProps({className:'icon-button column-settings-pin'}).length);
assert(rowCheck('p:cost').props.checked,'all custom properties implies individual selection');
await act(async()=>rowCheck('p:cost').props.onChange());
assert(!rowCheck('p:cost').props.checked);assert(!exportState.fields.includes('props'));
await act(async()=>exportScopeMenu().props.onValueChange('settings-only'));
assert.equal(exportType().props.value,'json');
assert(exportType().props.disabled);assert(!exportSection('export-data-fields').length);
await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(CompactExportProbe,{view:'table'}));});
const tableExportTypes=React.Children.toArray(exportType().props.children).map(child=>child.props.value);
assert.deepEqual(tableExportTypes,['word','pdf','word-pdf','txt','excel','json','yaml','zip'],'ordinary export type menu never repeats Excel even in table view');
await act(async()=>exportScopeMenu().props.onValueChange('view'));
await act(async()=>exportType().props.onValueChange('excel'));
assert.equal(exportScopeMenu().props.value,'view');assert(!exportScopeMenu().props.disabled);
assert(exportSection('export-excel-columns').length);
await act(async()=>exportSubmit().props.onClick());
assert.deepEqual(exportedFormats.at(-1),['excel','view']);
await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(CompactExportProbe,{modal:'exportLibraryAll'}));});
for(const format of ['json','zip']){
  await act(async()=>exportType().props.onValueChange(format));
  assert(!exportSubmit().props.disabled);await act(async()=>exportSubmit().props.onClick());
}
assert.deepEqual(exportedFormats.slice(-2),[['json','library'],['zip','library']]);
await act(async()=>instance.unmount());

// Exercise the actual ZIP button, scope projection, workflow and download,
// not just the dialog's format callback.
const {useExportWorkflow}=await import('../src/features/export/useExportWorkflow.ts');
const {decodeLibraryArchive:decodeTreeZip}=await import('../src/domain/library/library-archive.ts');
const zipSelectedId="11111111-2222-3333-4444-555555555555",zipExcludedId="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const zipTree={...tree,nodes:[{...root,image:"/api/media?id="+zipExcludedId},{...leaf,image:"/api/media?id="+zipSelectedId}]};
function ZipExportWorkflowProbe(){
 const workflow=useExportWorkflow({tree:zipTree,language:"en",keys:["name","image"],matchingExportFilters:()=>true,compareExportNodes:undefined,exportVisibleNodes:()=>zipTree.nodes,favoriteIds:new Set(),run:async work=>work(),setNotice(){},modal:"export",multiIds:new Set([leaf.id]),dirty:false,rootName:"Library"});
 return React.createElement(WorkspaceContext.Provider,{value:{modal:"export",tree:zipTree,keys:["name","image"],label:key=>key,$tr:value=>translateText(value,"en"),preferences:{ready:true,set(){}},busy:false,...workflow}},React.createElement(ExportDialog));
}
const priorFetch=globalThis.fetch,priorCreateElement=document.createElement,priorBody=document.body,priorCreateURL=URL.createObjectURL,priorTimeout=globalThis.setTimeout;
let zipDownload,zipName;const requests=[];
try{
 await act(async()=>{instance=create(React.createElement(ZipExportWorkflowProbe));});
 let scope=instance.root.findAllByType(FieldMenu).find(menu=>menu.props.value==="all");
 await act(async()=>scope.props.onValueChange("selected"));
 globalThis.fetch=async(path)=>{requests.push(String(path));return new Response(new Uint8Array([255,216,255,42]),{headers:{"Content-Type":"image/jpeg","Content-Disposition":'attachment; filename="photo.jpg"'}});};
 document.createElement=()=>({click(){},remove(){},set download(value){zipName=value}});document.body={appendChild(){}};
 URL.createObjectURL=blob=>{zipDownload=blob;return "blob:test"};
 globalThis.setTimeout=(fn,ms,...args)=>ms===20000?0:priorTimeout(fn,ms,...args);
 await act(async()=>exportType().props.onValueChange("zip"));
 await act(async()=>exportSubmit().props.onClick());
 assert.equal(zipName,zipTree.name+".zip");assert.equal(zipDownload.type,"application/zip");
 const decoded=decodeTreeZip(new Uint8Array(await zipDownload.arrayBuffer()));
 assert.deepEqual(decoded.archive.trees[0].nodes.map(n=>n.id),[leaf.id]);
 assert.deepEqual(decoded.archive.media.map(m=>m.id),[zipSelectedId]);assert.equal(requests.length,1);assert(requests[0].includes(zipSelectedId));
}finally{globalThis.fetch=priorFetch;document.createElement=priorCreateElement;document.body=priorBody;URL.createObjectURL=priorCreateURL;globalThis.setTimeout=priorTimeout;await act(async()=>instance.unmount());}

const destinationMarkup=render({component:WorkspaceScreen,modal:'importPreview',extra:{importFlow:{importTarget:'current',importParent:'root',importPosition:0,importNodes:[root,leaf],importNeedsPreview:false}}});assert(destinationMarkup.includes('الإدراج تحت العقدة'));assert(destinationMarkup.includes('موضع الإدراج'));assert(destinationMarkup.includes('إدراج ضمن الشجرة'));assert(!destinationMarkup.includes('<label>اسم الشجرة'));assert(destinationMarkup.includes('معلومات الاستيراد'));
for(const view of ['grid','slides']){const toolbarMarkup=render({component:WorkspaceScreen,view});assert(!toolbarMarkup.includes('data-card-expression-toggle'));assert(!toolbarMarkup.includes('data-direct-entry-toggle'));}
const infoMarkup=render({component:WorkspaceScreen,modal:'export'});assert(infoMarkup.includes('transfer-info-button'));assert(infoMarkup.includes('<dialog'));assert(infoMarkup.includes('معلومات التصدير'));assert(!infoMarkup.includes('مراجع المرفقات فقط'),'transfer details are mounted only when opening the single merged info popup');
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
const {default:HeaderPinTable}=await import('../src/features/tree-editor/components/table/TableView.tsx');
const {TransientSettings:PinTestSettings}=await import('../src/features/preferences/settings-store.tsx');
let pinWorkspace;
function DesktopPinProbe(){
  pinWorkspace=React.useContext(WorkspaceContext);
  return React.createElement(HeaderPinTable,{desktop:true});
}
function PhonePinProbe(){return React.createElement(HeaderPinTable,{desktop:false});}
const pinTree={...tree,id:'header-pin-tree'};
const pinProps={view:'table',extra:{tree:pinTree,keys:['name','kind','description'],owned:false}};
const pinHarness=(component)=>React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(PinTestSettings,{owner:"header-pin-test"},React.createElement(Harness,{...pinProps,component})));
await act(async()=>{instance=create(pinHarness(DesktopPinProbe));});
const headerPins=()=>instance.root.findAllByType('button').filter(b=>b.props['data-column-pin']);
const headerPinFor=key=>headerPins().find(b=>b.props['data-column-pin']===key);
const headerFor=key=>instance.root.findAllByType('th').find(th=>th.props['data-column-key']===key);
const pressHeaderPin=async key=>act(async()=>headerPinFor(key).props.onClick({stopPropagation(){}}));
assert.deepEqual(headerPins().map(b=>b.props['data-column-pin']),pinWorkspace.tableColumns.ordered);
assert.equal(headerPinFor('name').props['aria-pressed'],true);
assert.equal(headerPinFor('description').props['aria-pressed'],false);
const headerJoin=key=>headerFor(key).findAllByType('button').filter(b=>b.props.className?.includes('column-filter-join'));
assert.equal(headerJoin('name').length,0,'first header has no AND/OR');
assert.equal(headerJoin('description').length,1,'subsequent header has AND/OR');
const desktopFilter=headerFor('description').findByProps({className:'column-filter'});
const titleRow=headerFor('description').findByProps({className:'column-header'});
const desktopAlignment=headerFor('description').findByProps({className:'column-header-layout column-header-aligned'});
const alignedFilterRow=desktopAlignment.findByProps({className:'column-filter-row'});
const {default:ColumnFilterOptionsProbe}=await import('../src/features/tree-editor/components/table/ColumnFilterOptions.tsx');
assert.equal(alignedFilterRow.children[1].type,ColumnFilterOptionsProbe);
assert.equal(desktopFilter.findAllByType(ColumnFilterOptionsProbe).length,0,'options button shares the pin track, not the input flex row');
assert.equal(titleRow.findAllByProps({'data-column-pin':'description'}).length,1);
assert.ok(!titleRow.findAllByType('button').some(b=>b.props.className?.includes('column-filter-join')));
const {default:ColumnFilterJoinProbe}=await import('../src/features/tree-editor/components/table/ColumnFilterJoin.tsx');
const {FilterValueInput:FilterValueInputProbe}=await import('../src/features/tree-editor/components/toolbar/FilterControl.tsx');
assert.equal(desktopFilter.children[0].type,ColumnFilterJoinProbe);
assert.equal(desktopFilter.children[1].type,FilterValueInputProbe);
await act(async()=>headerJoin('description')[0].props.onClick());
assert.equal(pinWorkspace.filterRule('description').join,'or');
await pressHeaderPin('description');
assert.ok(pinWorkspace.tableColumns.pinned.includes('description'));
assert.equal(headerPinFor('description').props['aria-pressed'],true);
assert.equal(headerFor('description').props.className,'table-pinned');
assert.equal(pinWorkspace.sort,null,'pin never changes sort');
await pressHeaderPin('name');
assert.ok(!pinWorkspace.tableColumns.pinned.includes('name'));
assert.equal(headerJoin('description').length,0,'new first header hides join after pinning');
assert.equal(headerJoin('name').length,1,'previous first header restores join after reordering');
await act(async()=>pinWorkspace.tableColumns.setSimpleHeader(true));
assert.equal(headerPins().length,3,'simple headers retain the independent pin');
assert.ok(headerFor('description').findByProps({className:'column-header column-header-simple'}));
await act(async()=>pinWorkspace.tableColumns.setSimpleHeader(false));
await act(async()=>pinWorkspace.tableColumns.setWidths({description:64}));
assert.equal(headerFor('description').props['data-compact-column'],true);
assert.ok(headerPinFor('description'),'narrow columns retain pin');
await act(async()=>instance.update(pinHarness(PhonePinProbe)));
assert.equal(headerPins().length,0,'phone layout has no added header control');
const phoneTitle=headerFor('name').findByProps({className:'column-header'});
assert.equal(phoneTitle.findAllByType('button').filter(b=>b.props.className?.includes('column-filter-join')).length,1,'mobile keeps the join on the name row');
assert.equal(headerFor('name').findByProps({className:'column-filter'}).findAllByType('button').filter(b=>b.props.className?.includes('column-filter-join')).length,0);
await act(async()=>instance.update(pinHarness(DesktopPinProbe)));
assert.equal(headerPinFor('description').props['aria-pressed'],true,'pin persisted and survives layout switches');
await pressHeaderPin('description');
assert.equal(headerPinFor('description').props['aria-pressed'],false);
await act(async()=>instance.unmount());
console.log('PASS desktop table header pins: every visible column, immediate sticky layout, read-only view, simple/narrow headers and mobile absence');
for(const language of ['ar','en','de']){
  for(const view of ['tree','table','grid','slides']){
    let fixture;await act(async()=>{fixture=create(React.createElement(Preferences,{initialLanguage:language},React.createElement(Harness,{component:DesktopApplicationMenu,view,extra:{owned:true}})));});
    const section=id=>fixture.root.findAllByType(MenuSection).find(node=>node.props.id===id);
    function options(children){return React.Children.toArray(children).flatMap(child=>React.isValidElement(child)?child.type===MenuItem?[child.props]:options(child.props.children):[]);}
    const edit=options(section('edit').props.children), visible=options(section('view').props.children);
    const labels=['directEntry','cardFormatExpression','selectAll','clearSelection'].map(key=>typesCatalog[key][language]);
    assert(!edit.some(item=>labels.slice(1).includes(item.label)));
    assert(visible.some(item=>item.label===labels[2]));assert(visible.some(item=>item.label===labels[3]));
    const card=view==='grid'||view==='slides';
    if(!card)assert.equal(edit.find(item=>item.label===labels[0]).icon,PencilLine);
    assert(!visible.some(item=>item.label===labels[0]));
    assert(!visible.some(item=>item.label===labels[1]),'saved expression manager is now in settings, not the View menu');
    if(card)assert(!edit.some(item=>item.label===labels[0]));
    await act(async()=>fixture.unmount());
  }
}
// Every direct view export is reachable from the general desktop File menu
// and the mobile Tree Operations dialog, without changing the displayed view.
// A blocked print popup still records the synchronous attempt; the rendering
// of successful print jobs and the binary XLSX are covered by the export suites.
for(const language of ['ar','en','de']) for(const view of ['tree','table','grid','slides']) for(const mobile of [false,true]){
  let fixture,workspaceContext,attempts=0,formats=[],errors=[],nodeOps=[],changedViews=[];
  const previousOpen=window.open;window.open=()=>{attempts++;return null;};
  function GlobalExportProbe(){
    const base=useWorkspaceController();
    const [modal,setModal]=React.useState(mobile?'treeOps':null);
    workspaceContext={...base,tree,current:root,selected:root.id,owned:true,canEdit:true,loading:false,busy:false,view,modal,setModal,
      setOps:target=>nodeOps.push(target),setView:value=>changedViews.push(value),setError:value=>errors.push(value),
      tableColumns:{...base.tableColumns,ordered:['name']},levelNodes:[root,leaf],outlineRows:visibleOutline(tree.nodes,null,new Set(['root'])),visibleRows:flatten(tree.nodes),
      exportFile:format=>Promise.resolve(formats.push(format))};
    const application={workspace:workspaceContext,recentTrees:[],onOpenPicker(){},onOpenTree(){},onSystemTree(){},onTraining(){},inLibrary:action=>action()};
    return React.createElement(WorkspaceContext.Provider,{value:workspaceContext},React.createElement(mobile?WorkspaceScreen:DesktopApplicationMenu,mobile?{}:{application}));
  }
  try{
    await act(async()=>{fixture=create(React.createElement(Preferences,{initialLanguage:language},withPrompts(React.createElement(GlobalExportProbe))));});
    const label=typesCatalog.exportCurrentViewAction[language];
    let run;
    if(mobile){
      const dialog=fixture.root.findAllByType('dialog').find(node=>node.findAllByType('button').some(b=>b.children.includes(label)));
      assert.ok(dialog,'Current view export in mobile Tree Operations '+language+'/'+view);
      const button=dialog.findAllByType('button').find(b=>b.children.includes(label));
      assert.ok(button&&!button.props.disabled);run=button.props.onClick;
      const nodeAction=dialog.findAllByType('button').find(b=>b.children.includes(typesCatalog.nodeOperations[language]));
      assert.ok(nodeAction&&!nodeAction.props.disabled,'node operations from global taskbar');
      await act(()=>nodeAction.props.onClick());assert.deepEqual(nodeOps,[root.id],'same node operations target as desktop');
      assert.ok(dialog.findAllByType('button').some(b=>b.children.includes(typesCatalog.shareTree[language])),'tree sharing from global taskbar');
      assert.ok(dialog.findAllByType('button').some(b=>b.children.includes(typesCatalog.export[language])),'generic export retained');
    }else{
      const file=fixture.root.findAllByType(MenuSection).find(component=>component.props.id==='file');
      function options(children){return React.Children.toArray(children).flatMap(child=>React.isValidElement(child)?child.type===MenuItem?[child.props]:options(child.props.children):[]);}
      assert.ok(options(file.props.children).some(option=>option.label===typesCatalog.export[language]));
      const item=options(file.props.children).find(option=>option.label===label);
      assert.ok(item&&!item.disabled);run=item.run;
      const v=fixture.root.findAllByType(MenuSection).find(component=>component.props.id==='view');
      const viewLabels=options(v.props.children).map(option=>option.label);
      assert(!viewLabels.includes(typesCatalog.exportCurrentTableAction[language]),'no table export in View');
      assert(!viewLabels.includes(typesCatalog.export[language]),'no generic export in View');
      assert(!viewLabels.includes(label),'current view export belongs only to File');
    }
    await act(async()=>run());
    if(view==='table')assert.deepEqual(formats,['excel-table']);
    else if(view==='grid')assert.ok(fixture.root.findAllByProps({'aria-label':typesCatalog.directViewExportFaces[language]}).length>0,'grid reuses its options dialog');
    else {assert.equal(attempts,1);assert.equal(errors.at(-1),exportMessages.allowPrintWindow);assert.equal(fixture.root.findAllByProps({'aria-label':typesCatalog.directViewExportFaces[language]}).length,0,'direct print has no extra export dialog');}
    if(mobile)assert.equal(workspaceContext.modal,null,'caller modal dismissed');
    assert.deepEqual(changedViews,[],'no change to active view');
    assert.equal(workspaceContext.view,view);
  }finally{if(fixture)await act(()=>fixture.unmount());window.open=previousOpen;}
}
console.log('PASS desktop File and mobile Tree Operations route all four views through their original export action in Arabic, German and English');
for(const language of ['ar','en','de']){
  let fixture,refreshed=0,managed=[];
  function FolderToolsProbe(){
    const base=useWorkspaceController();
    const value={...base,user:extra.user,folders,tree:null,busy:false,loading:false,libraryRefreshing:false,
      refreshLibraries:()=>Promise.resolve(++refreshed),manageFolder:id=>managed.push(id)};
    return React.createElement(WorkspaceContext.Provider,{value},React.createElement(DesktopApplicationMenu));
  }
  await act(async()=>{fixture=create(React.createElement(Preferences,{initialLanguage:language},withPrompts(React.createElement(FolderToolsProbe))));});
  const file=fixture.root.findAllByType(MenuSection).find(component=>component.props.id==='file');
  function options(children){return React.Children.toArray(children).flatMap(child=>React.isValidElement(child)?child.type===MenuItem?[child.props]:options(child.props.children):[]);}
  const refresh=options(file.props.children).find(option=>option.label===typesCatalog.refreshLibraries[language]);
  assert.ok(refresh&&!refresh.disabled);await act(()=>refresh.run());assert.equal(refreshed,1);
  const child=options(file.props.children).find(option=>option.label==='First folder / Nested folder');
  assert.ok(child&&!child.disabled);await act(()=>child.run());assert.deepEqual(managed,['child']);
  await act(()=>fixture.unmount());
}
console.log('PASS desktop File opens the existing library refresh and folder-specific operations for an explicitly selected folder');

// The actual nested desktop Import item must dismiss the menu before invoking
// the shared import entry point. This exercises the real menu callback for
// all locales in the home/new-tree case; native browser timing still needs
// a release smoke test.
for(const language of ['ar','en','de']){
  let fixture,workspaceContext,calls=[];
  function DesktopImportProbe(){
    const base=useWorkspaceController();
    const [modal,setModal]=React.useState(null);
    const value={...base,tree:null,owned:false,canEdit:false,loading:false,busy:false,modal,
      startImport:into=>{calls.push(['import',into]);setModal('import');}};
    workspaceContext=value;
    const application={workspace:value,recentTrees:[],onOpenPicker(){},onOpenTree(){},onSystemTree(){},onTraining(){},
      inLibrary(action){calls.push(['library']);action();}};
    return React.createElement(WorkspaceContext.Provider,{value},React.createElement(DesktopApplicationMenu,{application}));
  }
  await act(async()=>{fixture=create(React.createElement(Preferences,{initialLanguage:language},withPrompts(React.createElement(DesktopImportProbe))))});
  const file=fixture.root.findAllByType(MenuSection).find(component=>component.props.id==='file');
  function options(children){return React.Children.toArray(children).flatMap(child=>React.isValidElement(child)?child.type===MenuItem?[child.props]:options(child.props.children):[]);}
  const importItem=options(file.props.children).find(option=>option.label===typesCatalog.importAsANewTree[language]);
  assert.ok(importItem);
  await act(async()=>{importItem.run();assert.deepEqual(calls,[],'no dialog opening inside submenu selection');});
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,25));});
  assert.deepEqual(calls,[['library'],['import',false]]);
  assert.equal(workspaceContext.modal,'import');
  await act(async()=>fixture.unmount());
}
console.log('PASS desktop import submenu closes before opening the normal import workflow in every locale');
// Regression: Radix's grace-area fallback briefly focuses the parent popup.
// This must not dismiss its submenu during mouse transit, in either direction.
const owningPopup={},siblingMenuItem={},otherPopup={};
assert.equal(isTransientSubmenuFocus(owningPopup,owningPopup,1300,1000),true);
assert.equal(isTransientSubmenuFocus(owningPopup,owningPopup,1300,1300),false,'expired mouse transit');
assert.equal(isTransientSubmenuFocus(owningPopup,owningPopup,0,1000),false,'keyboard or touch');
assert.equal(isTransientSubmenuFocus(owningPopup,siblingMenuItem,1300,1000),false,'sibling still closes submenu');
assert.equal(isTransientSubmenuFocus(owningPopup,otherPopup,1300,1000),false,'outside focus still closes submenu');
assert.equal(isTransientSubmenuFocus(null,null,1300,1000),false,'unmounted trigger is not a match');
console.log('PASS submenu grace suppresses only transient owning-popup focus');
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
const {TableSettingsNavigation}=await import('../src/features/tree-editor/components/toolbar/ViewFormatControl.tsx');
let clearCalls = 0, tableNavigationClosed=0;
let tableProfileStore;
const {defaultInterfaceProfiles:tableDefaultProfiles,changeInterfaceFeature:changeTableProfile,interfaceProfileKey:tableProfileKey}=await import('../src/shared/preferences/interface-profiles.ts');
function TableProfileProbe(){tableProfileStore=useTemplateTestSettings();return null;}

const directTableNavigationExports=[];
const tableSettingsDialog=()=>React.createElement(TableSettingsNavigation,{onClose(){tableNavigationClosed++;}});
function TableSettingsProbe(){
  const [active,setActive]=React.useState(true);
  return React.createElement(Harness,{view:'table',component:tableSettingsDialog,
    extra:{owned:true,searchActive:active,sortActive:false,clearFilters:()=>{clearCalls++;setActive(false);},exportFile:(...args)=>{directTableNavigationExports.push(args);}}});
}
await act(async()=>{rowFixture=create(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(TemplateTestSettings,{owner:"test"},React.createElement(TableProfileProbe),React.createElement(TableSettingsProbe))));});
const optionsPanel=()=>rowFixture.root.findByProps({className:'table-settings-panel'});
const menu=()=>rowFixture.root.findByProps({className:'table-settings-menu'});
const menuChoices=['تنسيق الأعمدة','ظهور الأعمدة','ترتيب الأعمدة','الفرز والفلترة'];
assert.deepEqual(menu().findAllByType('button').map(node=>node.findByType('span').children[0]),menuChoices);
await act(()=>tableProfileStore.set(tableProfileKey,changeTableProfile(tableDefaultProfiles,"advanced","transfer",false)));
assert.deepEqual(menu().findAllByType('button').map(node=>node.findByType('span').children[0]),menuChoices,"local table formatting does not depend on transfer visibility");
await act(()=>tableProfileStore.set(tableProfileKey,tableDefaultProfiles));

const choose=async name=>act(async()=>menu().findAllByType('button').find(node=>node.findByType('span').children.includes(name)).props.onClick());
const back=async()=>act(async()=>rowFixture.root.findByType('dialog').findByProps({className:'icon-button dialog-close'}).props.onClick());
await choose(menuChoices[1]);
assert.ok(optionsPanel().findAllByType('button').some(node=>node.props['aria-label']?.includes('تثبيت العمود')));
assert.ok(optionsPanel().findAllByType('input').some(node=>node.props.type==='checkbox'));
const tableCommandRows = () => optionsPanel().findAllByType('button')
  .filter(node => node.props.className?.includes('preference-menu-option'));
assert.equal(tableCommandRows().length,0);
const columnsLabels=optionsPanel().findAllByType('label');
assert.ok(columnsLabels.length);
for (const label of columnsLabels) {
  assert.equal(label.findByType('input').props.type,'checkbox');
  assert.ok(label.findByType('bdi').children[0]);
}
await back();await choose(menuChoices[3]);
assert.equal(rowFixture.root.findByType('dialog').props['data-dialog-desktop-width'],'spacious','sorting/filtering gets desktop-only width');
assert.equal(tableCommandRows().length,1);
assert.ok(optionsPanel().findAllByType('section').some(node=>node.props['data-column-filter-group']));
const nameFilter=optionsPanel().findByProps({'data-column-filter-key':'name'});
assert.ok(nameFilter.findAllByType('button').some(node=>node.props['aria-label']?.includes('فرز حسب')));
assert.ok(nameFilter.findAllByType('input').some(node=>node.props.type==='text'));
const firstInputLine=nameFilter.findByProps({className:'column-filter table-filter-settings-value'});
assert.ok(!firstInputLine.findAllByType('button').some(b=>b.props.className?.includes('column-filter-join')),'first configured column has no join');
const inputLine=optionsPanel().findByProps({'data-column-filter-key':'description'}).findByProps({className:'column-filter table-filter-settings-value'});
assert.ok(inputLine.findAllByType('button').at(-1).props.className.includes('column-filter-join'),'join follows input and comparison for subsequent column');
assert.ok(!optionsPanel().findAllByType('button').some(node=>node.props['aria-label']?.includes('تثبيت العمود')));
const resetButton=()=>tableCommandRows().find(node=>node.findByType('span').children.includes('مسح الفلاتر والفرز'));
assert.equal(resetButton().props.disabled,false);
await act(async()=>resetButton().props.onClick());
assert.equal(clearCalls,1);
assert.equal(resetButton().props.disabled,true,'clearing filters updates the still-mounted settings list');
await back();await choose(menuChoices[0]);
const sizeGroup=optionsPanel().findByProps({className:'operation-menu embedded table-format-operations'});
assert.equal(sizeGroup.findAllByProps({className:'operation-group'}).length,2);
const sizeFields=sizeGroup.findAllByType('label');
assert.equal(sizeFields.length,2);
const hierarchyField=sizeFields.find(field=>field.findByType('input').props['data-filtered-hierarchy-setting']==='');
assert.equal(hierarchyField.findByProps({className:'filtered-parent-setting-label'}).findAllByType('span').at(-1).children[0],'إخفاء الآباء غير المطابقين للفلتر');
const headerField=sizeFields.find(field=>field!==hierarchyField);
assert.equal(headerField.findByProps({className:'compact-setting-icon'}).children.at(-1),'رأس أعمدة بسيط');
assert.ok(sizeGroup.findAllByType('button').some(button=>button.findByType('span').children.includes('ضبط عرض الأعمدة حسب المحتوى')));
assert.equal(optionsPanel().findAllByProps({className:'column-order-row'}).length,0);
await back();await choose(menuChoices[2]);
assert.ok(optionsPanel().findAllByType('section').length);
assert.equal(optionsPanel().findAllByType('input').length,0,'ordering does not duplicate visibility controls');
await back();
assert.deepEqual(directTableNavigationExports,[],'local table settings never invoke export');
await back();
assert.equal(tableNavigationClosed,1,'closing the menu dismisses its dialog normally');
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
// Reproduce adding a first property through the actual controller form.
const freshPropertyTree={...tree,id:'new-empty-properties-repro',visibility:'private',nodes:[],propertyDefinitions:[]};
await act(async()=>{homeController.setUser({id:'u',email:'test@example.test',role:'user',must_change:0});homeController.setTree(freshPropertyTree);});
await act(async()=>homeController.openPropertyTree());
const initialCustom=homeController.tree.nodes.find(n=>n.metaSource==='property-group:custom');
const initialGeneral=homeController.tree.nodes.find(n=>n.metaSource==='property-group:general');
await act(async()=>homeController.addNode(null));
assert.equal(homeController.draft.parentId,initialCustom.id);
const {propertyMeta:creationMeta}=await import('../src/domain/properties/property-tree.ts');
const choiceProps=(type,options)=>[{id:creationMeta.type,name:'Type',value:type,children:[]},{id:creationMeta.options,name:'Options',value:options,children:[]}];
await act(async()=>homeController.setDraft(d=>({...d,name:'First property',props:choiceProps('select','A\n A ')})));
await act(async()=>homeController.submitNode({preventDefault(){}}));
assert.equal(homeController.modal,'node','controller rejects duplicate values before forming the row');
assert(!homeController.tree.nodes.some(n=>n.name==='First property'));
await act(async()=>homeController.setDraft(d=>({...d,props:choiceProps('select','A\nB')})));
await act(async()=>homeController.submitNode({preventDefault(){}}));
assert(homeController.tree.nodes.some(n=>n.name==='First property'),'root add should save');
await act(async()=>{homeController.setView('grid');homeController.setScope(initialGeneral.id);});
await act(async()=>homeController.addNode(homeController.scope));
assert.equal(homeController.modal,'node','add from a protected scope should target custom properties');
assert.equal(homeController.draft.parentId,initialCustom.id);
assert.equal(homeController.scope,initialCustom.id);
await act(async()=>homeController.setDraft(d=>({...d,name:'Second property'})));
await act(async()=>homeController.submitNode({preventDefault(){}}));
assert(homeController.tree.nodes.some(n=>n.name==='Second property'));
const firstDefinition=homeController.tree.nodes.find(n=>n.name==='First property');
await act(async()=>homeController.setView('tree'));
await act(async()=>homeController.addNode(firstDefinition.id));
assert.equal(homeController.draft.parentId,firstDefinition.id,'editable property remains a valid parent');
await act(async()=>homeController.setDraft(d=>({...d,name:'Nested property'})));
await act(async()=>homeController.submitNode({preventDefault(){}}));
assert(homeController.tree.nodes.some(n=>n.name==='Nested property'&&n.parentId===firstDefinition.id));
const {followingEntry:propertyFollowingEntry,materializeEntry:propertyMaterialize}=await import('../src/features/tree-editor/direct-entry.ts');
const fixedEntry=propertyFollowingEntry(homeController.tree,initialGeneral,'keyboard-first-property','#123456');
assert.equal(fixedEntry.parentId,initialCustom.id);
const keyboardNodes=propertyMaterialize(homeController.tree.nodes,{...fixedEntry,node:{...fixedEntry.node,name:'Keyboard property'}});
await act(async()=>assert.equal(homeController.commit(keyboardNodes.map(n=>n.id==='keyboard-first-property'?{...n,props:choiceProps('selectText','A\nA')}:n)),false));
assert(!homeController.tree.nodes.some(n=>n.id==='keyboard-first-property'),'direct-entry commit rejects a duplicate before materializing');
await act(async()=>homeController.commit(keyboardNodes));
assert(homeController.tree.nodes.some(n=>n.name==='Keyboard property'&&n.parentId===initialCustom.id));
await act(async()=>homeController.addNode(initialCustom.id));
await act(async()=>homeController.setDraft(d=>({...d,name:'Website',props:[...choiceProps('link',''),{id:creationMeta.required,name:'Required',value:'no',children:[]},{id:creationMeta.defaultMode,name:'Default mode',value:'',children:[]},{id:creationMeta.defaultValue,name:'Default value',value:'',children:[]}]})));
await act(async()=>homeController.submitNode({preventDefault(){}}));
assert(homeController.tree.nodes.some(n=>n.name==='Website'),'optional link definition should be accepted without URL');
const priorPropertyFetch=globalThis.fetch;
let propertySaveBody;
globalThis.fetch=async(path,options)=>{
  if(path==='/api/trees'&&options?.method==='PUT'){
    propertySaveBody=JSON.parse(options.body);return {ok:true,json:async()=>({version:2})};
  }
  if(path==='/api/workspace')return {ok:true,json:async()=>({user:{id:'u',email:'test@example.test',role:'user',must_change:0},trees:[],folders:[],types:baseTypes})};
  return priorPropertyFetch(path,options);
};
try {
  await act(async()=>{assert.equal(await homeController.save(),true)});
  assert.equal(propertySaveBody.id,freshPropertyTree.id);
  assert.deepEqual(propertySaveBody.propertyDefinitions.map(d=>d.name),['First property','Second property','Keyboard property','Website']);
  assert.equal(propertySaveBody.propertyDefinitions[0].children[0].name,'Nested property');
  assert.equal(homeController.dirty,false);
  await act(async()=>homeController.returnToPropertySource());
  assert.equal(homeController.tree.propertyDefinitions.length,4);
  assert.equal(homeController.tree.propertyDefinitions.find(d=>d.name==='Website').type,'link');
  assert.equal(homeController.tree.version,2);
  await act(async()=>homeController.addNode(null));
  await act(async()=>homeController.setDraft(d=>({...d,name:'No link value'})));
  await act(async()=>homeController.submitNode({preventDefault(){}}));
  assert(homeController.tree.nodes.some(n=>n.name==='No link value'),'optional link does not prevent saving a node');
  await act(async()=>homeController.setDirty(false));
  await act(async()=>homeController.setTree(null));
} finally {globalThis.fetch=priorPropertyFetch;}
// Main Library's actual property workspace writes its own typed schema to
// /api/meta, then normal row editing uses the returned current snapshot.
{
 const metaSource={...tree,id:'meta_u',owner:'u',nodes:[{...leaf,id:'tree:personal',parentId:null,props:[],metaSource:'tree:personal'}],propertyDefinitions:[],metaSnapshot:'first'};
 const prior=globalThis.fetch;let write;
 globalThis.fetch=async(path,options)=>{
   if(path==='/api/meta'&&options?.method==='PUT'){
     write=JSON.parse(options.body);return {ok:true,json:async()=>({...metaSource,...write,version:2,metaSnapshot:'second'})};
   }
   if(path==='/api/workspace')return {ok:true,json:async()=>({user:{id:'u',email:'test@example.test',role:'user',must_change:0},trees:[],folders:[],types:baseTypes})};
   return prior(path,options);
 };
 try {
  await act(()=>homeController.setTree(metaSource));
  await act(()=>homeController.openPropertyTree());
  await act(()=>homeController.addNode(null));
  assert.equal(homeController.draft.parentId,homeController.tree.nodes.find(n=>n.metaSource==='property-group:custom').id);
  await act(()=>homeController.setDraft(d=>({...d,name:'Library quantity',props:choiceProps('number','')})));
  await act(()=>homeController.submitNode({preventDefault(){}}));
  await act(async()=>assert.equal(await homeController.save(),true));
  assert.equal(write.metaSnapshot,'first');assert.equal(write.propertyDefinitions[0].name,'Library quantity');
  await act(()=>homeController.returnToPropertySource());
  assert.equal(homeController.tree.metaSnapshot,'second');
  assert(homeController.keys.includes('p:'+write.propertyDefinitions[0].id));
  await act(()=>homeController.editNode(homeController.tree.nodes[0]));
  const def=homeController.tree.propertyDefinitions[0];
  await act(()=>homeController.setDraft(d=>({...d,description:'My note',props:[{id:def.id,name:def.name,value:'25',children:[]}]})));
  await act(()=>homeController.submitNode({preventDefault(){}}));
  assert.equal(homeController.tree.nodes[0].description,'My note');
  assert.equal(homeController.tree.nodes[0].props[0].value,'25');
  await act(async()=>assert.equal(await homeController.save(),true));
  assert.equal(write.metaSnapshot,'second');assert.equal(write.nodes[0].props[0].value,'25');
  await act(()=>homeController.setTree(null));
 } finally {globalThis.fetch=prior;}
}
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

// The management dialog opens the actual projected property workspace, not a second schema editor.
const formerTypeFetch=globalThis.fetch;
const typedOwner={id:'u',email:'test@example.test',role:'user',must_change:0};
let typedSchema={id:'inventory',name:'Inventory',semantics:'tasks',icon:'◇',color:'#123456',owner:'u',schemaVersion:0,propertyDefinitions:[{id:'size',name:'Size',type:'number',options:[],children:[]}]};
const typeWrites=[];let typeDeletionAccepted=false;let deletedType=false;
globalThis.fetch=async(path,options)=>{
  if(path==='/api/workspace'&&options?.method==='POST'){
    const body=JSON.parse(options.body);typeWrites.push(body);
    if(body.action==='deleteType'){assert.equal(body.id,'inventory');deletedType=true;return {ok:true,json:async()=>({ok:true})};}
    assert.equal(body.action,'typeProperties');
    typedSchema={...typedSchema,schemaVersion:typedSchema.schemaVersion+1,propertyDefinitions:body.propertyDefinitions};
    return {ok:true,json:async()=>({version:typedSchema.schemaVersion})};
  }
  if(path==='/api/preferences')return {ok:true,json:async()=>({owner:'u',values:{}})};
  return {ok:true,json:async()=>({user:typedOwner,trees:[],folders:[],types:[...baseTypes,...(deletedType?[]:[typedSchema])],folderRevision:0})};
};
const {default:TypeTreeOps}=await import('../src/features/tree-editor/components/tree-settings/TreeOpsDialog.tsx');
let typeController;
function TypeSchemaProbe(){typeController=useWorkspaceController();return React.createElement(WorkspaceContext.Provider,{value:typeController},React.createElement(TypesDialog),React.createElement(TypeTreeOps),typeController.modal==="typeDetails"?React.createElement(TypeDetailsDialog):null,typeController.propertySource&&typeController.view==='table'?React.createElement(TreeCanvas,{desktop:true}):null);}
try{
  await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:"en"},withPrompts(React.createElement(TypeSchemaProbe),{confirmAction:async()=>typeDeletionAccepted})));});
  // Pinning prevents the ordinary error timeout until explicitly unpinned.
  const realTimeout=globalThis.setTimeout, realClear=globalThis.clearTimeout;
  let errorTimer=null;
  globalThis.setTimeout=(fn,ms,...args)=>ms===5000?(errorTimer={fn,args}):realTimeout(fn,ms,...args);
  globalThis.clearTimeout=timer=>{if(timer===errorTimer)errorTimer=null;else realClear(timer);};
  try {
    await act(async()=>typeController.setError('Test error'));
    assert(errorTimer);
    const {default:ErrorToast}=await import('../src/shared/ui/Toast.tsx');
    let toast;
    await act(async()=>{toast=create(React.createElement(ErrorToast,{text:'Test error',error:true,onDismiss:()=>typeController.setError(''),pinned:typeController.errorPinned,onTogglePin:typeController.toggleErrorPin}));});
    await act(async()=>toast.root.findAllByType('button')[0].props.onClick());
    assert.equal(typeController.errorPinned,true);
    assert.equal(errorTimer,null);
    assert.equal(typeController.error,'Test error');
    await act(async()=>toast.update(React.createElement(ErrorToast,{text:'Test error',error:true,onDismiss:()=>typeController.setError(''),pinned:typeController.errorPinned,onTogglePin:typeController.toggleErrorPin})));
    assert.equal(toast.root.findAllByType('button')[0].props['aria-pressed'],true);
    await act(async()=>toast.root.findAllByType('button')[0].props.onClick());
    assert(errorTimer);
    const timeout=errorTimer;await act(async()=>timeout.fn(...timeout.args));
    assert.equal(typeController.error,'');
    await act(async()=>toast.unmount());
  } finally {globalThis.setTimeout=realTimeout;globalThis.clearTimeout=realClear;}
  await act(async()=>typeController.setModal('types'));
  const clickType=name=>instance.root.findAllByProps({className:'type-property-row'}).find(button=>button.props['aria-label'].startsWith(name+' · ')).props.onClick();
  await act(async()=>clickType(typeController.typeName(baseTypes.find(t=>t.id==='quiz'))));
  assert.equal(typeController.modal,'typeDetails');assert.equal(typeController.propertySource,null);
  assert(instance.root.findByProps({className:'type-details'}));
  assert(instance.root.findAllByType('td').length>0);
  assert.equal(typeWrites.length,0);
  await act(async()=>typeController.closeModal());
  assert.equal(typeController.modal,'types');assert.equal(typeController.propertySource,null);
  await act(async()=>clickType(typeController.typeName(baseTypes.find(t=>t.id==='stem'))));
  assert.equal(typeController.modal,'typeDetails');assert.equal(typeController.propertySource,null);
  const origins=instance.root.findAllByType('details').filter(n=>n.props['data-origin-type-schema']);
  assert.deepEqual(origins.map(n=>n.props['data-origin-type-schema']),['library','permissions','properties','interface','operations','tests']);
  for(const section of origins){
    assert(section.findAllByType('tr').length>1,section.props['data-origin-type-schema']);
    assert(!section.findAllByType('tr').some(row=>['name','description','directChildCount'].includes(row.props['data-type-property-key'])),'only specific type fields');
  }
  const originTypeRow=origins[0].findByProps({'data-type-property-key':'metaType'});
  const valuesTrigger=originTypeRow.findByProps({className:'type-values-trigger'});
  assert.match(valuesTrigger.props['aria-label'],/\(\d+\)$/);
  assert(!originTypeRow.findAllByType('li').length,'closed values do not expand the table');
  assert.match(readFileSync('src/shared/styles/dialogs.css','utf8'),/\.type-values-popover[^}]*max-height/);

  assert(origins[3].findAllByProps({'data-type-property-key':'p:sys-condition-visibility-kind'}).length);
  assert(!instance.root.findAllByProps({'data-type-property-key':'p:sys-extension'}).length,'ordinary account cannot discover code schema');
  assert(origins[1].findByProps({'data-type-property-key':'p:permission-users'}));
  assert(origins[1].findByProps({'data-type-property-key':'p:permission-owner'}));
  assert(origins[1].findByProps({'data-type-property-key':'p:permission-scope'}));
  assert(origins[2].findByProps({'data-type-property-key':'p:pt-type'}));
  const adminStemSchema=render({component:TypeDetailsDialog,extra:{user:{...typedOwner,role:'admin'},types:baseTypes,typeDetailsId:'stem'}});
  assert(adminStemSchema.includes('data-origin-type-schema="code"'));
  assert(adminStemSchema.includes('data-origin-type-schema="users"'));
  assert(adminStemSchema.includes('data-type-property-key="p:sys-extension"'));
  await act(async()=>typeController.closeModal());
  await act(async()=>clickType('Inventory'));
  assert.equal(typeController.propertySource.id,'type_schema_inventory');assert.equal(typeController.canEdit,true);
  assert.deepEqual(typeController.tree.nodes.map(n=>[n.id,n.parentId]),[['size',null]]);
  await act(async()=>typeController.addNode(null));
  assert.equal(typeController.draft.parentId,null,'type templates add directly at root');
  await act(async()=>typeController.setDraft(d=>({...d,name:'Material'})));
  await act(async()=>typeController.submitNode({preventDefault(){}}));
  assert(typeController.tree.nodes.some(n=>n.name==='Material'&&n.parentId===null));

  await act(async()=>{typeController.setView('table');typeController.setExpanded(new Set(typeController.tree.nodes.filter(n=>n.kind==='category').map(n=>n.id)));});
  const schemaHeader=key=>instance.root.findAllByType('th').find(th=>th.props['data-column-key']===key);
  for(const key of ['p:pt-type','p:pt-options']) assert(schemaHeader(key),'schema columns visible in standard table');
  const sizeRow=instance.root.findAllByType('tr').find(tr=>tr.props['data-node-id']==='size');
  assert(sizeRow.findAllByProps({'data-column-key':'p:pt-type'}).some(cell=>cell.findAllByType('bdi').some(bdi=>bdi.children.includes('Number'))));
  await act(async()=>typeController.tableColumns.setOperationsTable(true));
  for(const key of ['p:pt-type','p:pt-options']) assert(!schemaHeader(key),'schema metadata is not an operation');
  const operationsHeaderPins=()=>instance.root.findAllByType('button').filter(b=>b.props['data-column-pin']);
  assert.deepEqual(operationsHeaderPins().map(b=>b.props['data-column-pin']),typeController.propertyOperationsColumns.ordered);
  const opsPin=key=>operationsHeaderPins().find(b=>b.props['data-column-pin']===key);
  const originalRegularPins=typeController.tableColumns.pinnedKeys;
  await act(async()=>opsPin('ops:sort').props.onClick({stopPropagation(){}}));
  assert.equal(opsPin('ops:sort').props['aria-pressed'],true);
  assert.match(schemaHeader('ops:sort').props.className,/table-pinned/);
  assert.deepEqual(typeController.tableColumns.pinnedKeys,originalRegularPins,'operations pin uses its separate settings');
  await act(async()=>opsPin('ops:sort').props.onClick({stopPropagation(){}}));
  assert.equal(opsPin('ops:sort').props['aria-pressed'],false);
  await act(async()=>typeController.tableColumns.setOperationsTable(false));
  for(const key of ['p:pt-type','p:pt-options']) assert(schemaHeader(key),'schema metadata retained in normal table');
  await act(async()=>typeController.tableColumns.setOperationsTable(true));
  await act(async()=>typeController.commit(typeController.tree.nodes.map(node=>node.id==='size'?{...node,name:'Amount'}:node)));
  assert.equal(typeController.dirty,true);
  await act(async()=>typeController.save());
  assert.equal(typeWrites.length,1);assert.equal(typeWrites[0].id,'inventory');assert.equal(typeWrites[0].propertyDefinitions[0].name,'Amount');
  assert.equal(typeController.propertySource.version,1);assert.equal(typeController.propertySource.propertyDefinitions[0].name,'Amount');
  await act(async()=>typeController.returnToPropertySource());
  assert.equal(typeController.modal,'types');
  await act(async()=>clickType('Inventory'));
  assert.equal(typeController.tree.nodes.find(node=>node.id==='size').name,'Amount');
  await act(async()=>typeController.returnToPropertySource());
  const deleteButtons=()=>instance.root.findAllByType('button').filter(b=>b.props['aria-label']?.startsWith(typeController.$tr(typesCatalog.deleteTreeType.ar)+' · '));
  assert.equal(deleteButtons().length,0,'no direct deletion in any management-list row');
  const list=instance.root.findByProps({className:'type-list'});
  assert.equal(list.children.length,baseTypes.length+1);
  assert(list.children.every(row=>row.type==='button'&&row.props.className==='type-property-row'),'each full-width type button is a direct list child');
  assert.match(readFileSync('src/shared/styles/dialogs.css','utf8'),/\.type-list > \.type-property-row \{\s*width: 100%;/);
  // Deletion remains available only through the actual property workspace.
  await act(async()=>clickType('Inventory'));
  await act(async()=>typeController.setModal('treeOps'));
  const deleteFromTree=()=>instance.root.findAllByType('button').find(b=>b.children.includes(typeController.$tr(typesCatalog.deleteTreeType.ar)));
  assert(deleteFromTree());
  await act(async()=>deleteFromTree().props.onClick());assert(!deletedType);
  typeDeletionAccepted=true;
  await act(async()=>deleteFromTree().props.onClick());
  assert(deletedType);assert.equal(typeWrites.at(-1).action,'deleteType');assert.equal(deleteButtons().length,0);
  assert.equal(typeController.propertySource,null);assert.equal(typeController.modal,'types');
} finally { await act(async()=>instance.unmount());globalThis.fetch=formerTypeFetch; }
console.log('PASS type management opens read-only built-in schemas and editable owned custom templates through the standard property workspace');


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
// Follow the real navigation hook from the mobile global operations dialog.
// Closing a child share-link dialog must preserve the Tree Operations caller;
// opening Node Operations is a root transition and must not stack modals.
{
  const oldWindow=globalThis.window;
  globalThis.window={...oldWindow,location:{href:'https://example.test/workspace?old=1'},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}})};
  let currentNavigation,favorites=[];
  function GlobalNodeRoutesProbe(){
    const base=useWorkspaceController();
    const nav=useDialogNavigation();currentNavigation=nav;
    const value={...base,...nav,tree,current:root,selected:root.id,owned:true,canEdit:true,loading:false,busy:false,view:'tree',
      levelNodes:[root,leaf],outlineRows:visibleOutline(tree.nodes,null,new Set(['root'])),visibleRows:flatten(tree.nodes),expanded:new Set(['root']),trees:[tree],
      favoritesReady:true,favoriteIds:new Set(),toggleFavoriteForNode:id=>favorites.push(id)};
    return React.createElement(WorkspaceContext.Provider,{value},React.createElement(WorkspaceScreen));
  }
  const findDialog=title=>instance.root.findAllByType('dialog').find(d=>d.props['data-motion-content']===title);
  try{
    await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:'en'},withPrompts(React.createElement(GlobalNodeRoutesProbe))),{
      createNodeMock:e=>e.props?.className==='dialog-child-host'?{}:null,
    });});
    await act(()=>currentNavigation.setModal('treeOps'));
    const menu=()=>findDialog(typesCatalog.treeOperations.en);
    const share=menu().findAllByType('button').find(b=>b.children.includes(typesCatalog.shareTree.en));
    await act(async()=>share.props.onClick());
    const shareDialog=findDialog(typesCatalog.shareTree.en);assert.ok(shareDialog,'shared link dialog is visible');
    assert.equal(shareDialog.findAllByType('input').find(input=>input.props.type==='url').props.value,'https://example.test/workspace?tree=t');
    await act(()=>shareDialog.findByProps({className:'icon-button dialog-close'}).props.onClick());
    assert.equal(currentNavigation.modal,'treeOps','child sharing returns to the same parent');assert.ok(menu());
    assert.equal(findDialog(typesCatalog.shareTree.en),undefined);
    const nodeAction=menu().findAllByType('button').find(b=>b.children.includes(typesCatalog.nodeOperations.en));
    await act(()=>nodeAction.props.onClick());
    assert.equal(currentNavigation.modal,null,'node operation closes the parent');
    assert.equal(currentNavigation.ops,root.id,'the selected node is targeted');assert.equal(menu(),undefined);
    const nodeDialog=instance.root.findAllByType('dialog').find(d=>d.props.className?.includes('bulk-edit-dialog'));
    assert.ok(nodeDialog,'actual selected-node operations dialog');
    const favorite=nodeDialog.findAllByType('button').find(b=>b.children.includes(typesCatalog.addNodeToFavorites.en));assert.ok(favorite);
    assert.ok(nodeDialog.findAllByType('button').some(b=>b.props['aria-label']===typesCatalog.indentAndOutdent.en),'shared movement popup in global node menu');
    await act(()=>favorite.props.onClick());assert.deepEqual(favorites,[root.id]);assert.equal(currentNavigation.ops,null);
    assert.equal(currentNavigation.modal,null,'completed node action never resurrects parent');
  }finally{await act(()=>instance.unmount());globalThis.window=oldWindow;}
}
console.log('PASS mobile global Node Operations closes parent, reuses selected node actions; Share Tree child preserves caller and exact link');
// The exact library movement operation is reachable from both global routes
// and from the selected folder. It only targets existing eligible entities.
{
  const {currentLibraryTreeMovementAvailable}=await import('../src/features/tree-editor/components/node-actions/BranchMovement.tsx');
  const placed={...tree,folder:'a'};
  assert.equal(currentLibraryTreeMovementAvailable({tree:placed,user:extra.user,trees:[placed]}),true);
  assert.equal(currentLibraryTreeMovementAvailable({tree:placed,user:null,trees:[placed]}),false);
  assert.equal(currentLibraryTreeMovementAvailable({tree:placed,user:{...extra.user,must_change:1},trees:[placed]}),false);
  assert.equal(currentLibraryTreeMovementAvailable({tree:placed,user:extra.user,trees:[]}),false);
  assert.equal(currentLibraryTreeMovementAvailable({tree:placed,user:extra.user,trees:[{...placed,owner:'other',visibility:'private'}]}),false);
  assert.equal(currentLibraryTreeMovementAvailable({tree:placed,user:extra.user,trees:[{...placed,owner:'other',visibility:'public'}]}),true);
  for(const mobile of [false,true]){
    let nav,moves=[];
    function MoveLibraryProbe(){
      const base=useWorkspaceController();nav=useDialogNavigation();
      const value={...base,...nav,user:extra.user,tree:placed,trees:[placed],folders,owned:true,canEdit:true,loading:false,busy:false,
        levelNodes:[root,leaf],outlineRows:visibleOutline(tree.nodes,null,new Set(['root'])),visibleRows:flatten(tree.nodes),current:root,selected:root.id,view:'tree',
        folderForm:{id:'child',name:'Nested folder',parent:'a',color:'#abcdef',position:0},
        performLibraryMove:(id,mode)=>{moves.push([id,mode]);return Promise.resolve(true)}};
      return React.createElement(WorkspaceContext.Provider,{value},React.createElement(React.Fragment,null,mobile?React.createElement(WorkspaceScreen):React.createElement(React.Fragment,null,React.createElement(DesktopApplicationMenu),React.createElement(WorkspaceScreen))));
    }
    await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:'en'},withPrompts(React.createElement(MoveLibraryProbe))));});
    if(mobile){
      await act(()=>nav.setModal('treeOps'));
      const menu=instance.root.findAllByType('dialog').find(d=>d.props['data-motion-content']===typesCatalog.treeOperations.en);
      await act(()=>menu.findAllByType('button').find(b=>b.children.includes(typesCatalog.libraryTreeMovement.en)).props.onClick());
      assert.equal(nav.dialogDepth,1);
    }else{
      const file=instance.root.findAllByType(MenuSection).find(component=>component.props.id==='file');
      function options(children){return React.Children.toArray(children).flatMap(child=>React.isValidElement(child)?child.type===MenuItem?[child.props]:options(child.props.children):[]);}
      const command=options(file.props.children).find(option=>option.label===typesCatalog.libraryTreeMovement.en);assert.ok(command&&!command.disabled);
      await act(()=>command.run());
    }
    assert.equal(nav.modal,'libraryTreeMovement');
    const modal=instance.root.findAllByType('dialog').find(d=>d.props['data-motion-content']===typesCatalog.libraryTreeMovement.en);
    const adapt=modal.findByType('input');assert.equal(adapt.props.checked,true);
    await act(()=>adapt.props.onChange({target:{checked:false}}));
    const outdent=modal.findAllByType('button').find(b=>b.children.includes(typesCatalog.libraryOutdent.en));assert.ok(outdent&&!outdent.props.disabled);
    await act(async()=>outdent.props.onClick());assert.deepEqual(moves,[['tree:t','outdent']]);assert.equal(nav.modal,null);
    await act(()=>nav.setModal('folderOps'));
    const folderDialog=instance.root.findAllByType('dialog').find(d=>d.props['data-motion-content']===typesCatalog.folderOperations.en);
    assert.ok(folderDialog.findAllByType('button').some(b=>b.props['aria-label']===typesCatalog.libraryIndentAndOutdent.en),'selected folder has canonical labeled movement');
    await act(()=>instance.unmount());
  }
}
console.log('PASS current library tree movement through File and mobile Tree Operations, same adaptation/target, existing selected-folder menu and membership gates');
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
assert(multiColumnsMarkup.includes('multi-filter-button'));assert(!multiColumnsMarkup.includes('خيارات الفلترة اللون'));assert(!multiColumnsMarkup.includes('خيارات الفلترة مستوى العقدة'));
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
assert.equal(cardMetaPresentation.builtInCardFields.length,11);
assert.deepEqual(cardMetaPresentation.builtInCardFields.slice(-3).map(f=>f.key),['directChildCount','descendantCount','depth']);
assert.equal(cardMetaPresentation.keys.includes('nodeCreatedBy'),false,'audit table columns are still table-only');
assert(!contents().findAllByProps({className:'card-original-link'}).length,'new fields default off');
assert(visibleValues().every(v=>!v.includes('Part of')));
const [frontMetadata,backMetadata]=instance.root.findAllByType('section')
  .filter((section)=>section.props['data-card-field-group']==='metadata');
const pickMetadata=(group,name)=>group.findAllByType('label')
  .find((label)=>label.findAllByType('bdi').some((item)=>item.children.join('')===name)).findByType('input');
const [frontGeneral,backGeneral]=instance.root.findAllByType('section').filter(section=>section.props['data-card-field-group']==='general');
assert.equal(pickMetadata(frontGeneral,'العمق').props.checked,false);
await act(async()=>pickMetadata(frontGeneral,'العمق').props.onChange({target:{checked:true}}));
assert.equal(pickMetadata(frontGeneral,'العمق').props.checked,true);
assert.equal(pickMetadata(backGeneral,'العمق').props.checked,false);
assert(visibleValues().includes(cardMetaPresentation.cell(metaAlias,'depth')));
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
  await act(()=>settings.set('tree:card-meta:logicExpressions',[{name:'Count',expression:'3*4'},{name:'Secret',expression:'{{nodeCreatedBy}} CONTAINS \"Private\"'}]));
  await act(()=>settings.set('tree:card-meta:cardFaces',{
    front:[field('image')], back:[field('description')],
    templates:{front:'Name: {{name}}\n{{image}}{{nodeCreatedBy}} {{expr:Count}} {{expr:Secret}}',back:'Other: {{description}}'},
  }));
  const contents=()=>liveRoot(instance).findByProps({className:'card-face-template'});
  assert.deepEqual(contents().findAllByType('bdi').map((item)=>item.children[0]),[root.name,'12']);
  assert.equal(liveRoot(instance).findAllByType('img').length,1);
  await act(()=>instance.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
  await finishCardFlip(instance);
  assert.deepEqual(contents().findAllByType('bdi').map((item)=>item.children[0]),[root.description]);
  assert.equal(liveRoot(instance).findAllByType('img').length,0);
  // Named saved expressions render only when selected, alongside ordinary rows,
  // with stable keys and a translated optional title.
  await act(()=>settings.set('tree:card-meta:cardFaces',{
    front:[field('description'),field('card-expr:x')],back:[field('description')],
    customExpressions:{front:[{id:'x',name:'Total',localizedName:{source:'Total',variants:{ar:'المجموع'}},expression:'{{expr:Count}}'},{id:'y',name:'Hidden',expression:'never visible'}]},
  }));
  await act(()=>instance.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));await finishCardFlip(instance);
  assert.equal(liveRoot(instance).findByProps({className:'card-face-template'}).findByType('strong').findByType('bdi').children[0],'المجموع');
  assert.deepEqual(liveRoot(instance).findByProps({className:'card-face-template'}).findAllByType('bdi').map(node=>node.children[0]),['المجموع','12']);
  assert(liveRoot(instance).findByProps({className:'card-face-content'}).findAllByType('bdi').some(n=>n.children[0]===root.description));
  const formatted='Total {{expr:Count}}';
  const expr={id:'rich',name:'Rich',expression:formatted,richText:{text:formatted,marks:[{start:6,end:formatted.length,bold:true,color:'#123456'}]},levelIds:['category']};
  await act(()=>settings.set('tree:card-meta:cardFaces',{front:[field('card-expr:rich')],back:[field('description')],expressionLibrary:[expr]}));
  const mark=liveRoot(instance).findByProps({className:'card-face-template'}).findAllByType('span').find(n=>n.props.style?.fontWeight==='bold');
  assert.equal(mark.children[0],'12');assert.equal(mark.props.style.color,'#123456');
  await act(()=>settings.set('tree:card-meta:cardFaces',{front:[field('card-expr:rich')],back:[field('description')],expressionLibrary:[{...expr,levelIds:['item']}]}));
  assert.equal(liveRoot(instance).findAllByProps({className:'card-face-template'}).length,0);
  // A saved face's explicit scope overrides the shared expression default.
  await act(()=>settings.set('tree:card-meta:cardFaces',{front:[{...field('card-expr:rich'),expressionLevelIds:['category']}],back:[field('description')],expressionLibrary:[{...expr,levelIds:['item']}]}));
  assert.equal(liveRoot(instance).findAllByProps({className:'card-face-template'}).length,1);
  await act(()=>settings.set('tree:card-meta:cardFaces',{front:[{...field('card-expr:rich'),expressionLevelIds:[]}],back:[field('description')],expressionLibrary:[expr]}));
  assert.equal(liveRoot(instance).findAllByProps({className:'card-face-template'}).length,0);
  await act(()=>settings.set('tree:card-meta:cardFaces',{front:[{...field('card-expr:rich'),expressionLevelIds:null}],back:[field('description')],expressionLibrary:[{...expr,levelIds:['item']}]}));
  assert.equal(liveRoot(instance).findAllByProps({className:'card-face-template'}).length,1);
  // New private/general libraries are live definitions; a lingering legacy
  // face scope cannot override the representation-level definition.
  await act(()=>settings.set('tree:card-meta:richExpressions',[{...expr,scope:'private',levelIds:['item']}]));
  assert.equal(liveRoot(instance).findAllByProps({className:'card-face-template'}).length,0);
  const base={id:'general-base',name:'Base',scope:'general',expression:'General {{name}}',richText:{text:'General {{name}}',marks:[{start:0,end:7,bold:true}]}};
  await act(()=>settings.set('account:richExpressions',[base,{id:'wrong-type',name:'Wrong',scope:'general',treeTypeId:'quiz',expression:'Wrong'}]));
  await act(()=>settings.set('tree:card-meta:richExpressions',[{id:'rich',name:'Composed',scope:'private',expression:'Nested {{rich:general-base}}',levelIds:['category']}]));
  assert(liveRoot(instance).findAllByProps({className:'card-face-template'}).length);
  assert(liveRoot(instance).findAllByType('span').some(el=>el.props.style?.fontWeight==='bold'&&el.children.includes('General')));
  await act(()=>settings.set('tree:card-meta:cardFaces',{front:[field('card-expr:general-base'),field('card-expr:wrong-type')],back:[field('description')]}));
  assert.equal(liveRoot(instance).findAllByProps({className:'card-face-template'}).length,1);
  await act(()=>settings.set('account:richExpressions',[{...base,usage:'export'}]));
  assert.equal(liveRoot(instance).findAllByProps({className:'card-face-template'}).length,0);
  assert(settings.values['tree:card-meta:cardFaces'].front.some(f=>f.key==='card-expr:general-base'),'usage change keeps card layout');
  await act(()=>settings.set('account:richExpressions',[{...base,usage:'card'}]));
  assert.equal(liveRoot(instance).findAllByProps({className:'card-face-template'}).length,1);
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


// Enter the actual viewport presentation and resize it through the ordinary
// desktop breakpoint; wide presentation must use the exact same command bar.
{
  const {default:TreeFullscreen}=await import('../src/features/tree-editor/components/TreeFullscreen.tsx');
  const {default:FullscreenMoreActions}=await import('../src/features/tree-editor/components/toolbar/FullscreenMoreActions.tsx');
  const before=globalThis.window;
  const viewport=new EventTarget();viewport.matches=true;
  globalThis.window={...before,matchMedia:()=>viewport,addEventListener(){},removeEventListener(){}};
  const surface={ownerDocument:globalThis.document,querySelector:()=>null};
  const toggleNode={focus(){}};
  const calls=[];
  const Component=()=>React.createElement(TreeFullscreen,null,(control,compact,leading,wideFullscreen)=>
    !compact&&React.createElement(WorkspaceToolbar,{desktop:viewport.matches,fullscreenControl:control,leadingControl:leading,wideFullscreen}));
  const setup=canEdit=>React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(Harness,{component:Component,extra:{...extra,canEdit,dirty:true,save:()=>calls.push('save'),setModal:modal=>calls.push(modal),favoritesReady:true,canToggleNodeShortcuts:true}}));
  const toolbar=()=>instance.root.findByProps({className:'workspace-toolbar workspace-command-bar'});
  const btn=(root,name)=>root.findAllByType('button').find(button=>button.props['aria-label']===name);
  const labels=()=>toolbar().findAllByType('button').map(button=>[button.props['aria-label'],button.props.disabled]);
  const toggle=()=>instance.root.findAllByType('button').find(button=>button.props.className==='icon-button workspace-fullscreen-toggle');
  const fullscreen=()=>instance.root.findAllByType('div').find(el=>el.props.className==='tree-workspace');
  try {
    await act(async()=>{instance=create(setup(true),{createNodeMock:element=>element.props.className==='tree-workspace'?surface:element.props.className==='icon-button workspace-fullscreen-toggle'?toggleNode:null});});
    const actions=()=>toolbar().findByProps({className:'tree-heading-actions workspace-tree-actions'});
    const utilities=()=>toolbar().findByProps({className:'workspace-view-shortcuts'});
    const assertSlots=(wide=false)=>{
      assert.equal(actions().findAllByProps({className:'icon-button workspace-fullscreen-toggle'}).length,wide?1:0);
      assert.equal(utilities().findAllByProps({className:'icon-button workspace-fullscreen-toggle'}).length,wide?0:1);
      assert.equal(utilities().findAllByProps({className:'icon-button tree-operations-action'}).length,0);
      assert.equal(actions().findAllByProps({className:'icon-button tree-operations-action'}).length,1);
      assert.equal(actions().findAllByProps({className:'button tree-operations-action'}).length,0);
      if(wide){
        const buttons=actions().findAllByType('button');
        const operations=buttons.findIndex(b=>b.props.className==='icon-button tree-operations-action');
        const exit=buttons.findIndex(b=>b.props.className==='icon-button workspace-fullscreen-toggle');
        assert.equal(exit,operations+1,'desktop fullscreen places tree operations directly before exit');
      }
    };
    assertSlots();
    await act(async()=>actions().findByProps({className:'icon-button tree-operations-action'}).props.onClick());
    assert.deepEqual(calls,['treeOps']);
    const normal=labels().filter(([name])=>name!=='عرض بملء الشاشة');
    await act(async()=>toggle().props.onClick());
    assert.equal(fullscreen().props['data-workspace-fullscreen-wide'],true);
    assertSlots(true);
    assert.equal(instance.root.findAllByType(FullscreenMoreActions).length,0);
    assert.deepEqual(labels().filter(([name])=>name!==toggle().props['aria-label']&&name!=='معلومات'),normal,'wide presentation exposes the same desktop controls without the information shortcut');
    assert.equal(toolbar().findAllByType('button').filter(b=>b.props.className==='icon-button general-info-button').length,0);
    assert.equal(toolbar().findAllByProps({className:'search-control'}).length,1);
    const saveButton=toolbar().findAllByType('button').find(button=>String(button.props.className).includes('tree-save-action'));
    assert.equal(saveButton.props.disabled,false);
    await act(async()=>saveButton.props.onClick());assert.deepEqual(calls,['treeOps','save']);
    await act(async()=>instance.update(setup(false)));
    assert.equal(toolbar().findAllByType('button').filter(button=>String(button.props.className).includes('add-node-action')).length,0);
    assert.equal(toolbar().findAllByType('button').filter(button=>String(button.props.className).includes('tree-save-action')).length,0);
    await act(async()=>{viewport.matches=false;viewport.dispatchEvent(new Event('change'));});
    assert.equal(fullscreen().props['data-workspace-fullscreen'],'viewport');
    assert.equal(fullscreen().props['data-workspace-fullscreen-wide'],undefined);
    assert.equal(instance.root.findAllByType(FullscreenMoreActions).length,1);
    assert.equal(instance.root.findAllByType(WorkspaceToolbar).length,0);
    assert.equal(fullscreen().findAllByProps({className:'icon-button tree-operations-action'}).length,0);
    assert.equal(fullscreen().findAllByType('button').filter(b=>b.props.className==='icon-button general-info-button').length,0);
    await act(async()=>{viewport.matches=true;viewport.dispatchEvent(new Event('change'));});
    assert.equal(fullscreen().props['data-workspace-fullscreen-wide'],true);
    assert.equal(instance.root.findAllByType(FullscreenMoreActions).length,0);
    await act(async()=>toggle().props.onClick());
    assert.equal(fullscreen().props['data-workspace-fullscreen'],undefined);
    await act(async()=>instance.unmount());
  } finally {globalThis.window=before;}
  console.log('PASS responsive fullscreen reuses ordinary desktop controls, permission gates, save command and compact overflow when resized');
}

// Explicit navigation controls mark the history intent before their state changes;
// the same component contract leaves direct-entry edits and effects unmarked.
{
  const events=[];
  const fixture={...extra, selected:root.id, markNavigation:()=>events.push('visit'), setSelected:id=>events.push(id), setScope:id=>events.push(id), setSlide:next=>events.push(next(0)), view:'tree'};
  const view=(component,mode='tree')=>React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(Harness,{component,view:mode,extra:{...fixture,view:mode}}));
  const {default:TreeOutline}=await import('../src/features/tree-editor/components/outline/TreeOutline.tsx');
  await act(async()=>{instance=create(view(TreeOutline));});
  const nodes=instance.root.findAllByType('button').filter(button=>button.props.className==='node-name');
  assert.equal(nodes.length,2);
  await act(async()=>nodes[0].props.onClick());assert.deepEqual(events,[root.id],'reselecting current node has no intent');
  await act(async()=>nodes[1].props.onClick());assert.deepEqual(events.slice(-2),['visit',leaf.id]);
  await act(async()=>instance.unmount());
  events.length=0;
  await act(async()=>{instance=create(view(Breadcrumb));});
  const rootLink=instance.root.findAllByType('button')[0];
  await act(async()=>rootLink.props.onClick());assert.deepEqual(events,['visit',null,null]);
  await act(async()=>instance.unmount());
  console.log('PASS explicit outline and breadcrumb navigation mark history before node state changes');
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
for(const mode of ['tree','table']){
 const chosen=[];const toggled=[];
 const rows=[{node:root,depth:0,parentId:null},{node:leaf,depth:1,parentId:root.id}];
 const filterContext={...extra,view:mode,owned:true,canEdit:true,searchActive:true,sortActive:false,projectedFilteredHierarchy:true,filterContextIds:new Set([root.id]),filterEligibleIds:new Set([leaf.id]),filterBranchIds:new Set([root.id]),filterExpanded:new Set([root.id]),visibleRows:rows,outlineRows:rows,multiIds:new Set(),setMultiIds:ids=>chosen.push([...ids]),toggleBranchForNode:id=>toggled.push(id)};
 await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:"ar"},React.createElement(Harness,{view:mode,component:TreeCanvas,extra:filterContext})));});
 const contextRow=instance.root.findAll(node=>node.props['data-filter-context']===true&&typeof node.type==='string')[0];
 assert.ok(contextRow,mode);
 assert.equal(contextRow.findAllByType('button').find(b=>b.props.className==='node-name').props.disabled,true);
 const disclosure=contextRow.findAllByType('button').find(b=>b.props.className==='disclosure');
 assert.equal(disclosure.props.disabled,false);await act(()=>disclosure.props.onClick());
 assert.deepEqual(toggled,[root.id]);
 assert.ok(contextRow.findAllByType('input').every(input=>input.props.disabled));
 const all=instance.root.findAllByType('input').find(input=>input.props['data-tree-select-all']!==undefined);
 assert.ok(all);await act(()=>all.props.onChange());assert.deepEqual(chosen,[[leaf.id]]);
 await act(()=>instance.unmount());
}

const {default:NodeOperations}=await import('../src/features/tree-editor/components/node-actions/NodeOperations.tsx');
for(const owned of [false,true]){
 const html=render({component:NodeOperations,extra:{...extra,owned,ops:root.id,clipboard:{root:'leaf',tree:'t'}}});
 assert(html.includes('دخول إلى الفروع'));assert(html.includes('نسخ الفرع'));
 assert.equal(html.includes('حذف مع كل الفروع'),owned);assert.equal(html.includes('لصق كفرع'),owned);
 const menu=render({component:WorkspaceScreen,modal:'treeOps',extra:{...extra,owned,clipboard:{root:'leaf',tree:'t'}}});
 assert(menu.includes('تصدير'));assert.equal(menu.includes('>حذف الشجرة</button>'),owned);assert.equal(menu.includes('لصق في المستوى الحالي'),owned);
}
// From the actual node operation menu, full details must open the information
// dialog, not just expand the often-hidden inspector (e.g. fullscreen).
const {default:NodeActionsForDetails}=await import('../src/features/tree-editor/components/node-actions/NodeActions.tsx');
function NodeDetailsProbe(){
  return React.createElement(React.Fragment,null,
    React.createElement(NodeActionsForDetails,{node:root}),
    React.createElement(NodeOperations));
}
for(const [view,owned,multiIds] of [
  ['tree',true,new Set()],['table',true,new Set()],['grid',true,new Set()],['slides',true,new Set()],
  ['tree',false,new Set()],['table',true,new Set([root.id,leaf.id])],
]){
  const calls=[];
  await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:"ar"},
    React.createElement(Harness,{view,component:NodeDetailsProbe,extra:{owned,multiIds,
      setSelected:id=>calls.push(id),setInspectorCollapsed:()=>calls.push("inspector"),
      setDesktopInspectorCollapsed:()=>calls.push("desktop-inspector")}})));});
  const menuButton=instance.root.findAllByType('button').find(b=>b.props.title===typesCatalog[multiIds.size?'bulkOperations':'nodeOperations'].ar && b.props['aria-label']);
  assert.ok(menuButton,view);
  await act(async()=>menuButton.props.onClick({stopPropagation(){}}));
  const buttons=()=>instance.root.findByType('dialog').findAllByType('button');
  assert.ok(!buttons().some(b=>b.children.includes('إضافة صنف فرعي')));
  if(owned) assert.ok(buttons().some(b=>b.children.includes(typesCatalog[multiIds.size?'bulkAddChildren':'addBranch'].ar)),view);
  const detailsLabel=typesCatalog.fullDetails.ar;
  const details=buttons().find(b=>b.children.includes(detailsLabel));
  assert.ok(details,view);
  await act(async()=>details.props.onClick());
  if(multiIds.size){
    const target=instance.root.findByProps({className:"dialog-item-list bulk-detail-list"}).findAllByType("button")[1];
    await act(async()=>target.props.onClick());
  }
  const info=instance.root.findAllByType('dialog').find(d=>d.props.className?.includes('full-node-dialog'));
  assert.ok(info,view+' displays actual full details');
  const content=JSON.stringify(info.toJSON?.()??instance.toJSON());
  assert.ok(content.includes(multiIds.size?'Leaf description':'Root description'),view);
  const pathRow=info.findByProps({'data-full-property-key':'fullNodePath'});
  assert.equal(pathRow.findByProps({className:'property-outline-value'}).findByType('bdi').children[0],
    multiIds.size?'Root category › Leaf item':'Root category');
  assert.deepEqual(calls,[],view+' must not rely on or change the inspector');
  const close=info.findAllByType('button').find(b=>b.props['aria-label']===typesCatalog.close.ar);
  assert.ok(close);await act(async()=>close.props.onClick());
  assert.equal(instance.root.findAllByType('dialog').length,0);
  await act(async()=>instance.unmount());
}
console.log('PASS full details open directly from node operations in all four views, read-only and multi selection; redundant subcategory action removed');
// The details path uses canonical ancestors and translated titles, even if a
// filtered table promoted the shortcut to its visible root.
{
  const {default:NodeDetailsDialog}=await import('../src/features/tree-editor/components/node-actions/NodeDetailsDialog.tsx');
  const actualRoot={...root,dataTranslations:[{source:root.name,values:{ar:'الأصل',de:'Stamm'}}]};
  const aliasParent={...root,id:'alias-parent',name:'Aliases',dataTranslations:[{source:'Aliases',values:{ar:'الاختصارات',de:'Verweise'}}]};
  const gap={...root,id:'gap',parentId:aliasParent.id,name:'Hidden category',dataTranslations:[{source:'Hidden category',values:{ar:'الصنف المخفي',de:'Verborgene Kategorie'}}]};
  const alias={...leaf,id:'alias',parentId:gap.id,name:'Shortcut',shortcutTo:leaf.id,dataTranslations:[{source:'Shortcut',values:{ar:'اختصار',de:'Verknüpfung'}}]};
  const canonical={...tree,nodes:[actualRoot,leaf,aliasParent,gap,alias]};
  const Details=()=>React.createElement(NodeDetailsDialog,{node:{...alias,parentId:null},onClose(){},onNavigate(){}});
  for(const [language,expected] of [['ar','الاختصارات › الصنف المخفي › اختصار'],['de','Verweise › Verborgene Kategorie › Verknüpfung'],['en','Aliases › Hidden category › Shortcut']]){
    await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:language},
      React.createElement(Harness,{view:'table',component:Details,extra:{tree:canonical,scope:aliasParent.id,
        visibleRows:[{node:alias,depth:0,parentId:null}],outlineRows:[{node:alias,depth:0,parentId:null}],searchActive:true,
        shortcutTarget:()=>leaf,openNodeShortcut:()=>true}})));});
    const pathRow=instance.root.findByProps({'data-full-property-key':'fullNodePath'});
    assert.equal(pathRow.findByProps({className:'property-outline-value'}).findByType('bdi').children[0],expected);
    assert.equal(pathRow.findByProps({className:'node-name'}).findByType('bdi').children[0],typesCatalog.bulkUpdatePath[language]);
    await act(()=>instance.unmount());
  }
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
    children.some((text) => text === 'قلب البطاقة بالضغط عليها' || (typeof text==='object'&&text.children?.includes('قلب البطاقة بالضغط عليها'))));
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
  selectedCard = '';
  const pdfDialog = { tagName: 'DIALOG' };
  const pdfCanvas = { closest: selector => selector === 'dialog[open]' ? pdfDialog : null };
  const cardElement = { closest: () => null };
  const previewEvent = {...pointer('touch'), ...click(5), target: pdfCanvas, currentTarget: cardElement};
  // React portals keep the card on the synthetic capture path even though
  // the dialog is now in the body. Simulate its two taps, and a drag start.
  await act(() => {
    for (const timeStamp of [5, 120]) {
      const event = {...previewEvent, timeStamp};
      cardArticle().props.onPointerDownCapture(event);
      cardArticle().props.onTouchStartCapture({...event, touches:[event]});
      cardArticle().props.onClickCapture(event);
      cardArticle().props.onClick(event);
    }
    cardArticle().props.onDoubleClick(previewEvent);
    cardArticle().props.onDragStart(previewEvent);
  });
  assert.equal(selectedCard, '', 'opening and tapping an attachment never selects its underlying card');
  assert.equal(details, 0, 'attachment double tap neither navigates nor opens card details');
  assert.equal(cardArticle().props['data-card-face'], 'front', 'attachment taps never flip a card');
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
assert.throws(()=>makeSystemTree('code',text=>text,mg,{},false));
const codeAdmin=makeSystemTree('code',text=>text,mg,{},true);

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
const {default:SystemTreePicker}=await import('../src/features/app-management/SystemTreePicker.tsx');
const {messages:codeAccessLabels}=await import('../src/shared/i18n/translations.ts');
const adminAccount={id:"a",email:"a@example.test",role:"admin",must_change:0,email_verified:1};
for(const account of [null,{...adminAccount,role:"user"},{...adminAccount,must_change:1},adminAccount]){
  const admin=account?.role==="admin"&&!account.must_change;
  const picker=render({component:()=>React.createElement(SystemTreePicker,{onOpen(){},onLibrary(){}}),extra:{user:account}});
  assert.equal(picker.includes(codeAccessLabels.manageCode),admin);
  assert.equal(picker.includes(codeAccessLabels.usersTree),admin);
  assert(picker.includes(codeAccessLabels.functionalOriginTrees));
  assert(picker.includes(codeAccessLabels.technicalOriginTrees));
  assert(picker.includes(codeAccessLabels.manageInterface));
  const workspace=render({component:()=>React.createElement(SystemTreeWorkspace,{kind:'code',onExit(){}}),extra:{user:account}});
  assert.equal(workspace.includes(codeAccessLabels.manageCode),admin);
  const usersWorkspace=render({component:()=>React.createElement(SystemTreeWorkspace,{kind:"users",onExit(){}}),extra:{user:account}});
  assert.equal(usersWorkspace.includes(codeAccessLabels.usersTree),admin);
  assert.equal(usersWorkspace.includes(codeAccessLabels.adminUserSearch),false,"ordinary filter instead of duplicate account search");
}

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
  assert.deepEqual(presentation.visibleRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(r=>r.node.id).sort(),matches,"table representation matches "+level.id);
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
const visible=()=>presentation.visibleRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(r=>r.node.id).sort();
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
const buttonText=()=>logicalButton().findByProps({className:'column-filter-join-label'}).findAllByType('span').at(-1).children[0];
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
const smartTree={...tree,id:"smart-search-tree",nodes:[
 {...leaf,id:"typo",name:"Invocie",parentId:null,order:0,description:""},
 {...root,id:"exact",name:"Invoice",parentId:null,order:1,description:"",kind:"category"},
 {...leaf,id:"related-child",name:"Line item",parentId:"exact",order:2,description:""},
 {...root,id:"large",name:"Invoice archive",parentId:null,order:3,description:"",kind:"category"},
 ...Array.from({length:13},(_,i)=>({...leaf,id:"large-child-"+i,name:"Unrelated "+i,parentId:"large",description:"",order:i})),
 {...leaf,id:"description-match",name:"Payment",parentId:null,order:4,description:"Invoice details"},
 {...leaf,id:"meaning-match",name:"Amounts owed by clients",parentId:null,order:5,description:"Outstanding accounts receivable"},
]};
function SmartProbe(){
 presentation=useTreePresentation(smartTree);
 return React.createElement(WorkspaceContext.Provider,{value:{...presentation,tree:smartTree,$tr:(v,...args)=>args.reduce((text,arg,i)=>text.replace("{"+i+"}",String(arg)),v),canTextReplace:true,readOnly:false}},React.createElement(SearchControl));
}
const previousSemanticWorker=globalThis.Worker,semanticWorkers=[];let approveSemantic=false,semanticConfirmText="";
class TestSemanticWorker{
 constructor(){this.requests=[];semanticWorkers.push(this);}
 postMessage(message){this.requests.push(message);}
 terminate(){this.terminated=true;}
 emit(data){this.onmessage?.({data});}
}
globalThis.Worker=TestSemanticWorker;
const semanticInputMock={value:"invoice",selectionStart:7,selectionEnd:7,focus(){}};
await act(async()=>{instance=create(withPrompts(React.createElement(SmartProbe),{confirmAction:async(text)=>{semanticConfirmText=text;return approveSemantic;}}),{createNodeMock:element=>element.type==="input"&&element.props["aria-label"]===headerMessages.searchNodes?semanticInputMock:null});});
const idsOf=(nodes)=>nodes.map(n=>n.id);
const searchToggle=()=>instance.root.findAllByProps({"data-smart-search":""}).find(el=>el.type==="input");
assert.equal(searchToggle().props.checked,false);
await act(()=>presentation.setSearch("invoice"));
assert.deepEqual(idsOf(smartTree.nodes.filter(presentation.matchingExportFilters)),["exact","large","description-match"]);
await act(()=>searchToggle().props.onChange({target:{checked:true}}));
assert.equal(presentation.searchOptions.smart,true);
assert(!instance.root.findAllByProps({"aria-label":headerMessages.textReplaceWith}).length);
assert.deepEqual(idsOf(smartTree.nodes.filter(presentation.matchingExportFilters)),["typo","exact","related-child","large","description-match"]);
assert(!presentation.matchingExportFilters(smartTree.nodes.find(n=>n.id==="large-child-0")));
assert.equal(semanticWorkers.length,0,"merely enabling smart search never loads a model");
const semanticStart=()=>instance.root.findAllByProps({"data-semantic-main-action":""}).find(el=>el.type==="button");
await act(async()=>semanticStart().props.onClick());
assert.equal(semanticWorkers.length,0,"download confirmation denial leaves lexical results untouched");
assert(semanticConfirmText.includes("156"));
approveSemantic=true;
const searchKey=instance.root.findByProps({className:"search-control"}).props.onKeyDown;
let prevented=false;
await act(async()=>searchKey({key:"Enter",target:semanticInputMock,nativeEvent:{isComposing:true},preventDefault(){prevented=true;}}));
assert.equal(semanticWorkers.length,0,"IME composition never starts semantic search");
await act(async()=>searchKey({key:"Enter",target:semanticInputMock,nativeEvent:{isComposing:false},preventDefault(){prevented=true;}}));
assert(prevented,"Enter intentionally requests semantic search with first-use confirmation");
const semanticWorker=semanticWorkers[0],semanticJob=semanticWorker.requests.find(r=>r.type==="search");
assert(semanticJob.documents.some(doc=>doc.id==="meaning-match"&&doc.text.includes("Amounts owed by clients")));
await act(()=>semanticWorker.emit({type:"modelReady",job:semanticJob.job}));
await act(()=>semanticWorker.emit({type:"results",job:semanticJob.job,hits:[{id:"meaning-match",similarity:.92}],total:semanticJob.documents.length,truncated:false}));
assert(presentation.matchingExportFilters(smartTree.nodes.find(n=>n.id==="meaning-match")),"semantic meaning match can have no query word");
for(const view of ["tree","table","grid","slides"]){
 await act(()=>presentation.setView(view));
 assert(presentation.matchingExportFilters(smartTree.nodes.find(n=>n.id==="meaning-match")),"semantic results survive root-scope representation changes");
 if(view==="grid"||view==="slides")assert(presentation.levelNodes.some(n=>n.id==="meaning-match"));
}
await act(()=>presentation.setSearch("different phrase"));
assert(!presentation.matchingExportFilters(smartTree.nodes.find(n=>n.id==="meaning-match")),"changing the query invalidates stale semantic output");
await act(()=>presentation.setSearch("invoice"));
for(const view of ["tree","table","grid","slides"]){
 await act(()=>presentation.setView(view));
 assert.deepEqual(idsOf(smartTree.nodes.filter(presentation.matchingExportFilters)),["typo","exact","related-child","large","description-match"]);
 if(view==="grid"||view==="slides"){
   assert.equal(presentation.levelNodes[0].id,"exact");
   assert.equal(presentation.levelNodes.at(-1).id,"typo");
 }else{
   assert(presentation.visibleRows.some(r=>r.node.id==="related-child"));
   assert(presentation.visibleRows.findIndex(r=>r.node.id==="exact")<presentation.visibleRows.findIndex(r=>r.node.id==="related-child"),"ancestor order stays intact");
 }
}
await act(()=>presentation.setScope("exact"));
await act(async()=>semanticStart().props.onClick());
const branchJob=semanticWorker.requests.filter(r=>r.type==="search").at(-1);
assert.deepEqual(branchJob.documents.map(doc=>doc.id),["related-child"],"semantic index never silently expands selected branch");
await act(()=>presentation.setScope(null));
await act(()=>presentation.setFilterRule("name",equals("Invocie")));
assert.deepEqual(idsOf(smartTree.nodes.filter(presentation.matchingExportFilters)),["typo"],"column filters remain literal");
await act(async()=>semanticStart().props.onClick());
const strictJob=semanticWorker.requests.filter(r=>r.type==="search").at(-1);
assert.deepEqual(strictJob.documents.map(doc=>doc.id),["typo"],"strict column filters constrain the corpus before semantic retrieval");
await act(()=>presentation.setFilterRule("name",{operator:"contains",value:"",exclude:false,caseSensitive:false}));
await act(()=>presentation.setSearchOptions(prior=>({...prior,field:"name"})));
assert.deepEqual(idsOf(smartTree.nodes.filter(presentation.matchingExportFilters)),["typo","exact","large"],"no cross-field/parent context on a selected field");
await act(()=>presentation.setSearchOptions(prior=>({...prior,operator:"equals"})));
assert(searchToggle().props.disabled);
assert.deepEqual(idsOf(smartTree.nodes.filter(presentation.matchingExportFilters)),["exact"]);
await act(()=>presentation.setSearchOptions(prior=>({...prior,operator:"contains",field:"all",logic:{expressions:[],result:'{{name}} = "Invoice"'}})));
assert(searchToggle().props.disabled);
assert.deepEqual(idsOf(smartTree.nodes.filter(presentation.matchingExportFilters)),["exact"]);
await act(()=>presentation.setSearchOptions(prior=>({...prior,logic:undefined})));
await act(()=>searchToggle().props.onChange({target:{checked:false}}));
assert.equal(presentation.searchOptions.smart,false);
assert.deepEqual(idsOf(smartTree.nodes.filter(presentation.matchingExportFilters)),["exact","large","description-match"]);
await act(()=>instance.unmount());
globalThis.Worker=previousSemanticWorker;
console.log("PASS local smart search in all four real representations, strict columns, exact/logic modes and scoped relatedness");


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
assert.equal(compileLogicFilter({expressions:[],result:'{{name}} يحتوي "match" و ليس false أو false'},logicKeys).test(()=> 'match'), true);
assert.equal(compileLogicFilter({expressions:[],result:'{{name}} CONTAINS "match" AND NOT false OR false'},logicKeys).test(()=> 'match'), true);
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
const {activeLogicDraft,dependentExpressions,savedExpressionValue,savedExpressionAvailable,propertyExpressionSnapshot,savedExpressionPreferenceCleanup,removeLogicReferences}=await import('../src/domain/filtering/saved-expressions.ts');
const reusable=[{name:'Price',expression:'{{p:points}} * 2'},{name:'Tax',expression:'Price / 4'},{name:'Good',expression:'Tax > 5'},{name:'Other',expression:'{{name}} CONTAINS "Price"'}];
assert.deepEqual([...dependentExpressions(reusable,['Price'])],['price','tax','good']);
assert.deepEqual(activeLogicDraft({expressions:reusable,result:'Good'}).expressions.map(item=>item.name),['Price','Tax','Good']);
assert.equal(savedExpressionValue(reusable,'Tax',logicKeys,key=>key==='p:points'?'20':'abc'),'10');
assert.equal(savedExpressionValue(reusable,'Good',logicKeys,key=>key==='p:points'?'20':'abc'),'true');
assert.equal(savedExpressionAvailable(reusable,'Tax',['name']),false);
assert.equal(savedExpressionValue([{name:'bad',expression:'{{missing}} > 0'},...reusable],'Tax',logicKeys,()=> '20'),'10','unrelated stale aliases cannot break a valid expression');
const snapshot=propertyExpressionSnapshot(reusable,'Tax',['p:points']);assert(snapshot.includes('{{p:points}}'));assert.equal(propertyExpressionSnapshot(reusable,'Good',['p:points']),undefined);
const {parsePropertyExpression}=await import('../src/domain/properties/property-expressions.ts');assert.equal(parsePropertyExpression(snapshot).evaluate(()=>20),'10');
assert.equal(propertyExpressionSnapshot(reusable,'Tax',[]),undefined);
const {formatNode}=await import('../src/features/export/export-data.ts');
assert.equal(formatNode({...root,props:[{id:'points',name:'Points',value:'20',children:[]}]},'Total: {{expr:Tax}}',0,'https://example.invalid',undefined,undefined,{expressions:reusable,keys:logicKeys}),'Total: 10');
const used={front:[],back:[],templates:{front:'{{expr:Price}}',back:'{{name}} {{expr:Good}}'}};
const cleanup=savedExpressionPreferenceCleanup({'tree:t:cardFaces':used,'tree:t:export':{template:'{{expr:Tax}}',size:12},'tree:t:views':[{name:'History',view:'grid',formats:{cardFaces:used},searchOptions:{logic:{expressions:reusable,result:'Good'},field:'all'}}],'tree:other:cardFaces':used},'t',dependentExpressions(reusable,['Price']));
assert.equal(cleanup.patches['tree:t:cardFaces'].templates.front,'');assert.equal(cleanup.patches['tree:t:cardFaces'].templateEnabled.front,false);
assert.equal(cleanup.patches['tree:t:cardFaces'].templates.back,'{{name}} ');
assert.equal(cleanup.patches['tree:t:export'].template,'{{name}}');assert.equal(cleanup.patches['tree:t:export'].size,12);
assert.equal(cleanup.patches['tree:t:views'][0].searchOptions.logic,undefined);assert.equal(cleanup.patches['tree:t:views'][0].view,'grid');
assert.equal(cleanup.patches['tree:other:cardFaces'],undefined);assert.equal(cleanup.usages.length,4);
const namedCards={front:[{key:'card-expr:a',showName:true,expression:''},{key:'name',showName:false,expression:''}],back:[],customExpressions:{front:[{id:'a',name:'Dependent',expression:'{{expr:Good}}'},{id:'b',name:'Unrelated',expression:'{{name}}'}]}};
const namedClean=savedExpressionPreferenceCleanup({'tree:t:cardFaces':namedCards},'t',dependentExpressions(reusable,['Price']));
assert.deepEqual(namedClean.patches['tree:t:cardFaces'].customExpressions.front.map(item=>item.name),['Unrelated']);assert.deepEqual(namedClean.patches['tree:t:cardFaces'].front.map(f=>f.key),['name']);assert.deepEqual(namedClean.usages[0].names.map(item=>item.name),['Dependent']);

assert.equal(removeLogicReferences({expressions:reusable,result:'Other'},dependentExpressions(reusable,['Price'])).logic.expressions.length,1);
assert.equal(removeLogicReferences({expressions:reusable,result:'Good AND '},dependentExpressions(reusable,['Price'])).reset,true);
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
  let chooseSettingsMode;
  function SettingsProbe() {
    const [mode,setMode]=React.useState('categories'); chooseSettingsMode=setMode;
    const tableColumns = useTableColumns(settingsKeys, 'u:column-settings-regression', ['status']);
    return React.createElement(WorkspaceContext.Provider, {
      value: { $tr: (message, ...args) => message.replace(/\{(\d+)\}/g, (_, i) => args[i] ?? ''), keys: settingsKeys, label: (key) => key, tableColumns },
    }, React.createElement(Panel,{mode}));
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
  const isPinned = (key) => categoryRow(key).findByProps({className:'icon-button column-settings-pin'}).props['aria-pressed'];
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
  await act(()=>chooseSettingsMode("order"));
  assert.deepEqual(rows().map(({props}) => props['data-column-settings-key']), ['status']);
  assert.equal(panel.root.findAll((item) => item.props['data-column-category-action']).length, 0);
  await act(()=>chooseSettingsMode("categories"));
  for (const group of groups) await apply(group, 'pinning');
  for (const group of groups) await apply(group, 'visibility');
  await act(()=>chooseSettingsMode("order"));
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
  await act(()=>chooseSettingsMode("categories"));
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

// A large table reaches the last row automatically rather than ending
// at the initial page; repeated occurrences/direct entry use their actual count.
{
  const { progressiveTableLimit } = await import('../src/features/tree-editor/table-progressive-window.ts');
  const atTop = {scrollTop:0,scrollHeight:7200,clientHeight:720};
  const nearEnd = {...atTop,scrollTop:6100};
  assert.equal(progressiveTableLimit(200,675,atTop),200);
  assert.equal(progressiveTableLimit(200,675,nearEnd),400);
  assert.equal(progressiveTableLimit(400,675,{scrollTop:13800,scrollHeight:14400,clientHeight:720}),600);
  assert.equal(progressiveTableLimit(600,675,{scrollTop:21000,scrollHeight:21600,clientHeight:720}),675);
  assert.equal(progressiveTableLimit(675,675,nearEnd),675);
  assert.equal(progressiveTableLimit(200,201,{scrollTop:0,scrollHeight:500,clientHeight:720}),201);
  assert.equal(progressiveTableLimit(200,675,{scrollTop:0,scrollHeight:0,clientHeight:0}),200);
  const rows = [root,leaf].map(node=>({node,depth:0}));
  const html = render({view:'table',extra:{visibleRows:rows,displayLimit:1}});
  assert.match(html,/class="button load-more"/);
}

test('direct view exports reuse the displayed faces and full set of visible tree rows', async()=>{
  const {default:DirectExport}=await import('../src/features/tree-editor/components/toolbar/DirectViewExportDialog.tsx');
  const {default:NodeCard}=await import('../src/features/tree-editor/components/cards/NodeCard.tsx');
  const {default:TreeOutline}=await import('../src/features/tree-editor/components/outline/TreeOutline.tsx');
  const {printColumnCount,printFaces,printCardScale}=await import('../src/features/export/direct-view-print.ts');
  assert.deepEqual(printFaces('back',true),['front','back']);
  assert.deepEqual(printFaces('back',false),['back']);
  const geometry={width:300,height:340,gap:12,screenColumns:2};
  assert(printCardScale(geometry,1,'grid')>printCardScale(geometry,2,'grid'));
  assert(printCardScale(geometry,1,'slides')*geometry.height*2<273*96/25.4);
  assert.deepEqual(printFaces('front',false),['front']);
  assert.equal(printColumnCount(0),1);assert.equal(printColumnCount(99),8);assert.equal(printColumnCount(NaN),1);
  const grid=render({view:'grid',component:()=>React.createElement(DirectExport,{mode:'grid',onClose(){}})});
  assert.match(grid,/الوجه الحالي فقط/);assert.match(grid,/عدد البطاقات في السطر/);
  const slides=render({view:'slides',component:()=>React.createElement(DirectExport,{mode:'slides',onClose(){}})});
  assert.doesNotMatch(slides,/role="dialog"/);
  const back=render({view:'grid',component:()=>React.createElement(NodeCard,{node:root,printFace:'back'})});
  assert.match(back,/data-card-face="back"/);assert.match(back,/Root description/);
  const outline=render({view:'tree',extra:{displayLimit:1},component:()=>React.createElement(TreeOutline,{print:true})});
  assert.match(outline,/Root category/);assert.match(outline,/Leaf item/);
  assert.doesNotMatch(outline,/node-buttons/);
});
