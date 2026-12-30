"use client";
import { sharedDefaultPreferences } from "../shared/preferences/shared-default-view";
import { resetSelectionGroups } from "../features/preferences/reset-selection";
import { parsePreferenceReset } from "../shared/preferences/reset-preferences";
import { useAppPrompts } from "../shared/ui/AppPrompts";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { toastDuration } from "../shared/ui/Toast";
import { messages } from "../shared/i18n/translations";
import type { LibraryNameItem } from "../domain/library/localized-library-name";
import {
  baseTypes,
  displayTreeTypeName,
  nodeIndex,
  type Tree,
  type Node,
} from "../domain/trees/model";
import { usePreferences } from "../features/preferences/preferences";
import { useSettings, useSavedState, useDeviceState } from "../features/preferences/settings-store";
import { auditDisplayName, displayProfileKey } from "../shared/accounts/display-profile";
import { useWorkspaceAccount } from "../features/accounts/useWorkspaceAccount";
import { useWorkspaceLibrary } from "../features/library/useWorkspaceLibrary";
import { useDraftWorkflow } from "../features/drafts/useDraftWorkflow";
import { useBranchClipboard } from "../features/tree-editor/clipboard/useBranchClipboard";
import { useTreeActions } from "../features/tree-editor/lifecycle/useTreeActions";
import { useBranchMovement } from "../features/tree-editor/movement/useBranchMovement";
import { useNodeForm } from "../features/tree-editor/node-form/useNodeForm";
import { useTreeEditor } from "../features/tree-editor/hooks/useTreeEditor";
import { useViewFormatting } from "../features/tree-editor/hooks/useViewFormatting";
import { taskAssigneeColumn } from "../domain/trees/tasks";
import { useTaskCollaboration } from "../features/tree-editor/components/tasks/TaskCollaboration";
import { useTreeFilterSession } from "../features/tree-editor/hooks/useTreeFilterSession";
import { useTreePresentation } from "../features/tree-editor/hooks/useTreePresentation";
import { useWorkspaceAssistant } from "../features/assistant/useWorkspaceAssistant";
import { useExportWorkflow } from "../features/export/useExportWorkflow";
import {incomingNativeFiles,nextNativeShareFiles,nativeShareCrossedAccount,maxSharedFiles,maxSharedBytes,type NativeShareHost,type NativeSharedFile} from "../features/import/native-share";
import { useImportWorkflow } from "../features/import/useImportWorkflow";
import { useMobileSidebar } from "./hooks/useMobileSidebar";
import { useDialogNavigation } from "./hooks/useDialogNavigation";
import { useWorkspaceTreeLink, treeVisitLocation, type TreeVisitLocation } from "./navigation/useWorkspaceTreeLink";
import { useWorkspaceNavigation } from "./navigation/useWorkspaceNavigation";
import type { Run, Setter } from "./contracts";
import { api } from "../infrastructure/browser/workspace-api";
import {
  applyPropertyTree,
  isPropertyTree,
  makePropertyTree,
  preparePropertyRows,
  validatePropertyRowOptionChanges,
  restoreLockedPropertyRows,
  propertySourceId,
  isProtectedPropertyRow,
  propertyCreationParent,
  isLockedPropertySource,
  generatedPropertySourceIds,
  canonicalPropertySourceId,
  canonicalPropertySource,
  makeTypePropertySource,
  migrateTypeTemplateRows,
  typePropertySourcePrefix,
  propertyTreePrefix,
  typePropertySourceId,
  isTypePropertySource,
  type PropertySchemaType,
} from "../domain/properties/property-tree";
import {
  addPropertyViewValues,
  propertyViewChanges,
} from "../features/tree-editor/property-management/property-view-projection";
import { canAccessCodeTree } from "../shared/accounts/user";
import { makeSystemTree, type SystemTreeKind } from "../features/app-management/system-tree-model";
import { normalizeManagementConfig, managedConfigKey } from "../shared/preferences/management-config";
import { isMetaTree, metaTreeId } from "../domain/meta/meta-tree";
import { canOpenSystemTree } from "../features/app-management/system-tree-options";
import {usePermissionAssetTree} from "../features/collaboration/usePermissionAssetTree";
import { definitionEntries } from "../domain/properties/tree-properties";
import type { Draft } from "../infrastructure/browser/drafts";

import {
  nodeShortcutIsVisible,
  shortcutOriginalIds,
  type ShortcutDisplayMode,
} from "../domain/trees/node-shortcuts";
import { useBranchDisclosure } from "../features/tree-editor/hooks/useBranchDisclosure";
import {planTextReplacement,type ReplacementPlan} from "../domain/filtering/text-replacement";
import type {FilterRule} from "../domain/filtering/filtering";
import { nodeActionTargets } from "../domain/trees/bulk-branches";

export function useWorkspaceController() {
  const { confirmAction, chooseGroups } = useAppPrompts();
  const { language, activeLanguage, dataDictionary, theme, setLanguage, setTheme, t: $tr } = usePreferences();
  const preferences = useSettings();
  const ui = useWorkspaceUi($tr);
  const { busy, run, setError, setNotice } = ui;
  const dialogs = useDialogNavigation();
  const { modal, setModal, ops, setOps, openChildModal } = dialogs;

  // Account actions refresh the library only after the user acts or an effect runs.
  const account = useWorkspaceAccount({
    modal,
    setModal,
    language,
    run,
    setNotice,
    refreshWorkspace: () => library.workspace(),
  });
  const { user, setUser, protect } = account;
  const actor = user
    ? auditDisplayName(
        preferences.ready && preferences.owner === user.id
          ? preferences.values[displayProfileKey]
          : null,
        user.email,
      )
    : undefined;
  const sourceEditor = useTreeEditor(user, setError, actor);
  const propertyEditor = useTreeEditor(user, setError, actor);
  const [typeDetailsId, setTypeDetailsId] = useState<string | null>(null);
  const [externalPropertySource, setExternalPropertySource] = useState<Tree | null>(null);
  const externalReturn = useRef<(() => void) | null>(null);
  const previousPropertyLocation = useRef<{ sourceId: string; returnTo: (() => void) | null } | null>(null);
  const canReadCode = canAccessCodeTree(user);
  const [requestedSystemTree, setSystemTree] = useState<SystemTreeKind | null>(null);
  const systemTree = requestedSystemTree && canOpenSystemTree(requestedSystemTree, canReadCode, !!user && !user.must_change) ? requestedSystemTree : null;
  const permissionAsset=usePermissionAssetTree(systemTree==="permissions",user?.id,user?.email,$tr);
  const systemLeaveGuard = useRef<((action: () => void, onCancel?: () => void) => void) | null>(null);
  useEffect(() => {
    if (requestedSystemTree && !systemTree) setSystemTree(null);
  }, [requestedSystemTree, systemTree]);
  useEffect(() => { setSystemTree(null); }, [user?.id]);
  const codeAccessRef = useRef(canReadCode);
  codeAccessRef.current = canReadCode;
  const blockedCodeProjection = (externalPropertySource?.id === "system-code" || externalPropertySource?.id === "system-users") && !canReadCode;
  useEffect(() => {
    if (!blockedCodeProjection) return;
    propertyEditor.setTree(null);
    propertyEditor.setDirty(false);
    propertyEditor.setPast([]);
    propertyEditor.setFuture([]);
    setExternalPropertySource(null);
    externalReturn.current = null;
    previousPropertyLocation.current = null;
  }, [blockedCodeProjection]);
  const showPropertyEditor = !!propertyEditor.tree && !blockedCodeProjection;
  const propertySource = showPropertyEditor ? externalPropertySource ?? sourceEditor.tree : null;
  const editor = showPropertyEditor ? propertyEditor : sourceEditor;
  const { tree, owned, canEdit, dirty, setDirty, setPast, setFuture } = editor;
  // Route only actual library trees to the primary editor; the property view
  // has an independent history, presentation, and recovery draft.
  const setTree: Setter<Tree | null> = (value) => {
    const next = typeof value === "function" ? value(tree) : value;
    if (isPropertyTree(next)) propertyEditor.setTree(next);
    else {
      propertyEditor.setTree(null);
      setExternalPropertySource(null);
      externalReturn.current = null;
      previousPropertyLocation.current = null;
      sourceEditor.setTree(next);
      if (propertySource && next?.id !== propertySource.id) {
        sourceEditor.setDirty(false);
        sourceEditor.setPast([]);
        sourceEditor.setFuture([]);
      }
    }
  };
  const commit: typeof editor.commit = (nodes, definitions, relations, levels) => {
    if (!propertySource || !tree) return editor.commit(nodes, definitions, relations, levels);
    try {
      if (isLockedPropertySource(propertySource) && nodes.length !== tree.nodes.length)
        throw Error(messages.propertyTreeFixedRows);
      validatePropertyRowOptionChanges(tree.nodes, nodes);
      return propertyEditor.commit(
        preparePropertyRows(tree.nodes, nodes, isTypePropertySource(propertySource)),
        tree.propertyDefinitions,
        undefined,
      );
    } catch (error) {
      setError((error as Error).message);
      return false;
    }
  };

  const latestTree = useRef(tree);
  latestTree.current = tree;
  const library = useWorkspaceLibrary({
    user,
    setUser,
    loadPreferences: preferences.load,
    modal,
    setModal,
    openChildModal,
    latestTree,
    setTree,
    busy,
    protect,
    run,
    setError,
    setNotice,
  });
  const { types, workspace } = library;
  const activeType = types.find((type) => type.id === tree?.type) || baseTypes[0];
  const taskCollaboration = useTaskCollaboration(tree, user, activeType.semantics === "tasks");
  const filterSession = useTreeFilterSession(user?.id ?? null);
  const initializedDefault = useRef<string|null>(null);
  useEffect(() => {
    if (!tree) { initializedDefault.current=null; return; }
    if (!preferences.ready || preferences.owner !== (user?.id ?? null)) return;
    const token=JSON.stringify([preferences.owner,tree.id]);
    if (initializedDefault.current===token) return;
    initializedDefault.current=token;
    if (tree.owner===user?.id || !tree.sharedDefaultView) return;
    const v=tree.sharedDefaultView;
    const initial=!Object.hasOwn(preferences.values,"tree:"+tree.id+":view");
    for (const [key,value] of Object.entries(sharedDefaultPreferences(tree.id,v,preferences.values,tree.type)))
      preferences.set(key,value);
    if (initial) {
      const session=filterSession.forTree(tree.id);
      session.setSearch(v.search);session.setSearchOptions(v.searchOptions);
      session.setSort(v.sort);session.setFilters(v.filters);
    }
  },[tree?.id,tree?.sharedDefaultView,preferences.ready,preferences.owner,user?.id]);
  const [treeGridColumns, setTreeGridColumns] = useSavedState<number | undefined>(
    "tree:"+(tree?.id??"none")+":gridColumns",undefined);

  const [restoredVisit,setRestoredVisit]=useState<{treeId:string;id:string}|null>(null);
  const viewFormatting = useViewFormatting(tree?.id);
  const presentation = useTreePresentation(
    tree,
    types,
    user?.id ?? null,
    undefined,
    taskCollaboration.assignee,
    filterSession,
    viewFormatting.outlineFormat.filteredHierarchy === true,
    () => markNavigation(tree?.id), restoredVisit,
    viewFormatting.outlineFormat.sortWithinTree === true,
  );
  const {
    scope,
    selected,
    view,
    favoritesOnly,
    setSelected,
    setScope,
    setExpanded,
    definitions,
    setDisplayLimit,
    clearFilters,
    filteredTreeNodes,
  } = presentation;
  const [sidebar, setSidebar] = useMobileSidebar();
  const [showProps, setShowProps] = useSavedState(
    "tree:" + (tree?.id || "none") + ":propertyPanel",
    true,
  );
  const [desktopInspectorCollapsed, setDesktopInspectorCollapsed] = useDeviceState(
    "desktopInspectorCollapsed",
    true,
  );
  const movement = useBranchMovement({
    tree,
    owned: canEdit,
    commit,
    favoritesOnly: favoritesOnly || presentation.flatShortcutView || presentation.projectedFilteredHierarchy,
    flatShortcutView: presentation.flatShortcutView,
    filterEligibleIds: presentation.filterEligibleIds,
    view,
    outlineRows: presentation.outlineRows,
    visibleRows: presentation.visibleRows,
    displayLimit: presentation.displayLimit,
    expanded: presentation.expanded,
    setExpanded,
    setScope,
    setSelected,
    setError,
    confirmRepresentation: (question, submitLabel) =>
      confirmAction(question, false, { submitLabel }),
  });
  const { setMultiIds } = movement;

  function setShortcutMode(mode: ShortcutDisplayMode) {
    presentation.setShortcutMode(mode);
    if (mode === "all" || !tree) return;
    setMultiIds((prior) => {
      if (!prior.size) return prior;
      const originals = mode === "linked" ? shortcutOriginalIds(tree.nodes) : undefined;
      const hidden = new Set(
        tree.nodes
          .filter((node) => !nodeShortcutIsVisible(node, mode, undefined, originals))
          .map((node) => node.id),
      );
      const next = new Set([...prior].filter((id) => !hidden.has(id)));
      return next.size === prior.size ? prior : next;
    });
  }

  function toggleFavoriteForNode(id: string) {
    if (!tree || !presentation.favoritesReady || presentation.filterContextIds?.has(id)) return;
    if (!canEdit || !movement.multiIds.has(id)) {
      presentation.toggleFavorite(id);
      return;
    }
    const makeFavorite = !presentation.favoriteIds.has(id);
    const changed = new Set(
      [...nodeActionTargets(tree.nodes, movement.multiIds, id)].filter(
        (key) => presentation.favoriteIds.has(key) !== makeFavorite,
      ),
    );
    if (changed.size)
      editor.recordViewChange(
        () => presentation.setFavoriteNodes(changed, !makeFavorite),
        () => presentation.setFavoriteNodes(changed, makeFavorite),
      );
  }

  const toggleBranchForNode = useBranchDisclosure({
    tree,
    view,
    canvasRef: movement.canvasRef,
    outlineRows: presentation.outlineRows,
    visibleRows: presentation.visibleRows,
    displayLimit: presentation.displayLimit,
    setDisplayLimit,
    toggle: presentation.toggle,
  });

  // Draft restore uses the same leave guard as other changes of tree.
  const drafts = useDraftWorkflow({
    tree,
    user,
    owned,
    dirty,
    modal,
    setModal,
    setTree,
    setDirty,
    setPast,
    setFuture,
    protect,
    run,
    workspace,
    $tr,
    requestLeave: (action): void => navigation.requestLeave(action),
    openTree: (id, force): Promise<void> => navigation.openTree(id, force),
    restoreProjectedDraft: async (item: Draft, isCurrent) => {
      const id = propertySourceId(item.treeId);
      if (!id) return false;
      const original = await readPropertySource(id);
      if (!isCurrent()) return true;
      if (
        !user ||
        (!generatedPropertySourceIds.has(id) && original.owner !== user.id) ||
        item.owner !== user.id ||
        original.version !== item.baseVersion
      )
        throw Error(messages.theOriginalTreeHasChangedRestoreThe);
      const clean = projectedPropertyTree(original);
      const nodes = isLockedPropertySource(original)
        ? restoreLockedPropertyRows(clean, item.tree)
        : preparePropertyRows(clean.nodes, isTypePropertySource(original) ? migrateTypeTemplateRows(item.tree.nodes) : item.tree.nodes, isTypePropertySource(original));
      if (isLockedPropertySource(original) && clean.nodes.length !== nodes.length)
        throw Error(messages.propertyTreeFixedRows);
      // Recovery of the currently displayed draft must not lose its route
      // back. A draft opened elsewhere starts a fresh property navigation.
      if (latestTree.current?.id !== item.treeId) {
        previousPropertyLocation.current = null;
        externalReturn.current = null;
      }
      if (generatedPropertySourceIds.has(id) || isTypePropertySource(original)) {
        setExternalPropertySource(original);
      } else {
        setExternalPropertySource(null);
        sourceEditor.setTree(original);
        sourceEditor.setDirty(false);
        sourceEditor.setPast([]);
        sourceEditor.setFuture([]);
      }
      propertyEditor.setTree({
        ...clean,
        nodes,
        propertyViewBaseline: item.tree.propertyViewBaseline ?? clean.propertyViewBaseline,
      });
      propertyEditor.setDirty(true);
      propertyEditor.setPast([]);
      propertyEditor.setFuture([]);
      setMultiIds(new Set());
      setSidebar(false);
      setModal(null);
      return true;
    },
  });
  const directEntryLeaveGuard = useRef<null | ((destination?: "view" | "check") => boolean)>(null);
  const [replacementDraft,setReplacementDraft]=useState<{plan:ReplacementPlan;searchSignature:string;treeSnapshot:Tree}|null>(null);
  const canTextReplace=!!tree&&canEdit&&!propertySource&&!isMetaTree(tree)&&!tree.id.startsWith("system-")&&!presentation.flatShortcutView&&!presentation.searchOptions.logic&&!presentation.smartSearchEnabled;
  const replacementSignature=JSON.stringify([tree?.id,scope,presentation.search,presentation.searchOptions,presentation.filters,favoritesOnly,activeLanguage]);
  const replacementCurrent=!!replacementDraft&&replacementDraft.treeSnapshot===tree&&replacementDraft.searchSignature===replacementSignature&&canTextReplace;
  const textReplacement=replacementCurrent?replacementDraft!.plan:null;
  function previewTextReplacement(field:string,rule:FilterRule,replacement:string){
    if(!canTextReplace||!tree||busy||directEntryLeaveGuard.current||presentation.filterErrors.length){setError(messages.textReplaceUnsupported);return false;}
    try{
      const eligible=new Set(presentation.visibleRows.filter(({node})=>presentation.matchingExportFilters(node)).map(({node})=>node.id));
      const plan=planTextReplacement(tree,eligible,field,rule,replacement,activeLanguage,dataDictionary);
      setReplacementDraft({plan,searchSignature:replacementSignature,treeSnapshot:tree});
      return true;
    }catch(error){setError((error as Error).message);return false;}
  }
  function cancelTextReplacement(){setReplacementDraft(null);}
  function confirmTextReplacement(){
    if(!replacementCurrent||!textReplacement||!tree||busy||directEntryLeaveGuard.current){setReplacementDraft(null);setError(messages.textReplaceStale);return false;}
    if(!commit(textReplacement.nodes))return false;
    setReplacementDraft(null);setNotice(messages.textReplaceComplete);return true;
  }
  useEffect(()=>{
    if(replacementDraft&&!replacementCurrent)setReplacementDraft(null);
  },[replacementDraft,replacementCurrent]);

  const navigation = useWorkspaceNavigation({
    directEntryLeaveGuard,
    tree,
    user,
    owned,
    dirty,
    busy,
    setTree,
    setDirty,
    setPast,
    setFuture,
    setSidebar,
    setMultiIds,
    clearFilters: (id) => filterSession.forTree(id ?? tree?.id).clear(),
    setError,
    setModal,
    protect,
    run,
    workspace,
    drafts,
    save: (): Promise<boolean> => saveActiveTree(),
    readProjectedTree: async (id) => {
      const originalId = propertySourceId(id);
      if (!originalId) return undefined;
      if (originalId.startsWith("meta_") && (!user || originalId !== metaTreeId(user.id))) throw Error(messages.treeUnavailable);
      const original = await readPropertySource(originalId);
      if (generatedPropertySourceIds.has(originalId) || isTypePropertySource(original)) setExternalPropertySource(original);
      else {
        setExternalPropertySource(null);
        sourceEditor.setTree(original);
        sourceEditor.setDirty(false);
        sourceEditor.setPast([]);
        sourceEditor.setFuture([]);
      }
      return projectedPropertyTree(original);
    },
    onDiscardInPlace: () => {
      if (clipboard.clipboard?.cut && clipboard.clipboard.tree === tree?.id) clipboard.cancelCut();
    },
    onHome: (): void => { setSystemTree(null); treeLink.clear(); },
    onLogout: () => setUser(null),
  });
  const visibleVisitId = systemTree ? "system-" + systemTree : tree?.id ?? null;
  const treeLink = useWorkspaceTreeLink({
    treeId: visibleVisitId,
    location: visibleVisitId ? treeVisitLocation(preferences.values["tree:"+visibleVisitId+":view"]) : undefined,
    restoreLocation: (id,location) => {
      preferences.set("tree:"+id+":view", (stored:unknown) => ({
        ...(stored && typeof stored === "object" ? stored : {}), ...location,
      }));
      setRestoredVisit(location.selected ? {treeId:id,id:location.selected} : null);
    },
    ready: !library.loading && !busy && !user?.must_change && !modal && !navigation.leaveOpen && !navigation.leaving,
    viewerId: user?.id ?? null,
    openLinkedTree: navigation.openLinkedTree,
    openHistoryTree: openWorkspaceVisit,
  });
  function markNavigation(id = visibleVisitId ?? undefined) {
    if(id && id===visibleVisitId && preferences.ready && preferences.owner===(user?.id??null)) treeLink.markLocation(id);
  }
  const { requestLeave, openTree } = navigation;
  // The actual visible workspace, not its retained underlying editor, is the
  // navigation destination. Use the same guarded opener for Back and Forward.
  function openWorkspaceVisit(id: string, location?:TreeVisitLocation): Promise<"opened" | "unavailable" | "error" | "cancelled"> {
    if (busy || navigation.leaving || navigation.leaveOpen || location && (!preferences.ready || preferences.owner!== (user?.id??null))) return Promise.resolve("cancelled");
    const kind = /^system-(interface|operations|tests|code|permissions|users)$/.exec(id)?.[1] as SystemTreeKind | undefined;
    const source = propertySourceId(id);
    if (kind && !canOpenSystemTree(kind, canReadCode, !!user && !user.must_change)) return Promise.resolve("unavailable");
    if (source && (!user || user.must_change || ((source === "system-code" || source === "system-users") && !canReadCode))) return Promise.resolve("unavailable");
    if ((kind && systemTree === kind) || (!systemTree && tree?.id === id)) {
      if(!kind && location && location.view!==view && location.view!=="tree" && location.view!=="table" && directEntryLeaveGuard.current?.("view")===false) return Promise.resolve("cancelled");
      return Promise.resolve("opened");
    }
    return new Promise(resolve => {
      const enter = async () => {
        if (kind) {
          if (systemTree) { setSystemTree(kind); resolve("opened"); return; }
          requestLeave(async () => {
            // A save/draft/discard decision must not leave a dirty hidden editor.
            if (dirty && tree) {
              const ok = await run(async () => {
                const restored = propertySource ? projectedPropertyTree(await readPropertySource(propertySource.id)) : await readPropertySource(tree.id);
                setTree(restored);
                setDirty(false); setPast([]); setFuture([]);
              });
              if (!ok) { resolve("error"); return; }
            }
            setSystemTree(kind);
            resolve("opened");
          }, () => resolve("cancelled"));
          return;
        }
        try {
          const outcome = await navigation.openHistoryTree(id);
          if (outcome === "opened") {
            if (source) {
              previousPropertyLocation.current = null;
              const origin = /^system-(interface|operations|tests|code|permissions|users)$/.exec(source)?.[1] as SystemTreeKind | undefined;
              externalReturn.current = origin ? () => setSystemTree(origin) : null;
            }
            setSystemTree(null);
          }
          resolve(outcome);
        } catch { resolve("error"); }
      };
      if (systemTree && systemLeaveGuard.current) {
        systemLeaveGuard.current(() => { void enter(); }, () => resolve("cancelled"));
      } else void enter();
    });
  }

  function projectedPropertyTree(original: Tree, values = preferences.values) {
    const semantic = types.find((type) => type.id === original.type)?.semantics || "content";
    const mobile = typeof matchMedia === "function" && matchMedia("(max-width: 760px)").matches;
    const projected = makePropertyTree(original, semantic, original.owner === user?.id && !isMetaTree(original), $tr);
    return addPropertyViewValues(
      generatedPropertySourceIds.has(original.id) && user && !user.must_change
        ? { ...projected, owner: user.id } : projected,
      original,
      values,
      semantic === "quiz",
      mobile,
    );
  }
  async function readPropertySource(id: string): Promise<Tree> {
    if (id === canonicalPropertySourceId) return canonicalPropertySource();
    const typeId = typePropertySourceId(id);
    if (typeId !== null) {
      const data = await api("/api/workspace");
      const type = (data.types as PropertySchemaType[]).find(t => t.id === typeId);
      if (!type) throw Error(messages.treeTypeNotFound);
      return makeTypePropertySource(type, displayTreeTypeName(type, activeLanguage, $tr));
    }
    if ((id === "system-code" || id === "system-users") && !canAccessCodeTree(user)) throw Error(messages.administratorsOnly);
    if (generatedPropertySourceIds.has(id)) {
      return makeSystemTree(
        id.slice("system-".length) as SystemTreeKind, $tr,
        normalizeManagementConfig(preferences.values[managedConfigKey]), {},
        canAccessCodeTree(user),
        typeof matchMedia === "function" && matchMedia("(max-width: 760px)").matches ? "compact" : "desktop",
        activeLanguage,
      ).tree;
    }
    return await api(id.startsWith("meta_") ? "/api/meta" : "/api/trees?id=" + encodeURIComponent(id));
  }
  function openAdvancedPropertyTree(original: Tree, onReturn?: () => void) {
    if ((original.id === "system-code" || original.id === "system-users") && !canAccessCodeTree(user)) return;
    if ((!generatedPropertySourceIds.has(original.id) && !isTypePropertySource(original)) || busy || propertySource?.id === original.id) return;
    const previous = !onReturn && propertySource
      ? { sourceId: propertySource.id, returnTo: externalReturn.current }
      : null;
    setModal(null);
    requestLeave(async () => {
      await run(async () => {
        if ((original.id === "system-code" || original.id === "system-users") && !codeAccessRef.current) return;
        // The ordinary workspace is retained underneath the generated property
        // projection. Do not retain edits the user just chose to discard/draft.
        if (dirty && !propertySource && sourceEditor.tree) {
          sourceEditor.setTree(await readPropertySource(sourceEditor.tree.id));
          sourceEditor.setDirty(false);
          sourceEditor.setPast([]);
          sourceEditor.setFuture([]);
        }
        setExternalPropertySource(original);
        externalReturn.current = onReturn ?? null;
        previousPropertyLocation.current = previous;
        const projected = projectedPropertyTree(original);
        propertyEditor.setTree(projected);
        propertyEditor.setDirty(false);
        propertyEditor.setPast([]);
        propertyEditor.setFuture([]);
        setMultiIds(new Set());
        setSidebar(false);
        if (projected.owner === user?.id) await drafts.promptForDraft(projected.id);
      });
    });
  }
  function openTypePropertyTree(type: PropertySchemaType) {
    if (baseTypes.some(t=>t.id===type.id) || !user || type.owner !== user.id) {
      setTypeDetailsId(type.id);
      openChildModal("typeDetails");
      return;
    }
    openAdvancedPropertyTree(makeTypePropertySource(type, displayTreeTypeName(type, activeLanguage, $tr)), () => setModal("types"));
  }
  async function deleteTreeType(id: string) {
    const type = types.find(t=>t.id===id);
    if (!user || !type || !("owner" in type) || type.owner!==user.id || baseTypes.some(t=>t.id===id) || busy) return;
    if (directEntryLeaveGuard.current?.()===false) return;
    if (!(await confirmAction(typeName(type)+"\n"+$tr(messages.deleteTreeTypeConfirm),true,
      {submitLabel:$tr(messages.deleteTreeType)}))) return;
    await run(async()=>{
      await api("/api/workspace",{action:"deleteType",id});
      const sourceId=typePropertySourcePrefix+id;
      if (propertySource?.id===sourceId) {
        setExternalPropertySource(null);
        externalReturn.current=null;
        previousPropertyLocation.current=null;
        propertyEditor.setTree(null);
        propertyEditor.setDirty(false);
        propertyEditor.setPast([]);
        propertyEditor.setFuture([]);
        setMultiIds(new Set());
        setModal("types");
      }
      await drafts.clearAfterSave(propertyTreePrefix+sourceId);
      await workspace();
      setNotice(messages.typeDeleted);
    });
  }
  function openPropertyTree() {
    if (!tree || propertySource || busy) return;
    const original = tree;
    setModal(null);
    requestLeave(async () => {
      await run(async () => {
        // If leaving changed content, respect the save/draft/discard choice.
        const source: Tree = dirty
          ? await readPropertySource(original.id)
          : original;
        if (dirty) {
          sourceEditor.setTree(source);
          sourceEditor.setDirty(false);
          sourceEditor.setPast([]);
          sourceEditor.setFuture([]);
        }
        const projected = projectedPropertyTree(source);
        propertyEditor.setTree(projected);
        propertyEditor.setDirty(false);
        propertyEditor.setPast([]);
        propertyEditor.setFuture([]);
        setMultiIds(new Set());
        setSidebar(false);
        if (source.owner === user?.id) await drafts.promptForDraft(projected.id);
      });
    });
  }
  function returnToPropertySource() {
    if (!propertySource) return;
    setModal(null);
    requestLeave(async () => {
      const previous = previousPropertyLocation.current;
      if (previous) {
        // A canonical schema may have been opened while viewing another
        // property's schema. Reproject its saved source instead of dropping
        // back to the library or retaining a stale, discarded edit.
        await run(async () => {
          const original = await readPropertySource(previous.sourceId);
          if (generatedPropertySourceIds.has(original.id) || isTypePropertySource(original)) setExternalPropertySource(original);
          else {
            setExternalPropertySource(null);
            sourceEditor.setTree(original);
            sourceEditor.setDirty(false);
            sourceEditor.setPast([]);
            sourceEditor.setFuture([]);
          }
          externalReturn.current = previous.returnTo;
          previousPropertyLocation.current = null;
          const projected = projectedPropertyTree(original);
          propertyEditor.setTree(projected);
          propertyEditor.setDirty(false);
          propertyEditor.setPast([]);
          propertyEditor.setFuture([]);
          setMultiIds(new Set());
          setSidebar(false);
          if (projected.owner === user?.id) await drafts.promptForDraft(projected.id);
        });
        return;
      }
      const afterReturn = externalReturn.current ?? (isTypePropertySource(propertySource) ? () => setModal("types") : null);
      externalReturn.current = null;
      setExternalPropertySource(null);
      propertyEditor.setTree(null);
      propertyEditor.setDirty(false);
      propertyEditor.setPast([]);
      propertyEditor.setFuture([]);
      setMultiIds(new Set());
      setSidebar(false);
      afterReturn?.();
    });
  }
  async function saveActiveTree(): Promise<boolean> {
    if (!propertySource || !tree) return treeActions.save();
    if (!owned || !user) return false;
    let next: Tree, viewChanges: Record<string, unknown>;
    const locked = isLockedPropertySource(propertySource);
    try {
      if (locked) {
        const baseline = projectedPropertyTree(propertySource);
        preparePropertyRows(baseline.nodes, tree.nodes);
        if (baseline.nodes.length !== tree.nodes.length) throw Error(messages.propertyTreeFixedRows);
      }
      next = locked ? propertySource : applyPropertyTree(propertySource, tree);
      viewChanges = propertyViewChanges(
        tree,
        propertySource,
        preferences.values,
        types.find((type) => type.id === propertySource.type)?.semantics === "quiz",
        typeof matchMedia === "function" && matchMedia("(max-width: 760px)").matches,
      );
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
    const retained = new Set(
      definitionEntries(next.propertyDefinitions ?? []).map((d) => d.definition.id),
    );
    const losesValues = (props: Node["props"]): boolean =>
      props.some((p) => !retained.has(p.id) || losesValues(p.children));
    if (
      !locked && propertySource.nodes.some((n) => losesValues(n.props)) &&
      !(await confirmAction($tr(messages.deletingADefinitionOrChangingItsType), true))
    )
      return false;
    return run(async () => {
      const changed =
        JSON.stringify(next.nodes) !== JSON.stringify(propertySource.nodes) ||
        JSON.stringify(next.propertyDefinitions) !==
          JSON.stringify(propertySource.propertyDefinitions);
      const result = changed && isTypePropertySource(next)
        ? await api("/api/workspace", {
            action: "typeProperties",
            id: typePropertySourceId(next.id),
            version: next.version,
            propertyDefinitions: next.propertyDefinitions,
          })
        : changed && isMetaTree(next)
        ? await api("/api/meta", {id:next.id,metaSnapshot:next.metaSnapshot,color:next.color,nodes:next.nodes,propertyDefinitions:next.propertyDefinitions}, "PUT")
        : changed
        ? await api(
            "/api/trees",
            {
              id: next.id,
              name: next.name,
              nameVariants:
                next.localizedName?.source === next.name ? next.localizedName.variants : undefined,
              color: next.color,
              folder: next.folder,
              type: next.type,
              nodes: next.nodes,
              propertyDefinitions: next.propertyDefinitions,
              taskStages: next.taskStages ?? null,
              examPlan: next.examPlan,
              nodeLevels: next.nodeLevels,
              relationTypes: next.relationTypes ?? null,
              version: next.version,
            },
            "PUT",
          )
        : { version: next.version, nodeAudit: next.nodeAudit };
      if (result.proposed) throw Error(messages.notAllowed);
      const saved = changed && isMetaTree(next) ? result as Tree : {
        ...next,
        version: result.version,
        nodeAudit: result.nodeAudit,
        draftNodeAudit: undefined,
      };
      if (generatedPropertySourceIds.has(saved.id) || isTypePropertySource(saved)) setExternalPropertySource(saved);
      else {
        sourceEditor.setTree(saved);
        sourceEditor.setDirty(false);
        sourceEditor.setPast([]);
        sourceEditor.setFuture([]);
      }
      for (const [key, value] of Object.entries(viewChanges)) preferences.set(key, value);
      propertyEditor.setTree(
        projectedPropertyTree(saved, { ...preferences.values, ...viewChanges }),
      );
      propertyEditor.setDirty(false);
      propertyEditor.setPast([]);
      propertyEditor.setFuture([]);
      await drafts.clearAfterSave(tree.id);
      setNotice(messages.treeSaved);
      await workspace();
    });
  }

  const nativeClose = useEffectEvent((event: Event & { finish?: () => void }) => {
    if (!event.finish) return;
    event.preventDefault();
    if (
      busy ||
      navigation.leaving ||
      navigation.leaveOpen ||
      directEntryLeaveGuard.current?.() === false
    )
      return;
    const finish = event.finish;
    if (dirty) requestLeave(finish);
    else
      void confirmAction($tr(messages.confirmCloseAghsan), false, {
        submitLabel: $tr(messages.close),
      }).then((confirmed) => {
        if (confirmed) finish();
      });
  });
  useEffect(() => {
    const listener = (event: Event) => nativeClose(event);
    window.addEventListener("aghsan:native-close", listener);
    return () => window.removeEventListener("aghsan:native-close", listener);
  }, []);

  const clipboard = useBranchClipboard({
    tree,
    owned,
    canEdit,
    dirty,
    commit,
    revealBranchMove: movement.revealBranchMove,
    setOps,
    setSelected,
    setMultiIds,
    workspace,
    openTree,
    run,
    setError,
    setNotice,
  });
  // A cut only changes the rendered rows until paste commits the move.
  const cutRows =
    clipboard.clipboard?.cut && clipboard.clipboard.tree === tree?.id
      ? {
          visibleRows: presentation.visibleRows.filter(
            ({ node }) => !clipboard.clipboardIds.has(node.id),
          ),
          outlineRows: presentation.outlineRows.filter(
            ({ node }) => !clipboard.clipboardIds.has(node.id),
          ),
          tableOccurrenceRows:presentation.tableOccurrenceRows.filter(({node})=>!clipboard.clipboardIds.has(node.id)),
          outlineOccurrenceRows:presentation.outlineOccurrenceRows.filter(({node})=>!clipboard.clipboardIds.has(node.id)),
        }
      : undefined;
  const treeActions = useTreeActions({
    tree,
    owned,
    canEdit,
    dirty,
    user,
    types,
    run,
    protect,
    requestLeave,
    workspace,
    openTree,
    setTree,
    setDirty,
    setPast,
    setFuture,
    setMultiIds,
    clearClipboard: () => clipboard.setClipboard(null),
    setFilters: presentation.setFilters,
    setSort: presentation.setSort,
    setSearchOptions: presentation.setSearchOptions,
    filteredTreeNodes,
    clearSavedDraft: drafts.clearAfterSave,
    setModal,
    setOps,
    setError,
    setNotice,
    $tr,
    language,
  });
  const nodeForm = useNodeForm({
    tree,
    owned: canEdit,
    commit,
    busy,
    activeColor: activeType.color,
    run,
    scope,
    selected,
    setScope,
    setSelected,
    setExpanded,
    ops,
    setOps,
    setModal,
    openChildModal,
    setError,
    $tr,
  });
  const assistant = useWorkspaceAssistant({
    clearFilters,
    modal,
    tree,
    owned,
    commit,
    scope,
    latestTree,
    language,
    run,
    setNotice,
  });
  const exportFlow = useExportWorkflow({
    tree,
    activeType,
    language,
    keys: presentation.keys.filter((key) => key !== taskAssigneeColumn),
    tablePresentation:{
      ...presentation,
      rows:presentation.repeatedSortKey?(cutRows?.tableOccurrenceRows??presentation.tableOccurrenceRows):(cutRows?.visibleRows??presentation.visibleRows),
      operations:!!propertySource&&!!presentation.tableColumns.operationsTable,
    },
    matchingExportFilters: presentation.matchingExportFilters,
    compareExportNodes: presentation.compareExportNodes,
    sortWithinTree: presentation.sortWithinTree,
    exportVisibleNodes: presentation.exportVisibleNodes,
    favoriteIds: presentation.favoriteIds,
    run,
    setNotice,
    modal,
    multiIds: movement.multiIds,
    dirty,
    rootName: $tr(messages.mainLibrary),
    filterSession,
  });
  const importFlow = useImportWorkflow({
    tree,
    scope,
    definitions,
    owned,
    dirty,
    busy,
    language,
    newTreeType: treeActions.newTree.type,
    isCurrentTree: (snapshot) => latestTree.current === snapshot,
    protect,
    run,
    requestLeave,
    openImportDialog: openChildModal,
    closeImportDialog: () => setModal(null),
    refreshLibrary: workspace,
    openImportedTree: (id) => openTree(id, true),
    refreshManagement: (id) => openTree(id, true),
    filterSession,
    setNotice,
    applyInsertion(insertion, parent, relations) {
      if (!commit(insertion.nodes, insertion.propertyDefinitions, relations)) return false;
      if (parent) setExpanded((prev) => new Set([...prev, parent]));
      setScope(parent);
      setSelected(insertion.roots[0] || null);
      return true;
    },
  });
  // Explicit native Share intents provide text or opaque descriptors for files.
  // Queue until the account and editor are ready; never read/upload media on receipt.
  const [incomingText,setIncomingText]=useState("");
  const [incomingFiles,setIncomingFiles]=useState<NativeSharedFile[]>([]);
  const activeSharedFiles=useRef<NativeSharedFile[]>([]);
  const shareAuthRequested=useRef(false);
  const shareOwner=useRef<string|null>(null);
  useEffect(()=>{
    const receive=()=>{
      const host=window as NativeShareHost;
      const value=host.__aghsanIncomingLinks;
      delete host.__aghsanIncomingLinks;
      if(typeof value==="string"&&value.trim()&&value.length<=70000){
        shareAuthRequested.current=false;
        setIncomingText(old=>[old,value].filter(Boolean).join("\n").slice(0,70000));
      }
      const files=incomingNativeFiles(host.__aghsanIncomingFiles);
      delete host.__aghsanIncomingFiles;
      if(files.length){
        shareAuthRequested.current=false;
        setIncomingFiles(old=>{
          const active=activeSharedFiles.current;
          const next=[...old];let total=[...next,...active].reduce((sum,file)=>sum+file.size,0);
          for(const file of files)if(!active.some(f=>f.id===file.id)&&!next.some(f=>f.id===file.id)&&next.length+active.length<maxSharedFiles&&total+file.size<=maxSharedBytes){next.push(file);total+=file.size;}
          return next;
        });
      }
    };
    window.addEventListener("aghsan:incoming-links",receive);
    window.addEventListener("aghsan:incoming-files",receive);
    receive();
    return()=>{window.removeEventListener("aghsan:incoming-links",receive);window.removeEventListener("aghsan:incoming-files",receive);};
  },[]);
  useEffect(()=>{
    const owner=user?.id??null;
    const previous=shareOwner.current;
    shareOwner.current=owner;
    if(nativeShareCrossedAccount(previous,owner)){
      const host=window as NativeShareHost;
      for(const file of [...incomingFiles,...activeSharedFiles.current])host.aghsanReleaseSharedFile?.(file.id);
      activeSharedFiles.current=[];
      shareAuthRequested.current=false;
      setIncomingFiles([]);setIncomingText("");
      importFlow.clearAccountImport();
      if(modal==="import"||modal==="importPreview"||modal==="importArchivePreview")setModal(null);
      return; // Do not process the prior account's queue in this render.
    }
    if(!modal&&!busy&&importFlow.importSource?.imagePathRows){
      // A canceled complete image bundle must release its original File slices.
      importFlow.clearAccountImport();
    }
    if(!modal&&activeSharedFiles.current.length){
      for(const file of activeSharedFiles.current)(window as NativeShareHost).aghsanReleaseSharedFile?.(file.id);
      activeSharedFiles.current=[];
    }
    if((!incomingText&&!incomingFiles.length)||library.loading||busy||modal||propertySource||navigation.leaveOpen||navigation.leaving||preferences.isolated)return;
    if(!user||user.must_change){
      if(!shareAuthRequested.current){shareAuthRequested.current=true;protect();}
      return;
    }
    if(directEntryLeaveGuard.current?.()===false)return;
    const intoCurrent=!!tree&&owned&&!isMetaTree(tree)&&!isPropertyTree(tree)&&!tree.id.startsWith("system-");
    // A group of media shares gets one preview and one explicit import.
    // Other formats still need their own parser/options, and stay queued.
    if(incomingFiles.length){
      const files=nextNativeShareFiles(incomingFiles);
      if(importFlow.start(intoCurrent,undefined,files)){
        activeSharedFiles.current=files;
        setIncomingFiles(old=>old.filter(candidate=>!files.some(file=>file.id===candidate.id)));
      }
    }else if(importFlow.start(intoCurrent,incomingText))setIncomingText("");
  },[incomingText,incomingFiles,library.loading,busy,modal,user,tree,owned,propertySource,navigation.leaveOpen,navigation.leaving,preferences.isolated]);
  const current = (tree && selected ? nodeIndex(tree.nodes).byId.get(selected) : null) || null;
  const typeName = (value: LibraryNameItem & { id: string }) =>
    displayTreeTypeName(value, activeLanguage, $tr);

  async function resetTreePreferences() {
    if (!tree) return;
    const id = tree.id;
    const selection = parsePreferenceReset(await chooseGroups($tr(messages.resetSelectionPrompt),
      resetSelectionGroups($tr, true), { title: $tr(messages.restoreThisTreeSDefaultSettings),
        submitLabel: $tr(messages.restoreThisTreeSDefaultSettings), tone: "warning" }), id);
    if (!selection || latestTree.current?.id !== id) return;
    await run(async () => {
      await preferences.resetTree(id, selection);
      if (selection.includes("filters")) clearFilters();
      if (selection.includes("navigation")) {
        setMultiIds(new Set());
        setDisplayLimit(200);
      }
      setModal(null);
      setNotice(messages.theTreeSDefaultSettingsHaveBeen);
    });
  }
  async function resetPreferences() {
    const selection = parsePreferenceReset(await chooseGroups($tr(messages.resetSelectionPrompt),
      resetSelectionGroups($tr), { title: $tr(messages.resetPreferencesToDefaults),
        submitLabel: $tr(messages.resetPreferencesToDefaults), tone: "warning" }));
    if (!selection) return;
    await run(async () => {
      await preferences.reset(selection);
      if (selection.includes("filters")) filterSession.clearAll();
      if (selection.includes("navigation")) {
        setMultiIds(new Set());
        setDisplayLimit(200);
      }
      setNotice(messages.defaultPreferencesRestored);
    });
  }

  // Keep the existing UI contract while feature workflows own their internals.
  return {
    ...ui,
    ...(tree && (tree.sharedDefaultView || treeGridColumns!==undefined) ? {
      gridColumns: treeGridColumns ?? tree.sharedDefaultView?.formats?.gridColumns ?? ui.gridColumns,
      setGridColumns: setTreeGridColumns,
    } : {}),
    ...account,
    ...editor,
    ...library,
    ...presentation,
    ...viewFormatting,
    ...dialogs,
    ...movement,
    ...navigation,
    linkedTreeUnavailable: treeLink.unavailable,
    markNavigation, restoredVisit,
    systemTree, setSystemTree, systemLeaveGuard, openWorkspaceVisit, permissionAsset,
    ...clipboard,
    ...cutRows,
    ...treeActions,
    tree,
    setTree,
    commit,
    propertySource,
    filterSession,
    openPropertyTree,
    openAdvancedPropertyTree,
    openTypePropertyTree,
    deleteTreeType,
    typeDetailsId,
    returnToPropertySource,
    // These are not actions on a standalone server tree.
    saveAs: propertySource
      ? async () => {
          setError(messages.propertyTreeOnlyDefinitions);
        }
      : treeActions.saveAs,
    visibility: propertySource
      ? async () => {
          setError(messages.propertyTreeOnlyDefinitions);
        }
      : treeActions.visibility,
    setModal: (next: Parameters<typeof setModal>[0]) => {
      if (next === "properties") {
        if (propertySource) returnToPropertySource();
        else openPropertyTree();
      } else if (
        propertySource &&
        typeof next === "string" &&
        [
          "treePermissions",
          "treeActivity",
          "treeName",
          "nodeLevels",
          "relationTypes",
          "chat",
        ].includes(next)
      )
        setError(messages.propertyTreeOnlyDefinitions);
      else setModal(next);
    },
    openChildModal: (next: string, restore?: (result?: string) => void, allowSame?: boolean) => {
      if (next === "properties") {
        if (propertySource) returnToPropertySource();
        else openPropertyTree();
      } else if (
        propertySource &&
        [
          "treePermissions",
          "treeActivity",
          "treeName",
          "nodeLevels",
          "relationTypes",
          "chat",
        ].includes(next)
      )
        setError(messages.propertyTreeOnlyDefinitions);
      else openChildModal(next, restore, allowSame);
    },
    directEntryLeaveGuard,
    canTextReplace,textReplacement,previewTextReplacement,cancelTextReplacement,confirmTextReplacement,
    setView: (target: Parameters<typeof presentation.setView>[0]): false | void => {
      if (
        target !== "table" &&
        target !== "tree" &&
        directEntryLeaveGuard.current?.("view") === false
      )
        return false;
      if(target!==presentation.view) markNavigation();
      presentation.setView(target);
    },
    save: (...args: Parameters<typeof treeActions.save>) =>
      directEntryLeaveGuard.current?.() === false ? Promise.resolve(false) : saveActiveTree(),
    ...nodeForm,
    addNode: (parent: string | null, kind?: "category" | "item") => {
      if (!propertySource || !tree) return nodeForm.addNode(parent, kind);
      if (isLockedPropertySource(propertySource)) {
        setError(messages.propertyTreeFixedRows);
        return;
      }
      const target = propertyCreationParent(tree.nodes, parent);
      // A folder/card scope might still point at an inherited field. Show
      // the actual destination so the newly created property is visible.
      if ((presentation.view === "grid" || presentation.view === "slides") && presentation.scope !== target)
        presentation.setScope(target);
      setError("");
      nodeForm.addNode(target, "item");
    },
    editNode: (node: Node) => {
      if (propertySource && isProtectedPropertyRow(node) && node.kind === "category") {
        setError(messages.propertyTreeFixedRows);
        return;
      }
      nodeForm.editNode(node);
    },
    ...assistant,
    ...exportFlow,
    draftTreeId: drafts.draftTreeId,
    setDraftTreeId: drafts.setDraftTreeId,
    draftItems: drafts.draftItems,
    draftStatuses: drafts.draftStatuses,
    clearDeletedTreeDrafts: drafts.clearDeletedTreeDrafts,
    draftError: drafts.draftError ? $tr(drafts.draftError) : "",
    deleteSavedDraft: drafts.deleteSavedDraft,
    restoreDraft: drafts.restoreDraft,
    language,
    theme,
    setLanguage,
    setTheme,
    $tr,
    preferences,
    taskCollaboration,
    sidebar,
    setSidebar,
    showProps,
    setShowProps,
    desktopInspectorCollapsed,
    setDesktopInspectorCollapsed,
    current,
    activeType,
    typeName,
    toggleFavoriteForNode,
    toggleBranchForNode,
    setShortcutMode,
    resetTreePreferences,
    resetPreferences,
    importFlow,
    startImport: importFlow.start,
  };
}

function useWorkspaceUi(translate: (message: string) => string) {
  const [gridColumns, setGridColumns] = useDeviceState("gridColumns", 0);
  const [inspectorSize, setInspectorSize] = useDeviceState("inspectorSize", 25);
  const [busy, setBusy] = useState(false);
  const [error, setErrorValue] = useState("");
  const [errorPinned,setErrorPinned] = useState(false);
  const setError = useCallback((value:string)=>{
    setErrorValue(value);
    setErrorPinned(false);
  },[]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if ((!notice && !error) || (error && errorPinned)) return;
    const timeout = setTimeout(() => {
      setNotice("");
      setError("");
    }, toastDuration);
    return () => clearTimeout(timeout);
  }, [notice, error, errorPinned, setError]);

  const run: Run = async (work) => {
    setBusy(true);
    setError("");
    try {
      await work();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.anErrorOccurred);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    gridColumns,
    setGridColumns,
    inspectorSize,
    setInspectorSize,
    busy,
    setBusy,
    run,
    // Translate at display time, even if the user changes language after the operation.
    error: error ? translate(error) : "",
    errorPinned,
    toggleErrorPin: () => setErrorPinned(prior=>!prior),
    setError,
    notice: notice ? translate(notice) : "",
    setNotice,
  };
}
