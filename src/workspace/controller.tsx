"use client";
import { useAppPrompts } from "../shared/ui/AppPrompts";
import { useEffect, useEffectEvent, useRef, useState } from "react";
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
import { useTreePresentation } from "../features/tree-editor/hooks/useTreePresentation";
import { useWorkspaceAssistant } from "../features/assistant/useWorkspaceAssistant";
import { useExportWorkflow } from "../features/export/useExportWorkflow";
import { useImportWorkflow } from "../features/import/useImportWorkflow";
import { useMobileSidebar } from "./hooks/useMobileSidebar";
import { useDialogNavigation } from "./hooks/useDialogNavigation";
import { useWorkspaceTreeLink } from "./navigation/useWorkspaceTreeLink";
import { useWorkspaceNavigation } from "./navigation/useWorkspaceNavigation";
import type { Run, Setter } from "./contracts";
import { api } from "../infrastructure/browser/workspace-api";
import {
  applyPropertyTree,
  isPropertyTree,
  makePropertyTree,
  preparePropertyRows,
  restoreLockedPropertyRows,
  propertySourceId,
  isProtectedPropertyRow,
  isCustomPropertyGroup,
  isLockedPropertySource,
  generatedPropertySourceIds,
  canonicalPropertySourceId,
  canonicalPropertySource,
} from "../domain/properties/property-tree";
import {
  addPropertyViewValues,
  propertyViewChanges,
} from "../features/tree-editor/property-management/property-view-projection";
import { makeSystemTree, type SystemTreeKind } from "../features/app-management/system-tree-model";
import { normalizeManagementConfig, managedConfigKey } from "../shared/preferences/management-config";
import { isMetaTree } from "../domain/meta/meta-tree";
import { definitionEntries } from "../domain/properties/tree-properties";
import type { Draft } from "../infrastructure/browser/drafts";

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
  const sourceEditor = useTreeEditor(user, setError, actor);
  const propertyEditor = useTreeEditor(user, setError, actor);
  const [externalPropertySource, setExternalPropertySource] = useState<Tree | null>(null);
  const externalReturn = useRef<(() => void) | null>(null);
  const previousPropertyLocation = useRef<{ sourceId: string; returnTo: (() => void) | null } | null>(null);
  const propertySource = propertyEditor.tree ? externalPropertySource ?? sourceEditor.tree : null;
  const editor = propertyEditor.tree ? propertyEditor : sourceEditor;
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
  const commit: typeof editor.commit = (nodes, definitions, relations) => {
    if (!propertySource || !tree) return editor.commit(nodes, definitions, relations);
    try {
      if (isLockedPropertySource(propertySource) && nodes.length !== tree.nodes.length)
        throw Error(messages.propertyTreeFixedRows);
      return propertyEditor.commit(
        preparePropertyRows(tree.nodes, nodes),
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
    flatShortcutView: presentation.flatShortcutView,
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
    restoreProjectedDraft: async (item: Draft) => {
      const id = propertySourceId(item.treeId);
      if (!id) return false;
      const original = await readPropertySource(id);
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
        : preparePropertyRows(clean.nodes, item.tree.nodes);
      if (isLockedPropertySource(original) && clean.nodes.length !== nodes.length)
        throw Error(messages.propertyTreeFixedRows);
      // Recovery of the currently displayed draft must not lose its route
      // back. A draft opened elsewhere starts a fresh property navigation.
      if (latestTree.current?.id !== item.treeId) {
        previousPropertyLocation.current = null;
        externalReturn.current = null;
      }
      if (generatedPropertySourceIds.has(id)) {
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
    clearFilters,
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
      const original = await readPropertySource(originalId);
      if (generatedPropertySourceIds.has(originalId)) setExternalPropertySource(original);
      else {
        sourceEditor.setTree(original);
        sourceEditor.setDirty(false);
      }
      return projectedPropertyTree(original);
    },
    onDiscardInPlace: () => {
      if (clipboard.clipboard?.cut && clipboard.clipboard.tree === tree?.id) clipboard.cancelCut();
    },
    onHome: (): void => treeLink.clear(),
  });
  const treeLink = useWorkspaceTreeLink({
    treeId: externalPropertySource ? sourceEditor.tree?.id ?? null : propertySource?.id ?? tree?.id ?? null,
    ready: !library.loading && !busy && !user?.must_change && !modal,
    viewerId: user?.id ?? null,
    openLinkedTree: navigation.openLinkedTree,
  });
  const { requestLeave, openTree } = navigation;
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
    if (generatedPropertySourceIds.has(id)) {
      return makeSystemTree(
        id.slice("system-".length) as SystemTreeKind, $tr,
        normalizeManagementConfig(preferences.values[managedConfigKey]), {},
        user?.role === "admin" && !user.must_change,
        typeof matchMedia === "function" && matchMedia("(max-width: 760px)").matches ? "compact" : "desktop",
        activeLanguage,
      ).tree;
    }
    return await api(id.startsWith("meta_") ? "/api/meta" : "/api/trees?id=" + encodeURIComponent(id));
  }
  function openAdvancedPropertyTree(original: Tree, onReturn?: () => void) {
    if (!generatedPropertySourceIds.has(original.id) || busy || propertySource?.id === original.id) return;
    const previous = !onReturn && propertySource
      ? { sourceId: propertySource.id, returnTo: externalReturn.current }
      : null;
    setModal(null);
    requestLeave(async () => {
      await run(async () => {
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
          if (generatedPropertySourceIds.has(original.id)) setExternalPropertySource(original);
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
      const afterReturn = externalReturn.current;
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
      const result = changed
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
      const saved = {
        ...next,
        version: result.version,
        nodeAudit: result.nodeAudit,
        draftNodeAudit: undefined,
      };
      if (generatedPropertySourceIds.has(saved.id)) setExternalPropertySource(saved);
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
    ...cutRows,
    ...treeActions,
    tree,
    setTree,
    commit,
    propertySource,
    openPropertyTree,
    openAdvancedPropertyTree,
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
    setView: (target: Parameters<typeof presentation.setView>[0]): false | void => {
      if (
        target !== "table" &&
        target !== "tree" &&
        directEntryLeaveGuard.current?.("view") === false
      )
        return false;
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
      const custom = tree.nodes.find(isCustomPropertyGroup);
      const target = tree.nodes.find((n) => n.id === parent);
      if (target && isProtectedPropertyRow(target) && !isCustomPropertyGroup(target)) {
        setError(messages.propertyTreeOnlyDefinitions);
        return;
      }
      nodeForm.addNode(parent ?? custom?.id ?? null, "item");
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
