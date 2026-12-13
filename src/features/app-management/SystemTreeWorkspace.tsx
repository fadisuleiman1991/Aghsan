"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Ellipsis, FileText, IndentDecrease, IndentIncrease, Pencil } from "lucide-react";
import { WorkspaceContext, useWorkspace, type WorkspaceController } from "../../workspace/context";
import { useDesktopWorkspace } from "../../workspace/hooks/useDesktopWorkspace";
import { useTouchPickup } from "../../shared/ui/hooks/useTouchPickup";
import { useSpatialFocus, workspaceFocusOrder } from "../../shared/ui/spatial-focus";
import { filterActive } from "../../domain/filtering/filtering";
import { messages as m } from "../../shared/i18n/translations";
import { baseTypes, children, type Node } from "../../domain/trees/model";
import { usePreferences } from "../preferences/preferences";
import { useSavedState } from "../preferences/settings-store";
import type { MotionMode } from "../../shared/motion/motion";
import type { LibraryView } from "../library/library-view";
import { NodeTypeProvider } from "../tree-editor/components/NodeTypeProvider";
import Breadcrumb from "../tree-editor/components/Breadcrumb";
import TreeCanvas from "../tree-editor/components/TreeCanvas";
import TreeHeading from "../tree-editor/components/TreeHeading";
import TreeFullscreen from "../tree-editor/components/TreeFullscreen";
import CardFacesEditor, { cardFaceKeyboardGroups } from "../tree-editor/components/CardFacesEditor";
import CardFacesInfo from "../tree-editor/components/CardFacesInfo";
import WorkspaceHeader from "../../workspace/components/WorkspaceHeader";
import DesktopApplicationMenu, { type DesktopApplicationRoutes } from "../../workspace/components/DesktopApplicationMenu";
import type { ReactNode, RefObject } from "react";
import WorkspaceToolbar from "../../workspace/components/WorkspaceToolbar";
import { isShortcutTextControl } from "../tree-editor/editor-shortcuts";
import { useTreePresentation } from "../tree-editor/hooks/useTreePresentation";
import { useViewFormatting } from "../tree-editor/hooks/useViewFormatting";
import { makeSystemTree, knownSystemCodePath, type Binding, type SystemTreeKind } from "./system-tree-model";
import { systemGlyphs } from "./system-glyphs";
import { SystemNodeContext } from "./SystemNodeContext";
import { useInterfaceLayoutEditor } from "./useInterfaceLayoutEditor";
import { interfaceItemHidden, primaryUtilityNode, secondaryUtilityNode } from "./interface-layout";
import SystemLayoutActions from "./SystemLayoutActions";
import Dialog from "../../shared/ui/Dialog";
import ActionButton from "../../shared/ui/ActionButton";
import ConfirmationContent from "../../shared/ui/ConfirmationContent";
import type { DropZone } from "../tree-editor/drop-zone";
import SystemNodeEditor from "./SystemNodeEditor";
import CodeFileDialog from "./CodeFileDialog";
import InterfacePositionsDialog from "./InterfacePositionsDialog";
import InterfaceCapabilityFilter, { InterfaceCapabilityButton } from "./InterfaceCapabilityFilter";
import { assignCapabilityFilters, isCapabilityColumn, selectedCapabilities } from "./interface-capabilities";

export default function SystemTreeWorkspace({ kind, onExit, application, navigationGuard, librarySidebar }: {
  kind: SystemTreeKind; onExit: () => void;
  application?: DesktopApplicationRoutes;
  librarySidebar: ReactNode;
  navigationGuard?: RefObject<((action: () => void) => void) | null>;
}) {
  // Read only the account identity; never inherit the real editor's mutation callbacks.
  const { user, setNotice, updateApplication, busy, leaving, sidebar, setSidebar } = useWorkspace();
  const { activeLanguage, theme, setTheme, t } = usePreferences();
  const canReadSource=user?.role==="admin"&&!user.must_change;
  const [motion]=useSavedState<MotionMode>("account:motion","auto");
  const [library]=useSavedState<LibraryView>("account:library","folders");
  const desktop=useDesktopWorkspace();
  const interfaceMode=kind==="interface";
  const editLayout=kind!=="code";
  const layout=useInterfaceLayoutEditor(editLayout,desktop?"desktop":"compact",kind==="operations"?"operations":"interface");
  const config=layout.layout;
  const [options,setOptions]=useState<string|null>(null);
  const [leave,setLeave]=useState(false);
  const pendingNavigation = useRef<(() => void) | null>(null);
  function leaveFor(action: () => void) {
    if (!layout.dirty) { action(); return; }
    pendingNavigation.current = action;
    setLeave(true);
  }
  function cancelNavigation() {
    pendingNavigation.current = null;
    setLeave(false);
  }
  function finishNavigation() {
    const action = pendingNavigation.current;
    cancelNavigation();
    action?.();
  }
  useEffect(() => {
    if (!navigationGuard) return;
    navigationGuard.current = leaveFor;
    return () => { navigationGuard.current = null; };
  }, [navigationGuard, layout.dirty]);
  const [newCatalog,setNewCatalog]=useState(false);
  useEffect(()=>{
    // This view mounts on every open. Compare with the deployed release instead
    // of silently swapping the current tree under unsaved layout changes.
    const request=new AbortController();
    const local=process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID || "development";
    void fetch("/api/release",{cache:"no-store",signal:request.signal}).then(async response=>{
      if(!response.ok)return;
      const data:unknown=await response.json();
      const version=data && typeof data==="object" && "version" in data ? data.version : undefined;
      if(!request.signal.aborted) setNewCatalog(typeof version==="string" && !!version && version!==local);
    }).catch(()=>{});
    return ()=>request.abort();
  },[kind]);
  const {tree,entries,sourceReview}=useMemo(()=>makeSystemTree(kind,t,{...config,shortcuts:layout.shortcuts},{
    theme:t(m[theme]), locale:activeLanguage,
    motion:t(m[motion==="off"?"turnAnimationsOff":"automatic"]),library:t(m[library]),
  }, canReadSource, layout.size, activeLanguage),[kind,t,config,theme,activeLanguage,motion,library,canReadSource,layout.size,layout.shortcuts]);
  const presentation=useTreePresentation(tree,baseTypes,user?.id??null,interfaceMode?isCapabilityColumn:undefined);
  const capabilities=selectedCapabilities(presentation.filters);
  const [capabilityFilterOpen,setCapabilityFilterOpen]=useState(false);
  const formatting=useViewFormatting(tree.id);
  const root=useRef<HTMLDivElement|null>(null);
  useEffect(()=>{root.current?.querySelector<HTMLElement>(".workspace-app-logo")?.focus({preventScroll:true});},[]);
  useSpatialFocus(root,workspaceFocusOrder);
  const [editing,setEditing]=useState<string|null>(null);
  const [editingShortcut,setEditingShortcut]=useState(false);
  const [file,setFile]=useState<string|null>(null);
  const [applied,setApplied]=useState("");
  const [positionsOpen,setPositionsOpen]=useState(false);
  const [cardFacesOpen,setCardFacesOpen]=useState(false);
  const [desktopInspectorCollapsed,setDesktopInspectorCollapsed]=useState(false);
  const [gridColumns,setGridColumns]=useState(0);
  const [autoGridColumns,setAutoGridColumns]=useState<number|undefined>(1);
  const [showProps,setShowProps]=useState(true);
  const current=tree.nodes.find(node=>node.id===presentation.selected)??null;
  const entry=current?entries.get(current.id):undefined;
  const editNode=tree.nodes.find(node=>node.id===editing);
  const editEntry=editNode?entries.get(editNode.id):undefined;
  const editBinding:Binding|undefined = editingShortcut&&editEntry?.shortcutCommand
    ? {kind:"shortcut",id:editEntry.shortcutCommand} : editEntry?.binding;
  const optionsNode=tree.nodes.find(node=>node.id===options);
  const optionsEntry=optionsNode?entries.get(optionsNode.id):undefined;
  function showDestination(id:string) {
    const destination=tree.nodes.find(node=>node.id===id);
    const expand=destination?.kind==="category"?id:destination?.parentId;
    if(expand) presentation.setExpanded(current=>new Set([...current,expand,...(interfaceMode?["group-selection"]:[])]));
  }
  const narrowedByOtherFilters=Object.entries(presentation.filters).some(([key,rule])=>!isCapabilityColumn(key)&&filterActive(rule));
  const canDragLayout=!presentation.searchActive&&!presentation.sort&&!narrowedByOtherFilters&&
    !presentation.favoritesOnly&&presentation.view!=="slides";
  useEffect(()=>{
    layout.dragDisplay.current={nodes:tree.nodes,expanded:presentation.expanded,view:presentation.view,toggle:presentation.toggle,t};
  },[layout.dragDisplay,tree.nodes,presentation.expanded,presentation.view,presentation.toggle,t]);
  useTouchPickup(layout.dragContext.canvasRef,editLayout&&canDragLayout,"",{
    ...layout.touchDrag,
    end(point){layout.touchDrag.end(point,showDestination);},
  },layout.suppressClick,{allowStart:layout.allowTouchDrag});
  function applyMove(id:string,zone:DropZone) {
    if(optionsNode&&layout.stageMove(layout.targets(optionsNode.id),id,zone))showDestination(id);
    setOptions(null);
  }
  function branchActions(id:string) {
    if(!editLayout||presentation.favoritesOnly)return null;
    return <span className="system-branch-actions">
      {(["indent","outdent"] as const).map(action=>{
        const target=layout.step(id,action,tree.nodes);
        const Icon=action==="indent"?IndentIncrease:IndentDecrease;
        return target&&<button type="button" className="icon-button" key={action} aria-label={t(m[action])}
          title={t(m[action])} onClick={event=>{
            event.stopPropagation();
            if(layout.stageMove(layout.targets(id),target.id,target.zone))showDestination(target.id);
          }}><Icon size={16} aria-hidden="true"/></button>;
      })}
    </span>;
  }
  function closeOptions(){setOptions(null);}
  function saveLayout(){
    const saved=layout.save();
    if(saved){setApplied(m.systemLayoutSaved);setNotice(m.systemLayoutSaved);}
    return saved;
  }
  function openFile(path:string){
    if(canReadSource&&knownSystemCodePath(path))setFile(path);
  }
  function activate(node:Node){
    const definition=entries.get(node.id);
    if(editLayout&&layout.movable(node.id))setOptions(node.id);
    else if(interfaceMode&&definition?.shortcutCommand)setOptions(node.id);
    else if(definition?.binding){setEditingShortcut(false);setEditing(node.id);}
    else if(definition?.path)openFile(definition.path);
  }
  function dispatchNodeAction(id: string) {
    const node=tree.nodes.find(node=>node.id===id);
    if (!node) return;
    presentation.setSelected(id);
    if(editLayout)setOptions(node.id);
    else activate(node);
  }
  const workspace={
    ...presentation,...formatting,tree,user,current,types:baseTypes,activeType:baseTypes[0],$tr:t,
    owned:false,busy:false,dirty:editLayout&&layout.dirty,trees:[],theme,setTheme,
    sidebar,setSidebar,openCardFaces:()=>setCardFacesOpen(true),
    goHome:()=>leaveFor(onExit),
    layoutHistory:editLayout ? {canSave:layout.canSave,canUndo:layout.canUndo,canRedo:layout.canRedo,
      save:saveLayout,undo:layout.undo,redo:layout.redo} : undefined,gridColumns,setGridColumns,autoGridColumns,setAutoGridColumns,
    ...layout.dragContext,
    drop:(...args:Parameters<typeof layout.dragContext.drop>)=>{
      const next=layout.dragContext.drop(...args);
      if(next&&args[1]?.id)showDestination(args[1].id);
    },
    clipboard:null,clipboardIds:layout.dragContext.multiIds,ops:options,modal:editing||file||(cardFacesOpen?"cardFaces":capabilityFilterOpen?"interfaceCapabilities":positionsOpen?"interfacePositions":leave?"interfaceLeave":null),
    inspectorSize:25,desktopInspectorCollapsed,setDesktopInspectorCollapsed,
    showProps,setShowProps,toggleBranchForNode:presentation.toggle,toggleFavoriteForNode:presentation.toggleFavorite,
    editNode:activate,depth:(node:Node)=>children(tree.nodes,node.id).length?presentation.depth(node):activate(node),
    openNodeOperation:dispatchNodeAction,openCardOperations:dispatchNodeAction,
    setOps: value=>{if(typeof value==="string")dispatchNodeAction(value);},
  } satisfies Partial<WorkspaceController>;
  const inspectorActions = <>
    {current && presentation.view==="slides" && branchActions(current.id)}
    {entry?.path && canReadSource && <button className="icon-button" type="button"
      title={t(m.systemOpenFile)} aria-label={t(m.systemOpenFile)}
      onClick={()=>openFile(entry.path!)}><FileText size={17} aria-hidden="true" /></button>}
    {(entry?.binding || entry?.shortcutCommand) && <button className="icon-button" type="button"
      title={t(m.systemNodeSettings)} aria-label={t(m.systemNodeSettings)}
      onClick={()=>activate(current!)}><Pencil size={16} aria-hidden="true" /></button>}
  </>;
  return <WorkspaceContext.Provider value={workspace as unknown as WorkspaceController}>
    <SystemNodeContext.Provider value={{iconFor:id=>systemGlyphs[entries.get(id)?.glyph??""],activate,openFile:canReadSource?openFile:undefined,
      movable:editLayout?layout.movable:undefined,canDragLayout:editLayout&&canDragLayout,branchActions,hidden:interfaceMode?id=>interfaceItemHidden(config,id,layout.size):undefined}}>
      <NodeTypeProvider>
        <div className="app-shell system-tree-shell" data-desktop-workspace={desktop||undefined}
          data-system-tree={kind} ref={root}
          onPointerDownCapture={editLayout?event=>layout.pointerDown(event,
            canDragLayout,showDestination):undefined}
          onClickCapture={editLayout?layout.ignoreClick:undefined}
          onKeyDown={event=>{
            if(event.key!=="F2"||!current||editing||file||options||positionsOpen||cardFacesOpen||capabilityFilterOpen||event.defaultPrevented||isShortcutTextControl(event.target as Element))return;
            if(layout.movable(current.id)||entry?.binding||entry?.shortcutCommand||(entry?.path&&canReadSource)){event.preventDefault();activate(current);}
          }}>
          {librarySidebar}
          <main className="workspace">
            <WorkspaceHeader system />
            {desktop && <DesktopApplicationMenu application={application} system onCardFaces={() => setCardFacesOpen(true)}
              onLayoutOptions={interfaceMode ? () => setPositionsOpen(true) : undefined} />}
            <TreeFullscreen shortcuts={editLayout}>{control => <>
              <TreeHeading desktop={desktop} system />
              <WorkspaceToolbar desktop={desktop} fullscreenControl={control} readOnlySystem layoutOptions={
                interfaceMode&&<>
                <InterfaceCapabilityButton count={capabilities.length} onClick={()=>setCapabilityFilterOpen(true)} t={t}/>
                <button type="button" className="button tree-operations-action"
                  aria-haspopup="dialog" aria-label={t(m.systemEditPositions)} title={t(m.systemEditPositions)}
                  onClick={()=>setPositionsOpen(true)}>
                  <Ellipsis size={18} aria-hidden="true"/><span>{t(m.systemEditPositions)}</span>
                </button></>}/>
              <Breadcrumb />
              <TreeCanvas desktop={desktop} hideShare inspectorActions={inspectorActions} />
              <div className="workspace-footer">
                <span>{t(interfaceMode?m.systemLayoutDragHint:editLayout?m.systemOperationsOrderHint:m.systemLockedStructure)}</span>
                {sourceReview.missing.length > 0 && <span role="status">{t(m.systemSourcesNeedReview,sourceReview.missing.length)}</span>}
                {newCatalog && <div role="status" className="inline">
                  <span>{t(m.systemCatalogUpdate)}</span>
                  <ActionButton type="button" className="button" disabled={layout.dirty || busy || leaving}
                    onClick={()=>void updateApplication()}>{t(m.refresh)}</ActionButton>
                </div>}
                {applied ? <span role="status">{t(applied)}</span> :
                  !canReadSource && <span>{t(m.systemCodeRestricted)}</span>}
              </div>
            </>}</TreeFullscreen>
          </main>
        </div>
        {optionsNode&&editLayout&&<SystemLayoutActions node={optionsNode} t={t} layout={config} size={layout.size}
          targets={layout.targets(optionsNode.id)} move={applyMove} close={closeOptions}
          branchActions={branchActions(optionsNode.id)}
          operationNodes={!interfaceMode?tree.nodes:undefined}
          canMove={(id,zone)=>layout.canMove(layout.targets(optionsNode.id),id,zone,tree.nodes)}
          toggle={()=>{layout.toggleVisibility(optionsNode.id);closeOptions();}}
          editSetting={optionsEntry?.binding&&optionsEntry.binding.kind!=="group"&&optionsEntry.binding.kind!=="utility"&&optionsEntry.binding.kind!=="shortcut"&&!layout.dirty
            ?()=>{setEditingShortcut(false);setEditing(optionsNode.id);closeOptions();}:undefined}
          editShortcut={optionsEntry?.shortcutCommand?()=>{setEditingShortcut(true);setEditing(optionsNode.id);closeOptions();}:undefined}
          openFile={optionsEntry?.path&&canReadSource?()=>{openFile(optionsEntry.path!);closeOptions();}:undefined}/>}
        {editNode&&editBinding&&<SystemNodeEditor key={editNode.id+":"+editBinding.kind} node={editNode} binding={editBinding} onClose={()=>setEditing(null)}
          onApplied={()=>{setApplied(m.manageApplied);setNotice(m.manageApplied);}}/>}
        {capabilityFilterOpen&&<InterfaceCapabilityFilter chosen={capabilities} t={t}
          onClose={()=>setCapabilityFilterOpen(false)}
          onApply={next=>{
            presentation.setFilters(filters=>assignCapabilityFilters(filters,next));
            setCapabilityFilterOpen(false);
          }}/>}
        {positionsOpen&&<InterfacePositionsDialog config={layout.layout} size={layout.size}
          onClose={()=>setPositionsOpen(false)}
          onApply={(next,size)=>{layout.stage(()=>next);layout.changeSize(size);}}/>}
        {cardFacesOpen&&<Dialog open allowChild title={t(m.slideAndGridCardFaces)}
          keyboardGroups={cardFaceKeyboardGroups} headingActions={<CardFacesInfo/>}
          onCloseRequest={()=>setCardFacesOpen(false)}>
          <CardFacesEditor key={tree.id}/>
        </Dialog>}
        {leave&&<Dialog open title={t(m.systemLayoutPending)} onCloseRequest={cancelNavigation}>
          <ConfirmationContent question={t(m.whatWouldYouLikeToDoWith)}
            confirmLabel={t(m.saveChanges)} cancelLabel={t(m.cancel)}
            confirmDisabled={!layout.canSave} onConfirm={()=>{if(saveLayout())finishNavigation();}}
            onCancel={cancelNavigation}
            alternatives={<ActionButton type="button" className="button danger"
              onClick={()=>{layout.discard();finishNavigation();}}>{t(m.systemLayoutDiscard)}</ActionButton>}/>
        </Dialog>}
        <CodeFileDialog path={file} onClose={()=>setFile(null)} />
      </NodeTypeProvider>
    </SystemNodeContext.Provider>
  </WorkspaceContext.Provider>;
}
