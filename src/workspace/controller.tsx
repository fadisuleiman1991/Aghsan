"use client";
import { useAppPrompts } from "../shared/ui/AppPrompts";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { toastDuration } from "../shared/ui/Toast";
import { messages } from "../shared/i18n/translations";
import type { LibraryNameItem } from "../domain/library/localized-library-name";
import { baseTypes, displayTreeTypeName, nodeIndex } from "../domain/trees/model";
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
import { useTreePresentation } from "../features/tree-editor/hooks/useTreePresentation";
import { useWorkspaceAssistant } from "../features/assistant/useWorkspaceAssistant";
import { useExportWorkflow } from "../features/export/useExportWorkflow";
import { useImportWorkflow } from "../features/import/useImportWorkflow";
import { useMobileSidebar } from "./hooks/useMobileSidebar";
import { useDialogNavigation } from "./hooks/useDialogNavigation";
import { useWorkspaceTreeLink } from "./navigation/useWorkspaceTreeLink";
import { useWorkspaceNavigation } from "./navigation/useWorkspaceNavigation";
import type { Run } from "./contracts";

import {
  nodeShortcutIsVisible,
  shortcutOriginalIds,
  type ShortcutDisplayMode,
} from "../domain/trees/node-shortcuts";
import { useBranchDisclosure } from "../features/tree-editor/hooks/useBranchDisclosure";
import { nodeActionTargets } from "../domain/trees/bulk-branches";

export function useWorkspaceController() {
  const { confirmAction } = useAppPrompts();
  const { language, activeLanguage, theme, setLanguage, setTheme, t: $tr } = usePreferences();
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
  const editor = useTreeEditor(user, setError, actor);
  const { tree, setTree, owned, canEdit, dirty, setDirty, setPast, setFuture, commit } = editor;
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
  const presentation = useTreePresentation(
    tree,
    types,
    user?.id ?? null,
    undefined,
    taskCollaboration.assignee,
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
  const viewFormatting = useViewFormatting(tree?.id);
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
    favoritesOnly: favoritesOnly || presentation.flatShortcutView,
    view,
    outlineRows: presentation.outlineRows,
    visibleRows: presentation.visibleRows,
    displayLimit: presentation.displayLimit,
    expanded: presentation.expanded,
    setExpanded,
    setScope,
    setSelected,
    setError,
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
    if (!tree || !presentation.favoritesReady) return;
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
  });
  const navigation = useWorkspaceNavigation({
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
    clearFilters,
    setError,
    setModal,
    protect,
    run,
    workspace,
    drafts,
    save: (): Promise<boolean> => treeActions.save(),
    onHome: (): void => treeLink.clear(),
  });
  const treeLink = useWorkspaceTreeLink({
    treeId: tree?.id ?? null,
    ready: !library.loading && !busy && !user?.must_change && !modal,
    viewerId: user?.id ?? null,
    openLinkedTree: navigation.openLinkedTree,
  });
  const { requestLeave, openTree } = navigation;
  const nativeClose = useEffectEvent((event: Event & { finish?: () => void }) => {
    if (!event.finish) return;
    event.preventDefault();
    if (busy || navigation.leaving || navigation.leaveOpen) return;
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
    workspace,
    openTree,
    run,
    setError,
    setNotice,
  });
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
    language,
    keys: presentation.keys.filter((key) => key !== taskAssigneeColumn),
    matchingExportFilters: presentation.matchingExportFilters,
    compareExportNodes: presentation.compareExportNodes,
    exportVisibleNodes: presentation.exportVisibleNodes,
    favoriteIds: presentation.favoriteIds,
    run,
    setNotice,
    modal,
    multiIds: movement.multiIds,
    dirty,
    rootName: $tr(messages.mainLibrary),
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
    setNotice,
    applyInsertion(insertion, parent, relations) {
      if (!commit(insertion.nodes, insertion.propertyDefinitions, relations)) return false;
      if (parent) setExpanded((prev) => new Set([...prev, parent]));
      setScope(parent);
      setSelected(insertion.roots[0] || null);
      return true;
    },
  });
  const current = (tree && selected ? nodeIndex(tree.nodes).byId.get(selected) : null) || null;
  const typeName = (value: LibraryNameItem & { id: string }) =>
    displayTreeTypeName(value, activeLanguage, $tr);

  async function resetTreePreferences() {
    if (!tree) return;
    await run(async () => {
      await preferences.resetTree(tree.id);
      clearFilters();
      setMultiIds(new Set());
      setDisplayLimit(200);
      setModal(null);
      setNotice(messages.theTreeSDefaultSettingsHaveBeen);
    });
  }
  async function resetPreferences() {
    if (
      !(await confirmAction($tr(messages.resetPreferencesToDefaultsTreesFoldersAnd), false, {
        submitLabel: $tr(messages.resetPreferencesToDefaults),
        tone: "warning",
      }))
    )
      return;
    await run(async () => {
      await preferences.reset();
      clearFilters();
      setNotice(messages.defaultPreferencesRestored);
    });
  }

  // Keep the existing UI contract while feature workflows own their internals.
  return {
    ...ui,
    ...account,
    ...editor,
    ...library,
    ...presentation,
    ...viewFormatting,
    ...dialogs,
    ...movement,
    ...navigation,
    linkedTreeUnavailable: treeLink.unavailable,
    ...clipboard,
    ...treeActions,
    ...nodeForm,
    ...assistant,
    ...exportFlow,
    draftTreeId: drafts.draftTreeId,
    setDraftTreeId: drafts.setDraftTreeId,
    draftItems: drafts.draftItems,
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
    openCardFaces: () => setModal("cardFaces"),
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
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!notice && !error) return;
    const timeout = setTimeout(() => {
      setNotice("");
      setError("");
    }, toastDuration);
    return () => clearTimeout(timeout);
  }, [notice, error]);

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
    setError,
    notice: notice ? translate(notice) : "",
    setNotice,
  };
}
