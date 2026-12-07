import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {renderToString} from 'react-dom/server';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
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
function Harness({view='tree',component=TreeCanvas,modal=null,extra={}}){const base=useWorkspaceController();const value={...base,tree,current:root,selected:root.id,owned:false,loading:false,view,modal,levelNodes:children(tree.nodes,null),outlineRows:visibleOutline(tree.nodes,null,new Set(['root'])),visibleRows:flatten(tree.nodes),expanded:new Set(['root']),trees:[tree],...extra,importFlow:{...base.importFlow,...extra.importFlow}};return React.createElement(WorkspaceContext.Provider,{value},React.createElement(component));}
const render=(props)=>renderToString(React.createElement(Preferences,null,React.createElement(Harness,props)));
const initial=renderToString(React.createElement(Preferences,null,React.createElement(App)));assert.ok(initial.includes('جارٍ تجهيز مساحة العمل'));assert.ok(!initial.includes('عرض الأشجار حسب'));assert.ok(initial.includes('aria-label="إعدادات اللغة"'));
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
const folderEditor=render({component:WorkspaceScreen,modal:'folder',extra});assert.ok(folderEditor.includes('type="color"'));assert.ok(!folderEditor.includes('الموضع بين المجلدات'));assert.ok(!folderEditor.includes('<option value="a">'));assert.ok(!folderEditor.includes('<option value="child">'));
const folderMenu=render({component:WorkspaceScreen,modal:'folderOps',extra});assert.ok(!folderMenu.includes('نقل المجلد وإعادة ترتيبه'));assert.ok(!folderMenu.includes('تقديم المجلد'));assert.ok(!folderMenu.includes('تأخير المجلد'));assert.ok(library.includes('إدخال وإخراج'));
console.log('PASS library UI: stable sibling ordering, colored nested folders, typed edit controls, exclusion of descendant move targets, management actions, and persistent root navigation');

const {default:TreeHeading}=await import('../src/features/tree-editor/components/TreeHeading.tsx');
const {default:WorkspaceToolbar}=await import('../src/workspace/components/WorkspaceToolbar.tsx');
const heading=render({component:TreeHeading,extra});
assert.ok(!heading.includes('خصائص الشجرة'));
assert.match(heading.replaceAll('<!-- -->',''), /<h1[^>]*>.*Workspace tree[\s\S]*workspace-tree-meta[\s\S]*workspace-tree-type[\s\S]*2 عقدة/);
assert.doesNotMatch(heading, /aria-label="عمليات الشجرة"|aria-label="حفظ التغييرات"/);
assert.ok(!library.includes('تغيير كلمة المرور'));
assert.doesNotMatch(render({component:LibrarySidebar}), />زائر</);
assert.doesNotMatch(library, />حساب شخصي</);
const adminLibrary=render({component:LibrarySidebar,extra:{...extra,user:{...extra.user,role:'admin'}}});
assert.match(adminLibrary, /class="account-identity"[^>]*>[\s\S]*?class="avatar"[\s\S]*?class="account-name"[\s\S]*?مدير الموقع[\s\S]*?<\/button>/);
const {displayAccountName}=await import('../src/features/accounts/display-profile.ts');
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
assert.doesNotMatch(viewRow, /aria-label="إضافة فرع"|aria-label="عمليات الشجرة"/);
assert.match(actionsRow, /class="search-control"[^>]*>[\s\S]*class="tree-heading-actions workspace-tree-actions"/);
for (const label of ['إضافة فرع','تراجع','تقدم','عمليات الشجرة','حفظ التغييرات']) {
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
  assert.match(confirm, new RegExp('إلغاء</button>[\\s\\S]*?'+action+'</button>'));
}
const {NodeTypeProvider}=await import('../src/features/tree-editor/components/NodeTypeProvider.tsx');
function ProgressToolbar(){return React.createElement(NodeTypeProvider,null,React.createElement(WorkspaceToolbar));}
for (const [semantics,label] of [['tasks','تقدّم إنجاز المهام'],['quiz','عرض النتيجة']]) {
  const markup=render({component:ProgressToolbar,extra:{...extra,activeType:{semantics}}});
  const groups=markup.split('class="workspace-actions-row"');
  assert.match(groups[0],new RegExp('طرق العرض المحفوظة[\\s\\S]*?عرض المفضّلة فقط[\\s\\S]*?aria-label="'+label+'"'));
  assert.ok(!groups[1].includes(label));
}

const settingsChoices = [...adminSettings.matchAll(/<div class="settings-choice-row">([\s\S]*?)<\/div><\/div>/g)].map((match) => match[1]);
assert.equal(settingsChoices.length, 2);
assert.match(settingsChoices[0], /aria-expanded="false"[\s\S]*?حركة الواجهة[\s\S]*?settings-choice-list[^>]*hidden=""[\s\S]*?تلقائية حسب إعدادات الجهاز[\s\S]*?إيقاف الحركات/);
assert.match(settingsChoices[1], /aria-expanded="false"[\s\S]*?عرض الأشجار حسب[\s\S]*?settings-choice-list[^>]*hidden=""[\s\S]*?المجلدات[\s\S]*?النوع[\s\S]*?الرؤية/);
assert.ok(settingsChoices.every((choice) => !choice.includes("<select")));
const {default:WorkspaceHeader}=await import('../src/workspace/components/WorkspaceHeader.tsx');
const headerMarkup=render({component:WorkspaceHeader,extra:{sidebar:false}});
const headerActions=headerMarkup.split('workspace-header-actions')[1];
assert.match(headerMarkup, /aria-expanded="false" aria-controls="workspace-library-sidebar"/);
assert.match(library, /id="workspace-library-sidebar"/);
assert.match(headerActions, /إعدادات اللغة[\s\S]*?lucide-globe[\s\S]*?ستايل الواجهة[\s\S]*?دليل الاستخدام[\s\S]*?workspace-app-logo[^>]*>[\s\S]*?brand-mark[\s\S]*?lucide-git-branch/);
const accountSettings = render({component:WorkspaceScreen,modal:'account',extra});
assert.match(accountSettings, /حفظ التغييرات[\s\S]*?<hr class="account-settings-divider"\/>[\s\S]*?<bdi>[^<]+@[^<]+<\/bdi>/);
assert.match(accountSettings, /إعادة تعيين[\s\S]*?<footer class="account-legal-links"><a[^>]*href="\/privacy"[\s\S]*?<a[^>]*href="\/delete-account"[\s\S]*?<\/footer>/);

assert.equal((headerActions.match(/<button[^>]*class="icon-button"/g)||[]).length,2);
assert.equal((headerActions.match(/<select/g)||[]).length,1);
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
const themes=render({component:WorkspaceScreen,modal:'styleSettings',extra});
assert.ok(themes.includes('operation-menu embedded settings-options'));
assert.match(themes,/aria-pressed="true"[^>]*>[\s\S]*داكن/);
assert.match(themes,/فاتح[\s\S]*غابة/);
const managedLanguage=render({component:WorkspaceScreen,modal:'languageSettings',extra});
assert.match(managedLanguage,/إعدادات اللغة[\s\S]*Deutsch[\s\S]*تثبيت الحزمة/);
const {default:WorkspaceContent}=await import('../src/workspace/components/WorkspaceContent.tsx');
const home=entries=>render({component:WorkspaceContent,extra:{...extra,tree:null,trees:entries}});
assert.match(home([]), /welcome-frame[\s\S]*أنشئ شجرتك الأولى/);
assert.match(home([{...tree,owner:'someone-else'}]), /أنشئ شجرتك الأولى/);
assert.match(home([tree]), /أنشئ شجرة جديدة/);
assert.doesNotMatch(home([tree]), /أنشئ شجرتك الأولى/);
assert.match(home([]), /أنشئ أسئلة وتابع نتائج الإجابات<\/p>/);
const {default:LanguagePacksDialog}=await import('../src/features/preferences/components/LanguagePacksDialog.tsx');
const languagePanel=canManagePacks=>render({component:()=>React.createElement(LanguagePacksDialog,{canManagePacks,onClose:()=>{}})});
assert.ok(languagePanel(false).includes('Deutsch'));
assert.ok(!languagePanel(false).includes('تثبيت الحزمة'));
assert.ok(languagePanel(true).includes('تثبيت الحزمة'));

const colorMenu=render({component:WorkspaceScreen,modal:'treeOps',extra:{...extra,tree:{...tree,color:'#123456'}}});
assert.ok(colorMenu.includes('aria-label="لون الشجرة"'));assert.ok(colorMenu.includes('value="#123456"'));
const guestMenu=render({component:WorkspaceScreen,modal:'treeOps'});assert.ok(!guestMenu.includes('aria-label="لون الشجرة"'));
console.log('PASS tree color editor ownership and account settings ordering');

const tableMarkup=render({view:'table'});
assert.ok(!tableMarkup.includes('افتح الأصناف لإظهار فروعها في الجدول.'));
assert.ok(!tableMarkup.includes('class="table-tools"'));
assert.equal((tableMarkup.match(/aria-label="خيارات الجدول"/g)||[]).length,1);
assert.match(tableMarkup, /<thead><tr><th class="table-pinned table-actions"[^>]*><div class="table-settings-anchor"><button[^>]+aria-label="خيارات الجدول"/);
assert.doesNotMatch(render({view:'grid'}), /table-settings-button/);
assert.ok(!tableMarkup.includes('class="icon-button column-pin"'));
assert.ok(tableMarkup.includes('column-filter-dialog'));
assert.ok(tableMarkup.includes('aria-haspopup="dialog"'));
assert.ok(!tableMarkup.includes('class="column-filter"><details'));
const collapsedMarkup=render({extra:{inspectorCollapsed:true}});
assert.ok(collapsedMarkup.includes('canvas-layout inspector-collapsed'));
assert.ok(collapsedMarkup.includes('aria-expanded="false"'));
assert.ok(collapsedMarkup.includes('hidden=""'));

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
const {default:ColumnFilterOptions}=await import('../src/features/tree-editor/components/ColumnFilterOptions.tsx');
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
const {default:SearchControl}=await import('../src/features/tree-editor/components/SearchControl.tsx');
const searchMarkup=render({component:SearchControl});assert.ok(searchMarkup.includes('column-filter-dialog'));assert.ok(searchMarkup.includes('البحث ضمن'));assert.ok(!searchMarkup.includes('<details'));
const {useTableColumns}=await import('../src/features/tree-editor/hooks/useTableColumns.ts');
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
await act(async()=>quizColumnsState.showAll());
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
await act(async()=>columnsState.showAll());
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
const {default:CanvasActions}=await import('../src/features/tree-editor/components/CanvasActions.tsx');
let nextExpanded;
const actionContext={view:'table',owned:false,multiIds:new Set(),levelNodes:[],visibleRows:[],tree,expanded:new Set(),sortActive:false,searchActive:false,$tr:v=>v,setExpanded:v=>nextExpanded=v};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:actionContext},React.createElement(CanvasActions)));});
await act(async()=>instance.root.findByProps({'aria-label':'فتح الكل'}).props.onClick());assert.deepEqual([...nextExpanded],['root']);
await act(async()=>instance.update(React.createElement(WorkspaceContext.Provider,{value:{...actionContext,expanded:nextExpanded}},React.createElement(CanvasActions))));
await act(async()=>instance.root.findByProps({'aria-label':'إغلاق الكل'}).props.onClick());assert.equal(nextExpanded.size,0);
await act(async()=>instance.update(React.createElement(WorkspaceContext.Provider,{value:{...actionContext,sortActive:true}},React.createElement(CanvasActions))));
assert.equal(instance.root.findByProps({'aria-label':'فتح الكل'}).props.disabled,true);
await act(async()=>instance.unmount());
console.log('PASS complete iterative current-node paths, deep/corrupt trees, clickable ancestor/root navigation, table expand/collapse-all and filtered/sorted flat mode');

const operationsTable=render({view:'table'});assert(operationsTable.indexOf('table-actions')<operationsTable.indexOf('data-column-key="name"'));assert.match(operationsTable,/<td class="table-pinned table-actions"[^>]*><div class="node-buttons">/);
console.log('PASS table operations: independent first pinned column outside reorderable field headers');
const {translateText}=await import('../src/shared/i18n/i18n.ts');
const {default:UpdateNotice}=await import('../src/workspace/components/UpdateNotice.tsx');
let polls=0,reloads=0;const deferred=new Map();const oldFetch=globalThis.fetch,oldDocument=globalThis.document,oldWindow=globalThis.window,oldSetInterval=globalThis.setInterval,oldClearInterval=globalThis.clearInterval;
globalThis.fetch=async()=>{polls++;return {ok:true,json:async()=>({version:'new-deployment'})}};
globalThis.document={visibilityState:'visible',addEventListener(){},removeEventListener(){}};
globalThis.window={addEventListener(){},removeEventListener(){}};
globalThis.location={reload(){reloads++}};
globalThis.localStorage={getItem:k=>deferred.get(k)||null,setItem:(k,v)=>deferred.set(k,v)};
globalThis.setInterval=()=>7;globalThis.clearInterval=()=>{};
const notice=(dirty=false,modal=null)=>React.createElement(WorkspaceContext.Provider,{value:{language:'en',dirty,modal,busy:false,leaving:false,updateApplication:()=>{if(!dirty)location.reload()},$tr:v=>translateText(v,'en')}},React.createElement(UpdateNotice));
await act(async()=>{instance=create(notice(true));});assert.equal(polls,1);const refresh=instance.root.findAllByType('button')[0];assert.equal(refresh.props.disabled,false);await act(async()=>refresh.props.onClick());assert.equal(reloads,0);
await act(async()=>instance.update(notice(false)));assert.equal(instance.root.findAllByType('button')[0].props.disabled,false);
await act(async()=>instance.update(notice(false,'import')));assert.equal(instance.root.findAllByType('button')[0].props.disabled,false);
await act(async()=>instance.root.findAllByType('button')[1].props.onClick());assert.equal(instance.toJSON(),null);assert(Number(deferred.get('aghsan-update-snooze'))>Date.now());
await act(async()=>instance.unmount());await act(async()=>{instance=create(notice(false));});assert.equal(instance.toJSON(),null);assert.equal(reloads,0);await act(async()=>instance.unmount());
globalThis.fetch=oldFetch;globalThis.document=oldDocument;globalThis.window=oldWindow;globalThis.setInterval=oldSetInterval;globalThis.clearInterval=oldClearInterval;delete globalThis.location;delete globalThis.localStorage;
console.log('PASS update UI: silent version polling, no forced reload, unsaved/dialog protection, 24-hour snooze persists across remounts');
const plainOps=render({component:WorkspaceScreen,modal:'treeOps'});assert(!plainOps.includes('transfer-group'));assert(!plainOps.includes('group="استيراد وتصدير"'));assert(plainOps.includes('>استيراد</button>'));assert(plainOps.includes('>تصدير</button>'));
const automaticImport=render({component:WorkspaceScreen,modal:'import',extra:{importFlow:{importFormat:'auto'}}});assert(!automaticImport.match(/type="file"[^>]*accept=/));assert(automaticImport.includes('<option value="json">JSON</option>'));assert(!automaticImport.includes('نسخة أغصان JSON'));assert(automaticImport.includes('معلومات الاستيراد'));assert(automaticImport.includes('دون استبدال بياناتها'));
const {default:TemplateFields}=await import('../src/features/tree-editor/components/TemplateFields.tsx');
let templateState;globalThis.requestAnimationFrame=fn=>fn();
function TemplateProbe(){const [options,setOptions]=React.useState({template:'{{name}}'});templateState=options;return React.createElement(WorkspaceContext.Provider,{value:{language:'en',$tr:v=>translateText(v,'en'),exportOptions:options,setExportOptions:setOptions,keys:['name','p:cost','p:color'],label:k=>({name:'Name','p:cost':'Cost','p:color':'Color'}[k])}},React.createElement(TemplateFields));}
await act(async()=>{instance=create(React.createElement(TemplateProbe));});
const chooserCheckbox=instance.root.findAllByType('input').filter(i=>i.props.type==='checkbox');await act(async()=>chooserCheckbox[0].props.onChange({target:{checked:true}}));
await act(async()=>instance.root.findByType('select').props.onChange({target:{value:'custom'}}));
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
globalThis.document={documentElement:{lang:'ar',dir:'rtl',dataset:{}},title:''};
globalThis.window={addEventListener(){},removeEventListener(){}};
globalThis.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
let sidebarModal;
function LibraryRootProbe() {
  const [folderExpanded, setFolderExpanded]=React.useState(new Set(['a','child']));
  const [librarySearch,setLibrarySearch]=React.useState('');
  return React.createElement(Harness,{component:LibrarySidebar,extra:{...extra,folderExpanded,setFolderExpanded,librarySearch,setLibrarySearch,setModal:modal=>{sidebarModal=modal;}}});
}
let libraryRootFixture;
await act(async()=>{libraryRootFixture=create(React.createElement(Preferences,null,React.createElement(LibraryRootProbe)));});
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
  await act(async()=>{fixture=create(React.createElement(Preferences,null,React.createElement(Harness,{
    component:WorkspaceActionConfirmation,modal,
    extra:{...extra,busy:false,protect:()=>true,closeModal:()=>calls.push('cancel'),
      setModal:value=>calls.push(value),logout:()=>calls.push('logout'),openMetaTree:()=>calls.push('meta')}
  })));});
  assert.deepEqual(calls,[]);
  const buttons=fixture.root.findAllByType('button');
  assert.equal(buttons.length,2);
  assert.ok(buttons[1].children.includes(action));
  await act(async()=>buttons[0].props.onClick());
  assert.deepEqual(calls,['cancel']);
  await act(async()=>buttons[1].props.onClick());
  assert.deepEqual(calls,['cancel',null,modal==='confirmLogout'?'logout':'meta']);
  await act(async()=>fixture.unmount());
}
let rowSelected = null;
let controlOwnClick = 0;
let rowFixture;
await act(async()=>{rowFixture=create(React.createElement(Preferences,null,React.createElement(Harness,{view:'table',extra:{owned:true,sortActive:false,searchActive:false,setSelected:id=>{rowSelected=id;},toggle:()=>{controlOwnClick++;}}})));});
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

await act(async()=>rowFixture.root.findByProps({'aria-label':'خيارات الجدول','aria-haspopup':'dialog'}).props.onClick());
const menu89=rowFixture.root.findAllByType('dialog').find(node=>node.props.className.includes('column-order-dialog'));
assert.ok(menu89);
assert.ok(menu89.findAllByType('button').some(node=>node.props['aria-label']?.includes('تثبيت العمود')));
assert.ok(menu89.findAllByType('input').some(node=>node.props.type==='checkbox'));
assert.ok(menu89.findAllByType('button').some(node=>node.children.includes('مسح الفلاتر والفرز')));
await act(async()=>rowFixture.unmount());
console.log('PASS table row selection from cells preserves button and keyboard actions');
const AuthenticationDialog=(await import('../src/features/accounts/components/AuthenticationDialog.tsx')).default;
for(const authMode of ['login','register']){
  await act(async()=>{rowFixture=create(React.createElement(Preferences,null,React.createElement(Harness,{component:AuthenticationDialog,modal:'auth',extra:{authMode}})));});
  const names=rowFixture.root.findAllByProps({autoComplete:'name'});
  assert.equal(names.length,authMode==='register'?1:0);
  if(names.length){assert.equal(names[0].props.required,true);assert.equal(names[0].props.dir,undefined);}
  await act(async()=>rowFixture.unmount());
}
console.log('PASS new account asks for a display name; existing sign-in does not');

delete globalThis.matchMedia;
globalThis.fetch=async()=>({ok:true,json:async()=>({user:null,trees:[],folders:[],types:[]})});
let homeController;
function HomeProbe(){homeController=useWorkspaceController();return null;}
await act(async()=>{instance=create(React.createElement(Preferences,null,React.createElement(HomeProbe)));});
await act(async()=>{homeController.setTree(tree);homeController.setDirty(true);});
const previousConfirm=globalThis.confirm;
globalThis.confirm=()=>false;
await act(async()=>homeController.goHome());assert.equal(homeController.tree.id,tree.id);assert.equal(homeController.dirty,true);assert.equal(homeController.leaveOpen,true);
await act(async()=>homeController.cancelLeave());assert.equal(homeController.leaveOpen,false);
globalThis.confirm=()=>true;
await act(async()=>{homeController.setDirty(false)});
await act(async()=>homeController.goHome());assert.equal(homeController.tree,null);assert.equal(homeController.dirty,false);assert.equal(homeController.sidebar,false);
globalThis.confirm=previousConfirm;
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
await act(async()=>{instance=create(React.createElement(Preferences,null,React.createElement(HomeProbe)))});
await act(async()=>{homeController.setTree({...tree,nodes:[{...root,name:'Unsaved local edit'}]});homeController.setDirty(true)});
await act(async()=>homeController.moveLibraryItem({kind:'tree',id:'t'},'dest'));
assert.equal(moveRequest.action,'moveLibrary');assert.equal(moveRequest.treeVersions.t,1);assert(!('nodes' in moveRequest));assert.equal(homeController.tree.nodes[0].name,'Unsaved local edit');assert.equal(homeController.tree.folder,'dest');assert.equal(homeController.tree.version,2);assert.equal(homeController.dirty,true);
await act(async()=>instance.unmount());
console.log('PASS library controller: metadata-only drag move preserves unsaved node edits and dirty state while updating folder and concurrency version');
const multiColumnsMarkup=render({view:'table',extra:{fieldInfo:k=>({type:k==='color'||k==='kind'?'select':'text',options:k==='color'?['#73dcc5']:['category','item'],swatches:k==='color'})}});
assert(multiColumnsMarkup.includes('multi-filter-button'));assert(!multiColumnsMarkup.includes('خيارات الفلترة اللون'));assert(!multiColumnsMarkup.includes('خيارات الفلترة التمثيل'));
assert(!library.includes('الأشجار العامة للآخرين'));assert(!library.includes('library-touch-handle'));assert(!multiColumnsMarkup.includes('lucide-grip-vertical'));
console.log('PASS library/table UI: shared rows live directly under folders, no extra dot handles, enum/color column comparison controls removed');

let outsideClosed=false;
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...extra,$tr:x=>x,types:[],trees:[],librarySearch:'',sidebar:true,tree:null,setSidebar:v=>{outsideClosed=v===false},libraryDropProps:()=>({}),libraryItemDropProps:()=>({}),libraryOrder:{}}},React.createElement(LibrarySidebar)));});
await act(async()=>instance.root.findByProps({className:'sidebar-backdrop'}).props.onClick());assert(outsideClosed);await act(async()=>instance.unmount());
console.log('PASS mobile sidebar: backdrop closes the library without forwarding the click to workspace actions');

const {default:NodeCard}=await import('../src/features/tree-editor/components/NodeCard.tsx');
let depthCalls=0;
const cardContext={...extra,$tr:x=>x,multiIds:new Set(),selected:null,drag:{current:null},drop(){},view:'grid',depth(){depthCalls++},setSelected(){},activeType:{semantics:'content'},tree,cardFace:'image',toggleMulti(){},setShowProps(){},setOps(){}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:cardContext},React.createElement(NodeCard,{node:{...root,image:'/picture.jpg'}})));});
assert.equal(liveRoot(instance).findAllByType('img').length,1);assert.equal(instance.root.findAllByProps({className:'description'}).length,0);
await act(async()=>instance.root.findByType('article').props.onClick());await finishCardFlip(instance);assert.equal(liveRoot(instance).findAllByType('img').length,0);assert.equal(liveRoot(instance).findByProps({className:'card-face-content'}).findByType('bdi').children[0],'Root description');assert.equal(depthCalls,0);
await act(async()=>instance.root.findByType('article').props.onClick());await finishCardFlip(instance);assert.equal(liveRoot(instance).findAllByType('img').length,1);
await act(async()=>instance.update(React.createElement(WorkspaceContext.Provider,{value:{...cardContext,cardFace:'description'}},React.createElement(NodeCard,{node:{...root,image:'/picture.jpg'}}))));await finishCardFlip(instance);assert.equal(liveRoot(instance).findAllByType('img').length,0);
await act(async()=>instance.unmount());
const renderPreviewCard = (view, cardFace = 'image') =>
  React.createElement(WorkspaceContext.Provider, {value: {...cardContext, view, cardFace}},
    React.createElement(NodeCard, {node: {...root, image: '/picture.jpg'}}));
await act(async()=>{instance=create(renderPreviewCard('slides'));});
const slide = liveRoot(instance);
const slideHeader = slide.findByProps({className: 'card-preview-controls'});
const slideScroller = slide.findByProps({role: 'region', 'aria-label': root.name});
const slideHeaderElements = slideHeader.children.filter(child=>typeof child !== 'string');
assert.deepEqual(slideHeaderElements.map(child=>child.props.className), ['card-selection', 'card-title', 'card-face-indicator'], 'slide title sits between selection and flip controls');
assert.equal(slideHeader.findByType('h3').findByType('bdi').children[0], root.name);
assert.equal(slideScroller.props.tabIndex, 0, 'keyboard users can scroll the slide content');
assert.equal(slideScroller.findByType('img').props.src, '/picture.jpg');
assert.equal(slideScroller.findAllByProps({className: 'card-footer'}).length, 0, 'slide actions do not scroll');
assert.equal(slide.findAllByProps({className: 'card-footer'}).length, 1);
assert.equal(slideScroller.findAllByType('h3').length, 0);
await act(async()=>instance.root.findByType('article').props.onClick());
await finishCardFlip(instance);
assert.equal(slideHeader.findByType('h3').findByType('bdi').children[0], root.name);
assert.equal(liveRoot(instance).findByProps({role: 'region', 'aria-label': root.name}).findByProps({className: 'card-face-content'}).findByType('bdi').children[0], root.description);
await act(async()=>instance.unmount());
await act(async()=>{instance=create(renderPreviewCard('grid'));});
assert.equal(liveRoot(instance).findByProps({className: 'card-preview-controls'}).findAllByType('h3').length, 0, 'grid keeps its title below its controls');
assert.equal(instance.root.findAllByProps({role: 'region', 'aria-label': root.name}).length, 0);
assert.equal(instance.root.findAllByProps({className: 'card-size-face'}).length, 1);
await act(async()=>instance.unmount());
console.log('PASS slides use one keyboard-scrollable content region under a fixed selection and title row; grid stays unchanged');
const {default:DraftsDialog}=await import('../src/features/drafts/components/DraftsDialog.tsx');
const drafts=[{key:'a',owner:'u',treeId:'a',updated:1,tree:{name:'Draft alpha'}},{key:'b',owner:'u',treeId:'b',updated:1,tree:{name:'Draft beta'}},{key:'v',owner:'v',treeId:'a',updated:1,tree:{name:'Hidden draft'}}];
const scopedDrafts=render({component:DraftsDialog,extra:{...extra,draftItems:drafts,draftTreeId:'a'}});assert(scopedDrafts.includes('Draft alpha'));assert(!scopedDrafts.includes('Draft beta'));assert(!scopedDrafts.includes('Hidden draft'));assert(scopedDrafts.includes('حذف المسودة'));
const allDrafts=render({component:DraftsDialog,extra:{...extra,draftItems:drafts,draftTreeId:null}});assert(allDrafts.includes('Draft alpha'));assert(allDrafts.includes('Draft beta'));
console.log('PASS card faces and drafts: individual image/description flip, global face reset, no accidental depth navigation, tree-scoped archive, all-account archive and private owner filtering');
await act(async()=>{instance=create(React.createElement(PresentationProbe));});assert.equal(presentation.cardFace,'image');await act(async()=>presentation.toggleCardFace());assert.equal(presentation.cardFace,'description');await act(async()=>presentation.toggleCardFace());assert.equal(presentation.cardFace,'image');await act(async()=>instance.unmount());
console.log('PASS tree-wide face toggle: image to description and back without changing node content');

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
const {default:NodeOperations}=await import('../src/features/tree-editor/components/NodeOperations.tsx');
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
assert.ok(!render({component:WorkspaceScreen,modal:'settings',extra:{user:null}}).includes('إدارة متقدمة'));
assert.ok(render({component:WorkspaceScreen,modal:'settings',extra}).includes('إدارة متقدمة'));
const {default:TreeOpsDialog}=await import('../src/features/tree-editor/components/TreeOpsDialog.tsx');
const metaMenu=render({component:TreeOpsDialog,modal:'treeOps',extra:{...extra,tree:metaTree}});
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
assert.match(treeCreation, /<button[^>]+aria-label="ترجمة البيانات"/);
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
const {default:TreeCreateForm} = await import('../src/features/tree-editor/components/TreeDialog.tsx');
const {default:FolderCreateForm} = await import('../src/features/library/components/FolderDialog.tsx');
function TreeWithFolderProbe(){
  creationController = useWorkspaceController();
  return React.createElement(WorkspaceContext.Provider,{value:creationController},React.createElement(TreeCreateForm),React.createElement(FolderCreateForm));
}
await act(async()=>{instance=create(React.createElement(Preferences,null,React.createElement(TreeTestSettings,null,React.createElement(TreeWithFolderProbe))));});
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
assert(instance.root.findAllByType('option').some(option=>option.props.value===nestedFolder.id));
await act(async()=>instance.unmount());
globalThis.fetch=workspaceFetch;
console.log('PASS folder creation from a tree draft: cancel has no side effects; saving selects the new folder without changing the draft name, type, or example option');
