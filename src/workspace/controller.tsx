"use client";
import { useEffect, useRef, useState } from "react";
import { messages } from "../shared/i18n/translations";
import { baseTypes, nodeIndex } from "../domain/trees/model";
import { usePreferences } from "../features/preferences/preferences";
import { useSettings, useSavedState, useDeviceState } from "../features/preferences/settings-store";
import { useWorkspaceAccount } from "../features/accounts/useWorkspaceAccount";
import { useWorkspaceLibrary } from "../features/library/useWorkspaceLibrary";
import { useDraftWorkflow } from "../features/drafts/useDraftWorkflow";
import { useBranchClipboard } from "../features/tree-editor/clipboard/useBranchClipboard";
import { useTreeActions } from "../features/tree-editor/lifecycle/useTreeActions";
import { useBranchMovement } from "../features/tree-editor/movement/useBranchMovement";
import { useNodeForm } from "../features/tree-editor/node-form/useNodeForm";
import { useTreeEditor } from "../features/tree-editor/hooks/useTreeEditor";
import { useTreePresentation } from "../features/tree-editor/hooks/useTreePresentation";
import { useWorkspaceAssistant } from "../features/assistant/useWorkspaceAssistant";
import { useExportWorkflow } from "../features/export/useExportWorkflow";
import { useImportWorkflow } from "../features/import/useImportWorkflow";
import { useMobileSidebar } from "./hooks/useMobileSidebar";
import { useDialogNavigation } from "./hooks/useDialogNavigation";
import { useWorkspaceNavigation } from "./navigation/useWorkspaceNavigation";
import type { Run } from "./contracts";

export function useWorkspaceController() {
  const { language, theme, setLanguage, setTheme, t: $tr } = usePreferences();
  const preferences = useSettings();
  const ui = useWorkspaceUi($tr);
  const { busy, run, setError, setNotice } = ui;
  const dialogs = useDialogNavigation();
  const { modal, setModal, ops, setOps, openChildModal } = dialogs;

  // Account actions refresh the library only after the user acts or an effect runs.
  const account = useWorkspaceAccount({
    modal, setModal, language, run, setNotice, refreshWorkspace: () => library.workspace(),
  });
  const { user, setUser, protect } = account;
  const editor = useTreeEditor(user, setError);
  const { tree, setTree, owned, dirty, setDirty, setPast, setFuture, commit } = editor;
  const latestTree = useRef(tree);
  latestTree.current = tree;
  const library = useWorkspaceLibrary({
    user, setUser, loadPreferences: preferences.load, modal, setModal, openChildModal,
    latestTree, setTree, busy, protect, run, setError, setNotice,
  });
  const { types, workspace } = library;
  const presentation = useTreePresentation(tree, types, user?.id ?? null);
  const {
    scope, selected, view, favoritesOnly, setSelected, setScope, setExpanded,
    definitions, setDisplayLimit, clearFilters, filteredTreeNodes,
  } = presentation;
  const [sidebar, setSidebar] = useMobileSidebar();
  const [showProps, setShowProps] = useSavedState(
    "tree:" + (tree?.id || "none") + ":propertyPanel", true,
  );
  const movement = useBranchMovement({ tree, owned, commit, favoritesOnly, view, setExpanded, setError });
  const { setMultiIds, moveNode } = movement;

  // Draft restore uses the same leave guard as other changes of tree.
  const drafts = useDraftWorkflow({
    tree, user, owned, dirty, modal, setModal, setTree, setDirty, setPast, setFuture,
    protect, run, workspace, $tr,
    requestLeave: (action): void => navigation.requestLeave(action),
    openTree: (id, force): Promise<void> => navigation.openTree(id, force),
  });
  const navigation = useWorkspaceNavigation({
    tree, user, owned, dirty, busy, setTree, setDirty, setPast, setFuture,
    setSidebar, setMultiIds, clearFilters, setError, setModal, protect, run, workspace, drafts,
    save: (): Promise<boolean> => treeActions.save(),
  });
  const { requestLeave, openTree } = navigation;
  const clipboard = useBranchClipboard({
    tree, owned, dirty, commit, moveNode, setOps, setSelected, workspace, openTree, run, setError, setNotice,
  });
  const treeActions = useTreeActions({
    tree, owned, dirty, user, types, run, protect, requestLeave, workspace, openTree,
    setTree, setDirty, setPast, setFuture, setMultiIds, clearClipboard: () => clipboard.setClipboard(null),
    setFilters: presentation.setFilters, setSort: presentation.setSort,
    setSearchOptions: presentation.setSearchOptions, filteredTreeNodes,
    clearSavedDraft: drafts.clearAfterSave, setModal, setOps, setError, setNotice, $tr,
  });
  const activeType = types.find((type) => type.id === tree?.type) || baseTypes[0];
  const nodeForm = useNodeForm({
    tree, owned, commit, busy, activeColor: activeType.color, run,
    scope, selected, setScope, setSelected, setExpanded,
    ops, setOps, setModal, openChildModal, setError, $tr,
  });
  const assistant = useWorkspaceAssistant({ tree, owned, commit, scope, latestTree, language, run, setNotice });
  const exportFlow = useExportWorkflow({ tree, language, keys: presentation.keys, filteredTreeNodes, run, setNotice });
  const importFlow = useImportWorkflow({
    tree, scope, definitions, owned, dirty, busy, language, newTreeType: treeActions.newTree.type,
    isCurrentTree: (snapshot) => latestTree.current === snapshot,
    protect, run, requestLeave,
    openImportDialog: openChildModal,
    closeImportDialog: () => setModal(null),
    refreshLibrary: workspace,
    openImportedTree: (id) => openTree(id, true),
    setNotice,
    applyInsertion(insertion, parent) {
      if (!commit(insertion.nodes, insertion.propertyDefinitions)) return false;
      if (parent) setExpanded((prev) => new Set([...prev, parent]));
      setScope(parent);
      setSelected(insertion.roots[0] || null);
      return true;
    },
  });
  const current = (tree && selected ? nodeIndex(tree.nodes).byId.get(selected) : null) || null;
  const typeName = (value: { id: string; name: string }) =>
    baseTypes.some((type) => type.id === value.id) ? $tr(value.name) : value.name;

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
    if (!confirm($tr(messages.resetPreferencesToDefaultsTreesFoldersAnd))) return;
    await run(async () => {
      await preferences.reset();
      clearFilters();
      setNotice(messages.defaultPreferencesRestored);
    });
  }

  // Keep the existing UI contract while feature workflows own their internals.
  return {
    ...ui, ...account, ...editor, ...library, ...presentation, ...dialogs, ...movement,
    ...navigation, ...clipboard, ...treeActions, ...nodeForm, ...assistant, ...exportFlow,
    draftTreeId: drafts.draftTreeId, setDraftTreeId: drafts.setDraftTreeId,
    draftItems: drafts.draftItems, draftError: drafts.draftError ? $tr(drafts.draftError) : "",
    deleteSavedDraft: drafts.deleteSavedDraft, restoreDraft: drafts.restoreDraft,
    language, theme, setLanguage, setTheme, $tr, preferences,
    sidebar, setSidebar, showProps, setShowProps, current, activeType, typeName,
    resetTreePreferences, resetPreferences, importFlow, startImport: importFlow.start,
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
    }, 5000);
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
    gridColumns, setGridColumns, inspectorSize, setInspectorSize, busy, setBusy, run,
    // Translate at display time, even if the user changes language after the operation.
    error: error ? translate(error) : "", setError,
    notice: notice ? translate(notice) : "", setNotice,
  };
}
