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
const stemFixture={...desktopContext,types:baseTypes,trees:[{...sample,id:"custom-stem",type:"stem",name:"Custom origin"}]};
const openedStem=[];
const stemRoute=id=>openedStem.push(id);
function StemProbe({compact=false,search=""}) {
  return React.createElement(WorkspaceContext.Provider,{value:{...stemFixture,librarySearch:search}},
    compact?React.createElement(CompactLibrary,{onOpenSystemTree:stemRoute,activeSystemTree:"tests"}):
      React.createElement(LibraryCatalog,{view:"type",onOpenSystemTree:stemRoute,activeSystemTree:"tests"}));
}
await act(async()=>{instance=create(React.createElement(StemProbe));});
const treeButtons=()=>instance.root.findAllByType('button').filter(b=>b.props['data-library-system-tree']);
assert.deepEqual(treeButtons().map(b=>b.props['data-library-system-tree']),systemTreeOptions.map(o=>o.id));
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
