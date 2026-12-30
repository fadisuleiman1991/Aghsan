"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Ellipsis, FileText, IndentDecrease, IndentIncrease, Pencil, Plus } from "lucide-react";
import { WorkspaceContext, useWorkspace, type WorkspaceController } from "../../workspace/context";
import { useDesktopWorkspace } from "../../workspace/hooks/useDesktopWorkspace";
import { useTouchPickup } from "../../shared/ui/hooks/useTouchPickup";
import { useSpatialFocus, workspaceFocusOrder } from "../../shared/ui/spatial-focus";
import { filterActive } from "../../domain/filtering/filtering";
import { messages as m } from "../../shared/i18n/translations";
import { baseTypes, children, type Node, type Tree } from "../../domain/trees/model";
import { usePreferences } from "../preferences/preferences";
import { useSavedState } from "../preferences/settings-store";
import type { MotionMode } from "../../shared/motion/motion";
import type { LibraryView } from "../library/library-view";
import { NodeTypeProvider } from "../tree-editor/components/fields/NodeTypeProvider";
import Breadcrumb from "../tree-editor/components/Breadcrumb";
import TreeCanvas from "../tree-editor/components/TreeCanvas";
import TreeHeading from "../tree-editor/components/TreeHeading";
import TreeFullscreen from "../tree-editor/components/TreeFullscreen";
import WorkspaceHeader from "../../workspace/components/WorkspaceHeader";
import DesktopApplicationMenu, {
  type DesktopApplicationRoutes,
} from "../../workspace/components/DesktopApplicationMenu";
import type { ReactNode, RefObject } from "react";
import WorkspaceToolbar from "../../workspace/components/WorkspaceToolbar";
import { isShortcutTextControl } from "../tree-editor/editor-shortcuts";
import { useTreePresentation } from "../tree-editor/hooks/useTreePresentation";
import { isInterfaceConditionColumn } from "./interface-condition-keys";
import { useViewFormatting } from "../tree-editor/hooks/useViewFormatting";
import {
  makeSystemTree,
  knownSystemCodePath,
  type Binding,
  type SystemTreeKind,
} from "./system-tree-model";
import { systemGlyphs } from "./system-glyphs";
import { SystemNodeContext } from "./SystemNodeContext";
import { useInterfaceLayoutEditor } from "./useInterfaceLayoutEditor";
import { interfaceItemHidden, primaryUtilityNode, secondaryUtilityNode } from "./interface-layout";
import type { DropZone } from "../tree-editor/drop-zone";
import { InterfaceCapabilityButton } from "./InterfaceCapabilityFilter";
import { isCapabilityColumn, selectedCapabilities } from "./interface-capabilities";

import SystemTreeDialogs from "./SystemTreeDialogs";
import SystemTreeFooter from "./SystemTreeFooter";
import { useSystemTreeNavigation } from "./useSystemTreeNavigation";
import { useSystemTreeRelease } from "./useSystemTreeRelease";

import { canAccessCodeTree } from "../../shared/accounts/user";
import { canOpenSystemTree } from "./system-tree-options";
import PermissionGroupsPanel from "../collaboration/components/PermissionGroupsPanel";
import PermissionAssetOperations, {type PermissionAssetDialog} from "../collaboration/components/PermissionAssetOperations";
import {permissionAssetChildKinds,permissionAssetMoveCommand} from "../collaboration/permission-asset-operations";
import type {PermissionAssetTarget} from "../collaboration/permission-asset-tree";
import BranchMovement from "../tree-editor/components/node-actions/BranchMovement";
import NodeDetailsDialog from "../tree-editor/components/node-actions/NodeDetailsDialog";
import Dialog from "../../shared/ui/Dialog";
import ActionButton from "../../shared/ui/ActionButton";
import {toggleNodeSelection} from "../../domain/trees/bulk-branches";
import {api} from "../../infrastructure/browser/workspace-api";
import {useAdminUsers} from "../accounts/components/useAdminUsers";
import {AdminUsersStatus,AdminUsersPages} from "../accounts/components/AdminUsersNavigation";
import AdminUserNodeOperations from "../accounts/components/AdminUserNodeOperations";
import ManualRecoveryLinkDialog from "../accounts/components/ManualRecoveryLinkDialog";
import {projectAdminUsersTree} from "./system-users-tree";
import {useUsersOriginFilter} from "./useUsersOriginFilter";

export default function SystemTreeWorkspace(props: Parameters<typeof AuthorizedSystemTreeWorkspace>[0]) {
  const { user } = useWorkspace();
  if (!canOpenSystemTree(props.kind, canAccessCodeTree(user), !!user && !user.must_change)) return null;
  return <AuthorizedSystemTreeWorkspace {...props} />;
}

function AuthorizedSystemTreeWorkspace({
  kind,
  onExit,
  application,
  navigationGuard,
  librarySidebar,
  onProperties,
  onOpenPermissionTree,
  onRecoveryChange,
}: {
  kind: SystemTreeKind;
  onExit: () => void;
  application?: DesktopApplicationRoutes;
  librarySidebar: ReactNode;
  onProperties?: (tree: Tree) => void;
  onOpenPermissionTree?: (id:string)=>void;
  onRecoveryChange?:()=>void;
  navigationGuard?: RefObject<((action: () => void, onCancel?: () => void) => void) | null>;
}) {
  // Read only the account identity; never inherit the real editor's mutation callbacks.
  const originalWorkspace=useWorkspace();
  const { user, setNotice, updateApplication, busy, leaving, sidebar, setSidebar, filterSession } = originalWorkspace;
  const { activeLanguage, dataDictionary, theme, setTheme, t } = usePreferences();
  const canReadSource = canAccessCodeTree(user);
  const [motion] = useSavedState<MotionMode>("account:motion", "auto");
  const [library] = useSavedState<LibraryView>("account:library", "folders");
  const desktop = useDesktopWorkspace();
  const interfaceMode = kind === "interface";
  const editLayout = kind === "interface" || kind === "operations";
  const layout = useInterfaceLayoutEditor(
    editLayout,
    desktop ? "desktop" : "compact",
    kind === "operations" ? "operations" : "interface",
  );
  const config = layout.layout;
  const [options, setOptions] = useState<string | null>(null);
  const { leave, leaveFor, cancelNavigation, finishNavigation } = useSystemTreeNavigation(
    layout.dirty,
    navigationGuard,
  );
  const newCatalog = useSystemTreeRelease(kind);
  const permissionMode=kind==="permissions";
  const usersMode=kind==="users";
  const adminUsers=useAdminUsers({
    actorId:usersMode&&canReadSource?user!.id:null,$tr:t,language:originalWorkspace.language,onRecoveryChange,
  });
  const usersAsset=useMemo(()=>projectAdminUsersTree(adminUsers.result?.users??[],t,activeLanguage,adminUsers.result?.emailEnabled),[adminUsers.result,t,activeLanguage]);
  const [userOperations,setUserOperations]=useState<string|null>(null);
  const [userDetails,setUserDetails]=useState<string|null>(null);
  const operatedAccount=userOperations?usersAsset.targets.get(userOperations):undefined;
  const permissionAsset=originalWorkspace.permissionAsset;
  const [permissionTarget,setPermissionTarget]=useState<PermissionAssetTarget|null>(null);
  const [permissionPurpose,setPermissionPurpose]=useState<"matrix"|"requests"|undefined>(undefined);
  const [permissionDialog,setPermissionDialog]=useState<PermissionAssetDialog|null>(null);
  const [permissionDetail,setPermissionDetail]=useState<string|null>(null);
  const staticAsset = useMemo(
    () =>
      makeSystemTree(
        kind,
        t,
        { ...config, shortcuts: layout.shortcuts },
        {
          theme: t(m[theme]),
          locale: activeLanguage,
          motion: t(m[motion === "off" ? "turnAnimationsOff" : "automatic"]),
          library: t(m[library]),
        },
        canReadSource,
        layout.size,
        activeLanguage,
      ),
    [
      kind,
      t,
      config,
      theme,
      activeLanguage,
      motion,
      library,
      canReadSource,
      layout.size,
      layout.shortcuts,
    ],
  );
  const {tree,entries,sourceReview}=permissionMode?permissionAsset:usersMode?usersAsset:staticAsset;
  function closePermissionEditor(){setPermissionTarget(null);permissionAsset.refresh();}
  function openPermissionAdvanced(target:PermissionAssetTarget,purpose?:"matrix"|"requests"){setPermissionDialog(null);setPermissionPurpose(purpose);setPermissionTarget(target);}
  function openPermissionNode(id:string){setPermissionDialog({mode:"node",id});}
  const formatting = useViewFormatting(tree.id);
  const presentation = useTreePresentation(
    tree,
    baseTypes,
    user?.id ?? null,
    interfaceMode ? (key) => key === "kind" || isCapabilityColumn(key) || isInterfaceConditionColumn(tree.id,key) : undefined,
    undefined, filterSession, false, () => originalWorkspace.markNavigation?.(tree.id), originalWorkspace.restoredVisit,
    formatting.outlineFormat.sortWithinTree === true,
  );
  useUsersOriginFilter(usersMode,adminUsers,presentation,activeLanguage,t,dataDictionary);
  useEffect(()=>{
    if(!usersMode||adminUsers.loading)return;
    if(userOperations&&!usersAsset.targets.has(userOperations)&&!adminUsers.disclosure)setUserOperations(null);
    if(userDetails&&!usersAsset.targets.has(userDetails))setUserDetails(null);
  },[usersMode,adminUsers.loading,adminUsers.disclosure,usersAsset.targets,userOperations,userDetails]);
  const [permissionMultiIds,setPermissionMultiIds]=useState<Set<string>>(new Set());
  const [permissionMoveBusy,setPermissionMoveBusy]=useState(false);
  const [permissionMovementNode,setPermissionMovementNode]=useState<string|null>(null);
  const [permissionMoveError,setPermissionMoveError]=useState("");
  const permissionMoveLock=useRef(false);
  // Keep selection across a successful permission refresh and view changes.
  // Remove IDs only once a successful authoritative load proves them absent.
  useEffect(()=>{
    if(!permissionMode||permissionAsset.loading||permissionAsset.error)return;
    const valid=new Set(tree.nodes.map(n=>n.id));
    setPermissionMultiIds(prev=>{
      const next=new Set([...prev].filter(id=>valid.has(id)&&(!presentation.filterEligibleIds||presentation.filterEligibleIds.has(id))));
      return next.size===prev.size?prev:next;
    });
  },[permissionMode,permissionAsset.loading,permissionAsset.error,tree.nodes,presentation.filterEligibleIds]);
  useEffect(()=>{setPermissionMultiIds(new Set());},[user?.id,permissionMode]);
  const permissionSelectedIds=new Set([...permissionMultiIds].filter(id=>!presentation.filterEligibleIds||presentation.filterEligibleIds.has(id)));
  const togglePermissionMulti=(id:string)=>setPermissionMultiIds(prev=>toggleNodeSelection(tree.nodes,prev,id,!presentation.flatShortcutView,presentation.filterEligibleIds));
  const capabilities = selectedCapabilities(presentation.filters);
  const [capabilityFilterOpen, setCapabilityFilterOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    root.current?.querySelector<HTMLElement>(".workspace-app-logo")?.focus({ preventScroll: true });
  }, []);
  useSpatialFocus(root, workspaceFocusOrder);
  const [editing, setEditing] = useState<string | null>(null);
  const [editingShortcut, setEditingShortcut] = useState(false);
  const [file, setFile] = useState<string | null>(null);
  const [applied, setApplied] = useState("");
  const [positionsOpen, setPositionsOpen] = useState(false);
  const [desktopInspectorCollapsed, setDesktopInspectorCollapsed] = useState(false);
  const [gridColumns, setGridColumns] = useState(0);
  const [autoGridColumns, setAutoGridColumns] = useState<number | undefined>(1);
  const [showProps, setShowProps] = useState(true);
  const current = tree.nodes.find((node) => node.id === presentation.selected) ?? null;
  const entry = current ? entries.get(current.id) : undefined;
  const editNode = tree.nodes.find((node) => node.id === editing);
  const editEntry = editNode ? entries.get(editNode.id) : undefined;
  const editBinding: Binding | undefined =
    editingShortcut && editEntry?.shortcutCommand
      ? { kind: "shortcut", id: editEntry.shortcutCommand }
      : editEntry?.binding;
  const optionsNode = tree.nodes.find((node) => node.id === options);
  const optionsEntry = optionsNode ? entries.get(optionsNode.id) : undefined;
  function showDestination(id: string) {
    const destination = tree.nodes.find((node) => node.id === id);
    const expand = destination?.kind === "category" ? id : destination?.parentId;
    if (expand)
      presentation.setExpanded(
        (current) => new Set([...current, expand, ...(interfaceMode ? ["group-selection"] : [])]),
      );
  }
  const narrowedByOtherFilters = Object.entries(presentation.filters).some(
    ([key, rule]) => !isCapabilityColumn(key) && filterActive(rule),
  );
  const canDragLayout =
    !presentation.searchActive &&
    !presentation.sort &&
    !narrowedByOtherFilters &&
    !presentation.favoritesOnly &&
    presentation.view !== "slides";
  useEffect(() => {
    layout.dragDisplay.current = {
      nodes: tree.nodes,
      expanded: presentation.expanded,
      view: presentation.view,
      toggle: presentation.toggle,
      t,
    };
  }, [
    layout.dragDisplay,
    tree.nodes,
    presentation.expanded,
    presentation.view,
    presentation.toggle,
    t,
  ]);
  useTouchPickup(
    layout.dragContext.canvasRef,
    editLayout && canDragLayout,
    "",
    {
      ...layout.touchDrag,
      end(point) {
        layout.touchDrag.end(point, showDestination);
      },
    },
    layout.suppressClick,
    { allowStart: layout.allowTouchDrag },
  );
  function applyMove(id: string, zone: DropZone) {
    if (optionsNode && layout.stageMove(layout.targets(optionsNode.id), id, zone))
      showDestination(id);
    setOptions(null);
  }
  function branchActions(id: string) {
    if(permissionMode){
      if(permissionAsset.loading||permissionAsset.refreshing||permissionAsset.error||presentation.favoritesOnly||presentation.searchActive||presentation.sortActive||presentation.filterEligibleIds||presentation.flatShortcutView)return null;
      const moveFor=(action:"indent"|"outdent")=>permissionAssetMoveCommand(tree,permissionAsset.targets,permissionAsset.ownedGroups,permissionSelectedIds,id,action);
      if(!moveFor("indent")&&!moveFor("outdent"))return null;
      return <BranchMovement id={id} restricted={{
        open:permissionMovementNode===id,
        onOpenChange:open=>setPermissionMovementNode(current=>open?id:current===id?null:current),
        busy:permissionMoveBusy,
        available:action=>!!moveFor(action),
        perform:async action=>{
          const move=moveFor(action);
          if(!move||permissionMoveLock.current)return;
          permissionMoveLock.current=true;setPermissionMoveBusy(true);setPermissionMoveError("");
          try{
            await api("/api/permission-groups",move.command);
            if(move.destinationId)presentation.setExpanded(prev=>new Set([...prev,move.destinationId!]));
            permissionAsset.refresh();void originalWorkspace.workspace().catch(()=>{});
          }catch(error){setPermissionMoveError((error as Error).message); }
          finally{permissionMoveLock.current=false;setPermissionMoveBusy(false);}
        }
      }}/>;
    }
    if (!editLayout || presentation.favoritesOnly) return null;
    return (
      <span className="system-branch-actions">
        {(["indent", "outdent"] as const).map((action) => {
          const target = layout.step(id, action, tree.nodes);
          const Icon = action === "indent" ? IndentIncrease : IndentDecrease;
          return (
            target && (
              <button
                type="button"
                className="icon-button"
                key={action}
                aria-label={t(m[action])}
                title={t(m[action])}
                onClick={(event) => {
                  event.stopPropagation();
                  if (layout.stageMove(layout.targets(id), target.id, target.zone))
                    showDestination(target.id);
                }}
              >
                <Icon size={16} aria-hidden="true" />
              </button>
            )
          );
        })}
      </span>
    );
  }
  function closeOptions() {
    setOptions(null);
  }
  function saveLayout() {
    const saved = layout.save();
    if (saved) {
      setApplied(m.systemLayoutSaved);
      setNotice(m.systemLayoutSaved);
    }
    return saved;
  }
  function openFile(path: string) {
    if (canReadSource && knownSystemCodePath(path)) setFile(path);
  }
  function activate(node: Node) {
    if(permissionMode){openPermissionNode(node.id);return;}
    if(usersMode){setUserOperations(node.id);return;}
    if (node.shortcutTo && presentation.openNodeShortcut(node)) return;
    const definition = entries.get(node.id);
    if (editLayout && layout.movable(node.id)) setOptions(node.id);
    else if (interfaceMode && definition?.shortcutCommand) setOptions(node.id);
    else if (definition?.binding) {
      setEditingShortcut(false);
      setEditing(node.id);
    } else if (definition?.path) openFile(definition.path);
  }
  function dispatchNodeAction(id: string, operation?: string) {
    const node = tree.nodes.find((node) => node.id === id);
    if (!node) return;
    if (node.shortcutTo && presentation.openNodeShortcut(node)) return;
    if(id!==presentation.selected) originalWorkspace.markNavigation?.(tree.id);
    presentation.setSelected(id);
    if (permissionMode && operation === "details") {setPermissionDetail(id);return;}
    if (usersMode && operation === "details") {setUserOperations(null);setUserDetails(id);return;}
    if (editLayout) setOptions(node.id);
    else activate(node);
  }
  const workspace = {
    ...presentation,
    markNavigation: () => originalWorkspace.markNavigation?.(tree.id),
    setView: (target: Parameters<typeof presentation.setView>[0]) => {
      if(target!==presentation.view) originalWorkspace.markNavigation?.(tree.id);
      presentation.setView(target);
    },
    ...formatting,
    tree,
    user,
    current,
    types: baseTypes,
    activeType: baseTypes.find(type => type.id === tree.type) ?? baseTypes[0],
    $tr: t,
    owned: false,
    busy: false,
    dirty: editLayout && layout.dirty,
    trees: [],
    theme,
    setTheme,
    sidebar,
    setSidebar,
    goHome: () => leaveFor(onExit),
    openPropertyTree: onProperties && !permissionMode ? () => onProperties(tree) : undefined,
    layoutHistory: editLayout
      ? {
          canSave: layout.canSave,
          canUndo: layout.canUndo,
          canRedo: layout.canRedo,
          save: saveLayout,
          undo: layout.undo,
          redo: layout.redo,
        }
      : undefined,
    gridColumns,
    setGridColumns,
    autoGridColumns,
    setAutoGridColumns,
    ...layout.dragContext,
    drop: (...args: Parameters<typeof layout.dragContext.drop>) => {
      const next = layout.dragContext.drop(...args);
      if (next && args[1]?.id) showDestination(args[1].id);
    },
    ...(permissionMode?{selectionOnly:true,multiIds:permissionSelectedIds,setMultiIds:setPermissionMultiIds,toggleMulti:togglePermissionMulti}:{}),
    clipboard: null,
    clipboardIds: permissionMode?new Set<string>():layout.dragContext.multiIds,
    ops: permissionMode?permissionDialog?.id??null:usersMode?userOperations:options,
    modal:
      editing ||
      file ||
      userOperations || userDetails ||
      (capabilityFilterOpen
        ? "interfaceCapabilities"
        : positionsOpen
          ? "interfacePositions"
          : leave
            ? "interfaceLeave"
            : null),
    inspectorSize: 25,
    desktopInspectorCollapsed,
    setDesktopInspectorCollapsed,
    showProps,
    setShowProps,
    toggleBranchForNode: presentation.toggle,
    toggleFavoriteForNode: presentation.toggleFavorite,
    editNode: activate,
    depth: (node: Node) =>
      children(tree.nodes, node.id).length ? presentation.depth(node) : activate(node),
    openNodeOperation: dispatchNodeAction,
    openCardOperations: (id) => dispatchNodeAction(id),
    setOps: (value) => {
      if (typeof value === "string") dispatchNodeAction(value);
      else if(permissionMode) setPermissionDialog(null);
      else if(usersMode) {setUserOperations(null);setUserDetails(null);}
    },
  } satisfies Partial<WorkspaceController>;
  const inspectorActions = (
    <>
      {usersMode&&current&&<ActionButton aria-label={t(m.nodeOperations)} title={t(m.nodeOperations)} onClick={()=>setUserOperations(current.id)}><Ellipsis size={17}/></ActionButton>}
      {permissionMode&&current&&<ActionButton aria-label={t(m.nodeOperations)} title={t(m.nodeOperations)} onClick={()=>openPermissionNode(current.id)}><Ellipsis size={17}/></ActionButton>}
      {current && presentation.view === "slides" && branchActions(current.id)}
      {entry?.path && canReadSource && (
        <button
          className="icon-button"
          type="button"
          title={t(m.systemOpenFile)}
          aria-label={t(m.systemOpenFile)}
          onClick={() => openFile(entry.path!)}
        >
          <FileText size={17} aria-hidden="true" />
        </button>
      )}
      {(entry?.binding || entry?.shortcutCommand) && (
        <button
          className="icon-button"
          type="button"
          title={t(m.systemNodeSettings)}
          aria-label={t(m.systemNodeSettings)}
          onClick={() => activate(current!)}
        >
          <Pencil size={16} aria-hidden="true" />
        </button>
      )}
    </>
  );
  return (
    <WorkspaceContext.Provider value={workspace as unknown as WorkspaceController}>
      <SystemNodeContext.Provider
        value={{
          iconFor: (id) => systemGlyphs[entries.get(id)?.glyph ?? ""],
          showIconProperty: interfaceMode,
          activate,
          openFile: canReadSource ? openFile : undefined,
          movable: editLayout ? layout.movable : undefined,
          canDragLayout: editLayout && canDragLayout,
          branchActions,
          hidden: interfaceMode ? (id) => interfaceItemHidden(config, id, layout.size) : undefined,
        }}
      >
        <NodeTypeProvider>
          <div
            className="app-shell system-tree-shell"
            data-desktop-workspace={desktop || undefined}
            data-system-tree={kind}
            ref={root}
            onPointerDownCapture={
              editLayout
                ? (event) => layout.pointerDown(event, canDragLayout, showDestination)
                : undefined
            }
            onClickCapture={editLayout ? layout.ignoreClick : undefined}
            onKeyDown={(event) => {
              if(permissionMode&&!event.defaultPrevented&&(event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==="a"&&!isShortcutTextControl(event.target as Element)&&!permissionDialog&&!permissionTarget&&!permissionDetail){
                const input=root.current?.querySelector<HTMLInputElement>("[data-tree-select-all]:not(:disabled)");
                if(input){event.preventDefault();if(!input.checked)input.click();}
                return;
              }
              if (
                event.key !== "F2" ||
                !current ||
                editing ||
                file ||
                options ||
                positionsOpen ||
                capabilityFilterOpen ||
                event.defaultPrevented ||
                isShortcutTextControl(event.target as Element)
              )
                return;
              if (
                permissionMode || usersMode ||
                current.shortcutTo ||
                layout.movable(current.id) ||
                entry?.binding ||
                entry?.shortcutCommand ||
                (entry?.path && canReadSource)
              ) {
                event.preventDefault();
                activate(current);
              }
            }}
          >
            {librarySidebar}
            <main className="workspace">
              <WorkspaceHeader system />
              {desktop && (
                <DesktopApplicationMenu
                  application={application}
                  system
                  onLayoutOptions={interfaceMode ? () => setPositionsOpen(true) : undefined}
                />
              )}
              <TreeFullscreen shortcuts={editLayout}>
                {(control, compactFullscreen, leadingControl, wideFullscreen) => (
                  <>
                    <TreeHeading desktop={desktop} system />
                    {!compactFullscreen && <WorkspaceToolbar
                      desktop={desktop}
                      fullscreenControl={control}
                      leadingControl={leadingControl}
                      wideFullscreen={wideFullscreen}
                      readOnlySystem
                      layoutOperations={permissionMode && <ActionButton className="icon-button tree-operations-action" aria-label={t(m.treeOperations)} title={t(m.treeOperations)} onClick={()=>setPermissionDialog({mode:"tree",id:null})}><Ellipsis size={18}/></ActionButton>}
                      layoutOptions={permissionMode ? <>
                        <ActionButton className="button accent add-node-action" aria-label={t(desktop?m.addNode:m.addBranch)} title={t(m.addNode)} disabled={permissionAsset.loading||permissionAsset.refreshing||!!permissionAsset.error||!permissionAssetChildKinds(presentation.scope?permissionAsset.targets.get(presentation.scope):undefined,permissionAsset.ownedGroups).length} onClick={()=>setPermissionDialog({mode:"add",id:presentation.scope})}><Plus size={17}/><span>{t(desktop?m.addNode:m.nodes)}</span></ActionButton>
                        </> : interfaceMode && (
                          <>
                            <InterfaceCapabilityButton
                              count={capabilities.length}
                              onClick={() => setCapabilityFilterOpen(true)}
                              t={t}
                            />
                            <button
                              type="button"
                              className="button tree-operations-action"
                              aria-haspopup="dialog"
                              aria-label={t(m.systemEditPositions)}
                              title={t(m.systemEditPositions)}
                              onClick={() => setPositionsOpen(true)}
                            >
                              <Ellipsis size={18} aria-hidden="true" />
                              <span>{t(m.systemEditPositions)}</span>
                            </button>
                          </>
                        )
                      }
                    />}
                    <Breadcrumb />
                    {usersMode&&<section className="admin-accounts system-users-navigation">
                      <AdminUsersStatus management={adminUsers} translate={t}/>
                      <AdminUsersPages management={adminUsers} translate={t} treeMode/>
                    </section>}
                    {permissionMode&&permissionAsset.loading&&<p role="status">{t(m.communityLoading)}</p>}
                    {permissionMode&&permissionAsset.error&&<p role="alert">{t(permissionAsset.error)}</p>}
                    {permissionMode&&permissionMoveError&&<p role="alert">{t(permissionMoveError)}</p>}
                    <TreeCanvas desktop={desktop} hideShare inspectorActions={inspectorActions} />
                    <SystemTreeFooter
                      t={t}
                      interfaceMode={interfaceMode}
                      editLayout={editLayout}
                      missingSources={sourceReview.missing.length}
                      newCatalog={newCatalog}
                      refreshDisabled={layout.dirty || busy || leaving}
                      updateApplication={updateApplication}
                      applied={applied}
                      canReadSource={canReadSource}
                    />
                  </>
                )}
              </TreeFullscreen>
            </main>
          </div>
          {usersMode&&operatedAccount&&adminUsers.result&&<AdminUserNodeOperations
              title={tree.nodes.find(node=>node.id===userOperations)?.name??t(m.nodeOperations)}
              account={operatedAccount} emailEnabled={adminUsers.result.emailEnabled}
              busy={adminUsers.loading||adminUsers.working} translate={t} onManage={adminUsers.manage}
              onDetails={()=>{setUserDetails(userOperations);setUserOperations(null);}} onClose={()=>setUserOperations(null)}>
            {adminUsers.error&&<p role="alert" className="form-error">{t(adminUsers.error)}</p>}
            {adminUsers.notice&&<p role="status">{t(adminUsers.notice)}</p>}
            {adminUsers.disclosure&&<ManualRecoveryLinkDialog disclosure={adminUsers.disclosure} translate={t} onClose={adminUsers.closeDisclosure}/>}
          </AdminUserNodeOperations>}
          {usersMode&&userDetails&&<NodeDetailsDialog node={tree.nodes.find(node=>node.id===userDetails)} onClose={()=>setUserDetails(null)} onNavigate={node=>setUserDetails(node.id)}/>}
          {permissionMode&&permissionDialog&&<WorkspaceContext.Provider value={originalWorkspace}>
            <PermissionAssetOperations key={permissionDialog.mode+":"+permissionDialog.id} dialog={permissionDialog} asset={tree} targets={permissionAsset.targets} ownedGroups={permissionAsset.ownedGroups}
              onChange={setPermissionDialog} onClose={()=>setPermissionDialog(null)} onRefresh={permissionAsset.refresh}
              onDetail={node=>{setPermissionDialog(null);setPermissionDetail(node.id);}}
              onDepth={presentation.depth} onAdvanced={openPermissionAdvanced} onOpenTree={onOpenPermissionTree}
              onProperties={onProperties?()=>onProperties(tree):undefined} onAdded={parent=>{if(parent)presentation.setExpanded(old=>new Set([...old,parent]));}} />
          </WorkspaceContext.Provider>}
          {permissionMode&&permissionDetail&&<NodeDetailsDialog node={tree.nodes.find(n=>n.id===permissionDetail)} onClose={()=>setPermissionDetail(null)} onNavigate={n=>setPermissionDetail(n.id)} />}
          {permissionMode&&permissionTarget&&permissionTarget.kind!=="folder"&&<WorkspaceContext.Provider value={originalWorkspace}>
            {permissionTarget.kind==="tree"&&permissionPurpose==="matrix"?
              <PermissionGroupsPanel key={"matrix:"+permissionTarget.groupId+":"+permissionTarget.treeId} assetMode directMatrix focusGroupId={permissionTarget.groupId} focusTreeId={permissionTarget.treeId} onAssetClose={closePermissionEditor}/>
              :<Dialog open allowChild title={t(permissionTarget.kind==="group"?m.permissionGroupUsers:permissionPurpose==="requests"?m.permissionAssetRequests:m.permissionOperationMatrix)} className="modal wide" onCloseRequest={closePermissionEditor}>
                <PermissionGroupsPanel key={permissionTarget.kind+":"+permissionTarget.groupId+(permissionTarget.kind==="tree"?":"+permissionTarget.treeId:"")} assetMode requestsOnly={permissionPurpose==="requests"} focusMembers={permissionTarget.kind==="group"} focusGroupId={permissionTarget.groupId} focusTreeId={permissionTarget.kind==="tree"?permissionTarget.treeId:undefined} onOpenTree={onOpenPermissionTree} onAssetClose={closePermissionEditor}/>
              </Dialog>}
          </WorkspaceContext.Provider>}
          <SystemTreeDialogs
            treeId={tree.id}
            treeNodes={tree.nodes}
            t={t}
            layout={layout}
            editLayout={editLayout}
            interfaceMode={interfaceMode}
            canReadSource={canReadSource}
            optionsNode={optionsNode}
            optionsEntry={optionsEntry}
            editNode={editNode}
            editBinding={editBinding}
            capabilityFilterOpen={capabilityFilterOpen}
            capabilities={capabilities}
            positionsOpen={positionsOpen}
            leave={leave}
            file={file}
            setFile={setFile}
            setEditing={setEditing}
            setEditingShortcut={setEditingShortcut}
            setCapabilityFilterOpen={setCapabilityFilterOpen}
            setPositionsOpen={setPositionsOpen}
            setFilters={presentation.setFilters}
            applyMove={applyMove}
            closeOptions={closeOptions}
            branchActions={branchActions}
            openFile={openFile}
            onApplied={() => {
              setApplied(m.manageApplied);
              setNotice(m.manageApplied);
            }}
            cancelNavigation={cancelNavigation}
            finishNavigation={finishNavigation}
            saveLayout={saveLayout}
          />
        </NodeTypeProvider>
      </SystemNodeContext.Provider>
    </WorkspaceContext.Provider>
  );
}
