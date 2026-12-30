import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const saved=new Map();
globalThis.localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
globalThis.window={addEventListener(){},removeEventListener(){}};
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {default:LibrarySidebar}=await import('../src/features/library/components/LibrarySidebar.tsx');
const context={$tr:x=>x,trees:[],folders:[],types:[],librarySearch:'',libraryDropProps:()=>({}),libraryDropTarget:null,user:null,sidebar:false};
const renderSidebar=()=>React.createElement(WorkspaceContext.Provider,{value:context},React.createElement(LibrarySidebar));
let instance;await act(async()=>{instance=create(renderSidebar())});
const aside=()=>instance.root.findByType('aside');
assert(!aside().props.className.includes('sidebar-collapsed'));
await act(async()=>instance.root.findByProps({'aria-label':'طي المكتبة'}).props.onClick());
assert(aside().props.className.includes('sidebar-collapsed'));
assert.equal(instance.root.findByProps({'aria-label':'توسيع المكتبة'}).props['aria-expanded'],false);
assert.equal(JSON.parse(saved.get('aghsan-device')).libraryCollapsed,true);
await act(async()=>instance.unmount());await act(async()=>{instance=create(renderSidebar())});
assert(aside().props.className.includes('sidebar-collapsed'),'collapse survives remount');
await act(async()=>instance.root.findByProps({'aria-label':'توسيع المكتبة'}).props.onClick());
assert(!aside().props.className.includes('sidebar-collapsed'));
await act(async()=>instance.unmount());
console.log('PASS library collapse: arrow toggles, accessible state, persistence and expansion');

globalThis.document = {addEventListener(){}, removeEventListener(){}};
const sample = {id:'sample', owner:'someone', folder:null, type:'content', name:'Public test tree', visibility:'public'};
let actionType, treeDraft;
const desktopContext = {...context, protect: () => true, setModal: name => { actionType = name; },
  setNewTree: info => { treeDraft = info; }, newFolder: () => { actionType = 'folder'; }, trees:[sample], typeName: (type) => type.name, openTree(){}, libraryItemDropProps:()=>({}), libraryOrder:{}, libraryDropProps:()=>({}), folderExpanded: new Set()};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:desktopContext},React.createElement(LibrarySidebar,{desktop:true})));});
const originalTreeButton = instance.root.findByProps({className:'new-tree primary'});
const originalFolderButton = instance.root.findByProps({className:'icon-button library-add'});
await act(async()=>instance.root.findByProps({'aria-label':'طي المكتبة'}).props.onClick());
assert.equal(aside().props['data-desktop-compact'],true);
assert.equal(instance.root.findAllByProps({'aria-label':'Public test tree'}).length,0);
const groups = instance.root.findAllByProps({className:'compact-library-group'});
assert.deepEqual(groups.map(group => group.props['aria-label']), ['المكتبة الرئيسية','الرؤية','أنواع الأشجار']);
const libraryButton = () => groups[0].findByProps({className:'compact-library-trigger'});
assert.equal(groups[1].findAllByProps({className:'compact-library-trigger'}).length,3);
assert.equal(groups[2].findAllByProps({className:'compact-library-trigger'}).length,1);
assert.equal(libraryButton().props['aria-expanded'],false);
await act(async()=>libraryButton().props.onClick({currentTarget:{focus(){}}}));
assert.equal(libraryButton().props['aria-expanded'],true);
assert.ok(instance.root.findByProps({'aria-label':'Public test tree'}));
await act(async()=>libraryButton().props.onClick({currentTarget:{focus(){}}}));
assert.equal(instance.root.findAllByProps({'aria-label':'Public test tree'}).length,0);
const sharedButton = groups[1].findAllByProps({className:'compact-library-trigger'}).find(button => button.props['aria-label'] === 'مشتركة');
assert.ok(sharedButton);
await act(async()=>sharedButton.props.onClick({currentTarget:{focus(){}}}));
assert.ok(instance.root.findByProps({'aria-label':'Public test tree'}));
const typeButton = groups[2].findByProps({className:'compact-library-trigger'});
await act(async()=>typeButton.props.onClick({currentTarget:{focus(){}}}));
assert.equal(sharedButton.props['aria-expanded'],false);
assert.ok(instance.root.findByProps({'aria-label':'Public test tree'}));
const originalTop = instance.root.findByProps({className:'sidebar-top ui-fixed-region'});
assert.equal(originalTop.findByProps({className:'new-tree primary'}),originalTreeButton);
assert.equal(originalTop.findByProps({className:'icon-button library-add'}),originalFolderButton);
await act(async()=>originalTreeButton.props.onClick());
assert.equal(actionType,'tree');
assert.deepEqual(treeDraft,{name:'',type:'content',folder:''});
await act(async()=>originalFolderButton.props.onClick());
assert.equal(actionType,'folder');
await act(async()=>instance.unmount());
console.log('PASS desktop folded library exposes group buttons and mounts tree rows only inside an opened group');

const {useWorkspaceNavigation} = await import('../src/workspace/navigation/useWorkspaceNavigation.ts');
const drawerChanges=[];
let navigation;
function AdvancedNavigationProbe(){
  navigation=useWorkspaceNavigation({
    busy:false, dirty:true, user:{id:'local-user'}, protect:()=>true,
    setSidebar:value=>drawerChanges.push(value),
    run:()=>{throw Error('dirty navigation must wait for the user');},
  });
  return null;
}
await act(async()=>{instance=create(React.createElement(AdvancedNavigationProbe));});
await act(async()=>navigation.openMetaTree());
assert.deepEqual(drawerChanges,[false],'close an open drawer before entering the advanced library');
assert.equal(navigation.leaveOpen,true,'keep the unsaved-changes guard');
await act(async()=>navigation.cancelLeave());
assert.equal(navigation.leaveOpen,false);
await act(async()=>instance.unmount());
console.log('PASS advanced library navigation closes the mobile drawer before the unsaved-changes guard');
const {metaTreeId}=await import('../src/domain/meta/meta-tree.ts');
const meta={id:metaTreeId('owner'),owner:'owner'};
let setDirty, activeTree, homeCount=0;
const draftPrompts=[], storedDrafts=[], fetchPaths=[];
globalThis.fetch=async path=>{
  fetchPaths.push(path);
  return {ok:true,json:async()=>meta};
};
function LibraryHomeProbe(){
  const [tree,setTree]=React.useState(sample);
  const [dirty,changeDirty]=React.useState(false);
  activeTree=tree;setDirty=changeDirty;
  navigation=useWorkspaceNavigation({
    tree, user:{id:'owner'},owned:true,busy:false,dirty,protect:()=>true,
    save:async()=>true,run:async work=>{try{await work();return true;}catch{return false;}},
    drafts:{promptForDraft:async id=>{draftPrompts.push(id);},persistSnapshot:async(_,snapshot)=>{storedDrafts.push(snapshot.id);}},
    setTree,setDirty,setError(){},setPast(){},setFuture(){},setSidebar(){},setMultiIds(){},setModal(){},clearFilters(){},
    onHome:()=>{homeCount++;},
  });
  return null;
}
await act(async()=>{instance=create(React.createElement(LibraryHomeProbe));});
await act(async()=>navigation.openMetaTree());
assert.equal(activeTree.id,meta.id);
await act(async()=>setDirty(true));
await act(async()=>navigation.goHome());
assert(navigation.leaveOpen);assert.equal(homeCount,0);assert.equal(activeTree.id,meta.id);
await act(async()=>navigation.cancelLeave());
assert.equal(activeTree.id,meta.id,'cancel preserves the active library tree');
await act(async()=>navigation.goHome());
await act(async()=>navigation.resolveLeave('draft'));
assert.deepEqual(storedDrafts,[meta.id]);
assert.equal(activeTree,null);
assert.deepEqual(fetchPaths,['/api/meta']);
assert.deepEqual(draftPrompts,[meta.id]);
assert.equal(homeCount,1);
await act(async()=>instance.unmount());
console.log('PASS advanced library uses standard Home navigation and preserves the unsaved-changes guard');
// Tree-history traversal uses the same real leave decision. A cancel neither
// fetches nor changes the current tree; a draft is persisted before returning.
fetchPaths.length=0;storedDrafts.length=0;draftPrompts.length=0;
await act(async()=>{instance=create(React.createElement(LibraryHomeProbe));});
await act(async()=>setDirty(true));
let historyResult;
await act(async()=>{historyResult=navigation.openHistoryTree(meta.id);});
assert(navigation.leaveOpen);assert.equal(fetchPaths.length,0);
await act(async()=>navigation.cancelLeave());assert.equal(await historyResult,'cancelled');
assert.equal(activeTree.id,sample.id);
await act(async()=>{historyResult=navigation.openHistoryTree(meta.id);});
await act(async()=>navigation.resolveLeave('draft'));
assert.equal(await historyResult,'opened');assert.equal(activeTree.id,meta.id);
assert.deepEqual(storedDrafts,[sample.id]);assert.deepEqual(fetchPaths,['/api/meta']);
await act(async()=>instance.unmount());
console.log('PASS Back uses actual dirty-navigation cancel and draft confirmation');


const {TransientSettings} = await import('../src/features/preferences/settings-store.tsx');
const {useShowArchivedLibrary} = await import('../src/features/library/hooks/useShowArchivedLibrary.ts');
function ArchiveToggleProbe(){
  const {showArchived,setShowArchived}=useShowArchivedLibrary();
  return React.createElement('button',{'aria-label':'Show archived','aria-pressed':showArchived,onClick:()=>setShowArchived(value=>!value)});
}
const {default:LibraryCatalog} = await import('../src/features/library/components/LibraryCatalog.tsx');
const {default:CompactLibrary}=await import('../src/features/library/components/CompactLibrary.tsx');
const {baseTypes}=await import('../src/domain/trees/model.ts');
const {systemTreeOptions}=await import('../src/features/app-management/system-tree-options.ts');
const stemFixture={...desktopContext,user:{id:"u",role:"user",must_change:0},types:baseTypes,trees:[{...sample,id:"custom-stem",type:"stem",name:"Custom origin"}]};
const openedStem=[];
const stemRoute=id=>openedStem.push(id);
function StemProbe({compact=false,search="", user=stemFixture.user}) {
  return React.createElement(WorkspaceContext.Provider,{value:{...stemFixture,user,librarySearch:search}},
    compact?React.createElement(CompactLibrary,{onOpenSystemTree:stemRoute,activeSystemTree:"tests"}):
      React.createElement(LibraryCatalog,{view:"type",onOpenSystemTree:stemRoute,activeSystemTree:"tests"}));
}
await act(async()=>{instance=create(React.createElement(StemProbe));});
const treeButtons=()=>instance.root.findAllByType('button').filter(b=>b.props['data-library-system-tree']);
assert.deepEqual(treeButtons().map(b=>b.props['data-library-system-tree']),systemTreeOptions.filter(o=>o.id!=="code"&&o.id!=="users").map(o=>o.id));
for (const user of [null,{id:"u",role:"user",must_change:0},{id:"a",role:"admin",must_change:1},{id:"a",role:"admin",must_change:0}]) {
  await act(async()=>instance.update(React.createElement(StemProbe,{user})));
  assert.equal(treeButtons().some(b=>b.props['data-library-system-tree']==="code"),user?.role==="admin"&&!user.must_change);
  assert.equal(treeButtons().some(b=>b.props['data-library-system-tree']==="permissions"),!!user&&!user.must_change);
}
await act(async()=>instance.update(React.createElement(StemProbe)));
assert.ok(instance.root.findByProps({'aria-label':'Custom origin'}));
assert.equal(treeButtons().find(b=>b.props['data-library-system-tree']==='tests').props['aria-current'],'page');
await act(async()=>treeButtons().find(b=>b.props['data-library-system-tree']==='properties').props.onClick());
assert.deepEqual(openedStem,['properties']);
await act(async()=>instance.update(React.createElement(StemProbe,{search:systemTreeOptions.find(o=>o.id==='tests').label})));
assert.deepEqual(treeButtons().map(b=>b.props['data-library-system-tree']),['tests']);
await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(StemProbe,{compact:true}));});
const originButton=instance.root.findAllByType('button').find(b=>b.props['className']==='compact-library-trigger'&&b.props['aria-label']==='الأصول');
assert.ok(originButton);
assert.equal(treeButtons().length,0);
await act(async()=>originButton.props.onClick({currentTarget:{focus(){}}}));
assert.equal(treeButtons().length,6);
await act(async()=>treeButtons().find(b=>b.props['data-library-system-tree']==='interface').props.onClick());
assert.deepEqual(openedStem,['properties','interface']);
await act(async()=>instance.unmount());
console.log('PASS origin trees use one type group and safe destination routing in the normal and compact library');

const archiveFixture = {
  ...desktopContext, user:{id:'local-user', role:'user'}, folderExpanded:new Set(['archived-folder']),
  folders:[{id:'archived-folder',parent:null,name:'Hidden folder',sort_order:0,color:'#73dcc5',archived:1}],
  trees:[{id:'nested',name:'Inside archive',owner:'local-user',type:'content',visibility:'private',folder:'archived-folder'},
    {id:'active',name:'Active tree',owner:'local-user',type:'content',visibility:'private',folder:null}],
  typeName: type=>type.name,
};
function ArchiveDisplayProbe(){
  return React.createElement(TransientSettings,{owner:'local-user'},
    React.createElement(WorkspaceContext.Provider,{value:archiveFixture},
      React.createElement(ArchiveToggleProbe), React.createElement(LibraryCatalog,{view:'folders',browse:true}),
      React.createElement(LibraryCatalog,{view:'visibility',browse:true})));
}
await act(async()=>{instance=create(React.createElement(ArchiveDisplayProbe));});
const itemsWithName=name=>instance.root.findAllByType('button').filter(item=>item.props['aria-label']===name);
assert.equal(itemsWithName('Hidden folder').length,0);
assert.equal(itemsWithName('Inside archive').length,0);
assert.equal(itemsWithName('Active tree').length,2);
const archiveToggle=()=>itemsWithName('Show archived')[0];
await act(async()=>archiveToggle().props.onClick());
assert.equal(archiveToggle().props['aria-pressed'],true);
assert.equal(itemsWithName('Hidden folder').length,1);
assert.equal(itemsWithName('Inside archive').length,2);
await act(async()=>archiveToggle().props.onClick());
assert.equal(itemsWithName('Inside archive').length,0);
await act(async()=>instance.unmount());
console.log('PASS Show archived toggles nested contents in both folder and grouped views');

const {default:ArchivedTreesDialog}=await import('../src/features/library/components/ArchivedTreesDialog.tsx');
const archiveActions=[];
const archiveDialogContext={
  ...archiveFixture, busy:false, run:async callback=>callback(),
  folderRequest:async details=>archiveActions.push(details),
  trees:[...archiveFixture.trees,
    {id:'direct',name:'Direct archive',owner:'local-user',type:'content',visibility:'private',folder:null,archived:1},
    {id:'foreign',name:'Foreign private',owner:'someone-else',type:'content',visibility:'private',folder:'archived-folder'}],
};
function ArchiveDialogProbe(){
  return React.createElement(TransientSettings,{owner:'local-user'},
    React.createElement(WorkspaceContext.Provider,{value:archiveDialogContext},
      React.createElement(ArchivedTreesDialog,{onOpen:id=>archiveActions.push(id)}),
      React.createElement(LibraryCatalog,{view:'visibility',browse:true})));
}
await act(async()=>{instance=create(React.createElement(ArchiveDialogProbe));});
const treeList=()=>instance.root.findByProps({className:'archived-trees-list'});
assert.equal(treeList().findAllByType('li').length,2,'include directly and folder-archived trees only');
assert.equal(itemsWithName('Foreign private').length,0);
const restore=treeList().findAllByType('button').find(btn=>btn.props['aria-label']?.includes('Direct archive'));
assert.ok(restore);
assert.equal(treeList().findAllByType('button').filter(btn=>btn.props['aria-label']?.includes('Inside archive')).length,0,'no direct restore for inherited archive state');
await act(async()=>restore.props.onClick());
assert.deepEqual(archiveActions[0],{action:'archiveLibraryItem',kind:'tree',id:'direct',archived:false});
const openButton=treeList().findAllByType('button').find(btn=>btn.findAllByType('bdi').some(title=>title.props.children==='Inside archive'));
await act(async()=>openButton.props.onClick());
assert.equal(archiveActions[1],'nested');
const showInSidebar=()=>instance.root.findByProps({type:'checkbox'});
assert.equal(itemsWithName('Inside archive').length,0,'show-in-sidebar remains off while viewing Archive');
await act(async()=>showInSidebar().props.onChange({currentTarget:{checked:true}}));
assert.equal(itemsWithName('Inside archive').length,1,'dialog switch reveals items in the normal library');
await act(async()=>instance.root.findAllByType('input').find(input=>typeof input.props.placeholder==='string').props.onChange({target:{value:'not-present'}}));
assert.equal(instance.root.findAllByProps({className:'archived-trees-list'}).length,0);
await act(async()=>instance.unmount());
console.log('PASS Archive dialog opens direct and inherited trees, scopes restore, and independently toggles the sidebar');

{
const { default: LibrarySearch } = await import('../src/features/library/components/LibrarySearch.tsx');
let search; let clearFocus = false; let searchField;
await act(async () => {
  searchField = create(React.createElement(LibrarySearch, {
    value: 'Deutsch', t: s => s, onValueChange: value => { search = value; },
  }), { createNodeMock: element => element.type === 'input' ? { focus: () => { clearFocus = true; } } : null });
});
assert.equal(searchField.root.findByType('input').props.value, 'Deutsch');
await act(async () => searchField.root.findByType('input').props.onChange({ target: { value: 'عربي' } }));
assert.equal(search, 'عربي');
await act(async () => searchField.root.findByType('button').props.onClick());
assert.equal(search, '');
assert.equal(clearFocus, true);
await act(async () => searchField.unmount());

const { canBrowseLibraryTree, selectLibraryTrees } = await import('../src/domain/library/library-tree-selection.ts');
const activeTree = { owner: 'owner', visibility: 'private', name: 'Root', folder: null,
  localizedName: { source: 'Root', variants: { ar: 'الجذر' } } };
const directArchive = { ...activeTree, archived: 1 };
const inheritedArchive = { ...activeTree, visibility: 'public', owner: 'another', folder: 'archived-folder' };
const inaccessibleTree = { ...directArchive, owner: 'another' };
const entries = [activeTree, directArchive, inheritedArchive, inaccessibleTree];
const scope = tree => canBrowseLibraryTree(tree, 'owner');
const folders = new Set(['archived-folder']);
assert.deepEqual(selectLibraryTrees(entries, { scope, language: 'ar', search: 'الجذر', archive: { mode: 'archived', folders } }), [directArchive, inheritedArchive]);
assert.deepEqual(selectLibraryTrees(entries, { scope, language: 'ar', search: 'ROOT', archive: { mode: 'active', folders } }), [activeTree]);
assert.deepEqual(selectLibraryTrees(entries, { scope, language: 'ar', search: '', archive: { mode: 'active' } }), [activeTree, inheritedArchive]);
console.log('PASS controlled library search, title matching and direct/inherited archive scopes');
}

const {messages}=await import('../src/shared/i18n/translations.ts');
const originalRefreshTree={...sample,nodes:[{id:"kept"},{id:"removed"}]};
const freshRefreshTree={...originalRefreshTree,version:2,nodes:[{id:"kept"},{id:"new"}]};
let activeRefreshTree,changeRefreshDirty,selectedRefreshIds,refreshError,refreshFailed=false,guardEnabled=true;
const refreshCalls=[],navigationResets=[];
globalThis.fetch=async path=>{
  refreshCalls.push(path);
  return {ok:!refreshFailed,json:async()=>refreshFailed?{error:"fetch failed"}:freshRefreshTree};
};
function RefreshProbe(){
  const [tree,setTree]=React.useState(originalRefreshTree);
  const [dirty,setDirty]=React.useState(false);
  const [selection,setSelection]=React.useState(new Set(["kept","removed"]));
  activeRefreshTree=tree;changeRefreshDirty=setDirty;selectedRefreshIds=selection;
  navigation=useWorkspaceNavigation({
    tree,user:{id:"owner"},owned:true,busy:false,dirty,protect:()=>true,
    directEntryLeaveGuard:{current:guardEnabled ? ()=>true : null},
    run:async work=>{try{await work();return true;}catch(error){refreshError=error.message;return false;}},
    drafts:{promptForDraft:async()=>navigationResets.push("draft")},
    setTree,setDirty,setError:message=>{refreshError=message;},setPast(){},setFuture(){},
    setSidebar:()=>navigationResets.push("sidebar"),setMultiIds:setSelection,
    setModal(){},clearFilters:()=>navigationResets.push("filters"),
  });
  return null;
}
await act(async()=>{instance=create(React.createElement(RefreshProbe));});
await act(async()=>changeRefreshDirty(true));
await act(async()=>navigation.refreshCurrentTree());
assert.equal(refreshError,messages.refreshRequiresSave);
assert.equal(refreshCalls.length,0);
assert.equal(activeRefreshTree,originalRefreshTree);
await act(async()=>changeRefreshDirty(false));
await act(async()=>navigation.refreshCurrentTree());
assert.equal(refreshCalls.length,0);
assert.equal(refreshError,messages.directEntryCompleteBeforeLeaving);
guardEnabled=false;
await act(async()=>instance.update(React.createElement(RefreshProbe)));
refreshFailed=true;
await act(async()=>navigation.refreshCurrentTree());
assert.equal(activeRefreshTree,originalRefreshTree);
assert.equal(refreshError,"fetch failed");
refreshFailed=false;
await act(async()=>navigation.refreshCurrentTree());
assert.equal(activeRefreshTree.version,2);
assert.deepEqual([...selectedRefreshIds],["kept"]);
assert.deepEqual(refreshCalls,["/api/trees?id=sample","/api/trees?id=sample"]);
assert.deepEqual(navigationResets,[]);
await act(async()=>instance.unmount());
console.log("PASS clicking the current tree refreshes only saved data, preserving view and valid selection without discarding unsaved changes");

// A real sidebar refresh must fetch only the catalog, not reopen the selected tree
// or reload presentation preferences. Test the wired button and library hook together.
{
  const {useWorkspaceLibrary}=await import('../src/features/library/useWorkspaceLibrary.ts');
  const owner={id:'owner',role:'user',email:'owner@example.test',must_change:0};
  const item={...sample,id:'original',owner:'owner',visibility:'private'};
  const expandedFolder={id:'f',parent:null,name:'Folder',sort_order:0,color:'#73dcc5'};
  const currentTree={...item,nodes:[{id:'draft-node',name:'Unsaved text'}]};
  const initialCatalog={user:owner,trees:[item],folders:[expandedFolder],libraryOrder:{original:0},folderRevision:1,types:baseTypes};
  const laterCatalog={...initialCatalog,trees:[item,{...item,id:'new',name:'New tree',folder:'f'}],folderRevision:2};
  let catalog=initialCatalog, pendingResponse=null, failed=false, library, editorTree, draftDirty, view, selection;
  const requests=[], preferenceLoads=[], notices=[], errors=[];
  globalThis.fetch=async (path,options)=>{
    if(path!=='/api/workspace') return {ok:true,json:async()=>({users:[],notices:[]})};
    requests.push([path,options.method]);
    if(pendingResponse) await pendingResponse.promise;
    return {ok:!failed,json:async()=>failed?{error:'Refresh failed'}:catalog};
  };
  function ActualLibraryRefreshProbe(){
    const [user,setUser]=React.useState(owner);
    const [tree,setTree]=React.useState(currentTree);
    const [dirty]=React.useState(true);
    const [columns]=React.useState({color:'green',alignment:'end'});
    const [selected]=React.useState(new Set(['draft-node']));
    const latestTree=React.useRef(tree);
    editorTree=tree;draftDirty=dirty;view=columns;selection=selected;
    library=useWorkspaceLibrary({user,setUser,latestTree,setTree,busy:false,
      loadPreferences:async id=>{preferenceLoads.push(id)},modal:null,setModal(){},openChildModal(){},
      protect:()=>true,run:async work=>{try{await work();return true;}catch(error){errors.push(error.message);return false;}},
      setError:message=>errors.push(message),setNotice:message=>notices.push(message)});
    return React.createElement(WorkspaceContext.Provider,{value:{...desktopContext,...library,user,tree,busy:false,sidebar:true,setSidebar(){},goHome(){}}},
      React.createElement(LibrarySidebar,{desktop:true}));
  }
  await act(async()=>{instance=create(React.createElement(TransientSettings,{owner:'owner'},React.createElement(ActualLibraryRefreshProbe)))});
  assert.deepEqual(requests,[['/api/workspace','GET']]);
  assert.deepEqual(preferenceLoads,['owner']);
  await act(async()=>{library.setFolderExpanded(new Set(['f']));library.setLibrarySearch('tree');});
  const refresh=()=>instance.root.findByProps({'aria-label':messages.refreshLibraries});
  const header=instance.root.findByProps({className:'sidebar-header-actions'});
  assert.equal(header.findByProps({className:'icon-button library-refresh'}),refresh());
  assert.ok(header.findByProps({className:'icon-button sidebar-collapse-toggle'}));
  assert.ok(header.findByProps({className:'mobile-only icon-button sidebar-close'}));
  assert.equal(refresh().props.disabled,false);
  catalog=laterCatalog;
  let release;
  pendingResponse={promise:new Promise(resolve=>{release=resolve;})};
  const click=refresh().props.onClick;
  await act(async()=>{click();click()});
  assert.equal(refresh().props.disabled,true);
  assert.equal(refresh().props['aria-busy'],true);
  assert.deepEqual(library.trees,[item],'leave prior catalog visible while loading');
  await act(async()=>{release();pendingResponse=null});
  assert.equal(refresh().props.disabled,false);
  assert.equal(library.folderRevision,2);
  assert.deepEqual(library.trees,laterCatalog.trees);
  assert.deepEqual([...library.folderExpanded],['f']);
  assert.equal(library.librarySearch,'tree');
  assert.equal(editorTree,currentTree);
  assert.equal(draftDirty,true);
  assert.deepEqual(view,{color:'green',alignment:'end'});
  assert.deepEqual([...selection],['draft-node']);
  assert.deepEqual(preferenceLoads,['owner'],'do not reload or reset visual preferences');
  assert.deepEqual(requests,[['/api/workspace','GET'],['/api/workspace','GET']]);
  assert.deepEqual(notices,[messages.librariesRefreshed]);
  failed=true;
  await act(async()=>refresh().props.onClick());
  assert.deepEqual(library.trees,laterCatalog.trees);
  assert.equal(editorTree,currentTree);
  assert.equal(refresh().props.disabled,false);
  assert.deepEqual(errors,['Refresh failed']);
  await act(async()=>instance.unmount());
  console.log('PASS library refresh: shared header controls, one catalog request, preserved editor/formatting and folder state, retryable failures');
}
