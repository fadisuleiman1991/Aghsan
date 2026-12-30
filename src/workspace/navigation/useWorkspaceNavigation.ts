"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { api } from "../../infrastructure/browser/workspace-api";
import { messages } from "../../shared/i18n/translations";
import type { User } from "../../shared/accounts/user";

import type { Run, Setter, Refresh } from "../contracts";

import { metaTreeId } from "../../domain/meta/meta-tree";
import type { useDraftWorkflow } from "../../features/drafts/useDraftWorkflow";
import type { useDialogNavigation } from "../hooks/useDialogNavigation";
import type { useTreeEditor } from "../../features/tree-editor/hooks/useTreeEditor";

type Dialogs = ReturnType<typeof useDialogNavigation>;
type Editor = ReturnType<typeof useTreeEditor>;

export function useWorkspaceNavigation({
  directEntryLeaveGuard,
  tree,
  owned,
  dirty,
  user,
  busy,
  run,
  protect,
  save,
  workspace,
  drafts,
  setError,
  setTree,
  setPast,
  setFuture,
  setDirty,
  setModal,
  setSidebar,
  setMultiIds,
  clearFilters,
  onDiscardInPlace,
  onHome,
  onLogout,
  readProjectedTree,
}: Pick<Dialogs, "setModal"> &
  Pick<Editor, "tree" | "owned" | "dirty" | "setTree" | "setDirty" | "setPast" | "setFuture"> & {
    directEntryLeaveGuard?: RefObject<null | ((destination?: "view" | "check") => boolean)>;
    user: User | null;
    busy: boolean;
    run: Run;
    protect: () => boolean;
    save: () => Promise<boolean>;
    workspace: Refresh;
    drafts: Pick<
      ReturnType<typeof useDraftWorkflow>,
      "persistSnapshot" | "discardSnapshot" | "promptForDraft"
    >;
    setError: (message: string) => void;
    setSidebar: Setter<boolean>;
    setMultiIds: Setter<Set<string>>;
    clearFilters: (treeId?: string) => void;
    onDiscardInPlace?: () => void;
    onHome?: () => void;
    onLogout?: () => void;
    readProjectedTree?: (id: string) => Promise<NonNullable<Editor["tree"]> | undefined>;
  }) {
  const updateReload = useRef(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [discardRevision, setDiscardRevision] = useState(0);
  const leaveAction = useRef<null | (() => void | Promise<void>)>(null);
  const leaveCancel = useRef<null | (() => void)>(null);
  async function updateApplication() {
    if (busy || leaving || directEntryLeaveGuard?.current?.() === false) return;
    setLeaving(true);
    setError("");
    try {
      if (dirty) {
        if (!tree || !user || !owned) throw new Error(messages.unableToSaveTheDraftOnThis);
        const snapshot = structuredClone(tree);
        await drafts.persistSnapshot(user.id, snapshot);
      }
      updateReload.current = true;
      window.location.reload();
    } catch {
      updateReload.current = false;
      setError(messages.unableToSaveTheDraftOnThis);
    } finally {
      setLeaving(false);
    }
  }
  function requestLeave(action: () => void | Promise<void>, onCancel?: () => void) {
    if (busy || leaving || leaveOpen || directEntryLeaveGuard?.current?.() === false) {
      onCancel?.();
      return;
    }
    if (!dirty) {
      void action();
      return;
    }
    leaveAction.current = action;
    leaveCancel.current = onCancel ?? null;
    setLeaveOpen(true);
  }
  function openSaveOptions() {
    if (
      !dirty ||
      !tree ||
      !user ||
      busy ||
      leaving ||
      leaveOpen ||
      directEntryLeaveGuard?.current?.() === false
    )
      return;
    leaveAction.current = null;
    leaveCancel.current = null;
    setLeaveOpen(true);
  }
  function cancelLeave() {
    if (leaving) return;
    leaveAction.current = null;
    const cancel = leaveCancel.current;
    leaveCancel.current = null;
    setLeaveOpen(false);
    cancel?.();
  }
  async function readSavedTree(id: string, linked = false) {
    const projected = await readProjectedTree?.(id);
    if (projected) return projected;
    return api(
      !linked && user && id === metaTreeId(user.id)
        ? "/api/meta"
        : "/api/trees?id=" + encodeURIComponent(id),
    );
  }
  async function resolveLeave(choice: "save" | "draft" | "discard") {
    if (!leaveOpen || leaving || busy || !tree || !user) return;
    const action = leaveAction.current;
    setLeaving(true);
    setError("");
    try {
      if (choice === "save") {
        if (!(await save())) return;
      } else if (choice === "draft") {
        if (!owned) return;
        await drafts.persistSnapshot(user.id, structuredClone(tree));
      } else if (action) {
        await drafts.discardSnapshot(user.id, tree.id);
      } else {
        // Fetch first so a failed read leaves the current edits and recovery draft intact.
        const saved = await readSavedTree(tree.id);
        if (saved?.id !== tree.id || !Array.isArray(saved.nodes))
          throw new Error(messages.treeUnavailable);
        if (owned) await drafts.discardSnapshot(user.id, tree.id);
        setTree(saved);
        setPast([]);
        setFuture([]);
        setDirty(false);
        setMultiIds(new Set());
        setDiscardRevision((revision) => revision + 1);
        onDiscardInPlace?.();
      }
      leaveAction.current = null;
      leaveCancel.current = null;
      setLeaveOpen(false);
      await action?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.anErrorOccurred);
    } finally {
      setLeaving(false);
    }
  }
  function logout() {
    requestLeave(async () => {
      await run(async () => {
        await api("/api/auth", { action: "logout" });
        // Clear local identity even if the following library refresh fails.
        onLogout?.();
        finishHome();
        await workspace();
      });
    });
  }
  function goHome() {
    requestLeave(finishHome);
  }
  function finishHome() {
    onHome?.();
    setTree(null);
    setPast([]);
    setFuture([]);
    setDirty(false);
    setModal(null);
    setSidebar(false);
  }
  async function loadTree(id: string, linked = false, promptForDraft = true) {
    if (directEntryLeaveGuard?.current?.() === false) return "error" as const;
    let unavailable = false;
    const ok = await run(async () => {
      let t;
      try {
        t = await readSavedTree(id, linked);
      } catch (error) {
        if (linked && error instanceof Error && error.message === messages.treeUnavailable) {
          unavailable = true;
          return;
        }
        throw error;
      }
      setTree(t);
      setPast([]);
      setFuture([]);
      setDirty(false);
      setMultiIds(new Set());
      clearFilters(t.id);
      setSidebar(false);
      if (promptForDraft && user && t.owner === user.id) await drafts.promptForDraft(id);
    });
    return unavailable ? ("unavailable" as const) : ok ? ("opened" as const) : ("error" as const);
  }
  async function refreshCurrentTree() {
    if (!tree || busy || leaving || leaveOpen) return;
    if (dirty) {
      // Refresh is read-only. Never replace local edits or a recovery draft.
      setError(messages.refreshRequiresSave);
      return;
    }
    // A direct-entry cell can still contain text that has not reached tree state.
    // Require leaving that editing mode before fetching another snapshot.
    if (directEntryLeaveGuard?.current) {
      setError(messages.directEntryCompleteBeforeLeaving);
      return;
    }
    const id = tree.id;
    await run(async () => {
      const latest = await readSavedTree(id);
      if (latest?.id !== id || !Array.isArray(latest.nodes))
        throw new Error(messages.treeUnavailable);
      setTree(latest);
      // Old undo snapshots must not overwrite data changed by another client.
      setPast([]);
      setFuture([]);
      const availableIds = new Set(latest.nodes.map((node: { id: string }) => node.id));
      setMultiIds((prior) => new Set([...prior].filter((nodeId) => availableIds.has(nodeId))));
      // Keep the current view, scope, filters and unaffected selections; do not
      // run openTree's navigation resets or re-open the recovery-draft dialog.
    });
  }
  async function openTree(id: string, force = false) {
    if (!force) {
      requestLeave(() => openTree(id, true));
      return;
    }
    await loadTree(id);
  }
  const openLinkedTree = (id: string) => loadTree(id, true);
  function openHistoryTree(id: string) {
    return new Promise<"opened" | "unavailable" | "error" | "cancelled">((resolve) => {
      requestLeave(async () => {
        try { resolve(await loadTree(id)); }
        catch { resolve("error"); }
      }, () => resolve("cancelled"));
    });
  }
  function openMetaTree() {
    if (!protect() || !user) return;
    // The settings picker may have been opened from the mobile drawer.
    // Close it before loading the library tree or asking about unsaved edits.
    setSidebar(false);
    const id = metaTreeId(user.id);
    requestLeave(() => loadTree(id, false, tree?.id !== id).then(() => {}));
  }
  useEffect(() => {
    const handle = (e: BeforeUnloadEvent) => {
      if ((dirty || directEntryLeaveGuard?.current?.("check") === false) && !updateReload.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handle);
    return () => window.removeEventListener("beforeunload", handle);
  }, [dirty, directEntryLeaveGuard]);

  return {
    requestLeave,
    openSaveOptions,
    discardRevision,
    savingInPlace: leaveOpen && !leaveAction.current,
    updateApplication,
    leaveOpen,
    leaving,
    cancelLeave,
    resolveLeave,
    logout,
    goHome,
    openTree,
    refreshCurrentTree,
    openLinkedTree,
    openHistoryTree,
    openMetaTree,
  };
}
