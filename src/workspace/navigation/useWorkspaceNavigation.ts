"use client";
import { useEffect, useRef, useState } from "react";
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
  onHome,
}: Pick<Dialogs, "setModal"> &
  Pick<Editor, "tree" | "owned" | "dirty" | "setTree" | "setDirty" | "setPast" | "setFuture"> & {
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
    clearFilters: () => void;
    onHome?: () => void;
  }) {
  const updateReload = useRef(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const leaveAction = useRef<null | (() => void | Promise<void>)>(null);
  async function updateApplication() {
    if (busy || leaving) return;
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
  function requestLeave(action: () => void | Promise<void>) {
    if (busy || leaving) return;
    if (!dirty) {
      void action();
      return;
    }
    leaveAction.current = action;
    setLeaveOpen(true);
  }
  function cancelLeave() {
    if (leaving) return;
    leaveAction.current = null;
    setLeaveOpen(false);
  }
  async function resolveLeave(choice: "save" | "draft" | "discard") {
    if (leaving || busy || !tree || !user) return;
    setLeaving(true);
    setError("");
    try {
      if (choice === "save") {
        if (!(await save())) return;
      } else {
        if (choice === "draft" && !owned) return;
        if (choice === "draft") await drafts.persistSnapshot(user.id, structuredClone(tree));
        else await drafts.discardSnapshot(user.id, tree.id);
      }
      const action = leaveAction.current;
      leaveAction.current = null;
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
    let unavailable = false;
    const ok = await run(async () => {
      let t;
      try {
        t = await api(
          !linked && id === (user && metaTreeId(user.id))
            ? "/api/meta"
            : "/api/trees?id=" + encodeURIComponent(id),
        );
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
      clearFilters();
      setSidebar(false);
      if (promptForDraft && user && t.owner === user.id) await drafts.promptForDraft(id);
    });
    return unavailable ? ("unavailable" as const) : ok ? ("opened" as const) : ("error" as const);
  }
  async function openTree(id: string, force = false) {
    if (!force) {
      requestLeave(() => openTree(id, true));
      return;
    }
    await loadTree(id);
  }
  const openLinkedTree = (id: string) => loadTree(id, true);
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
      if (dirty && !updateReload.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handle);
    return () => window.removeEventListener("beforeunload", handle);
  }, [dirty]);

  return {
    requestLeave,
    updateApplication,
    leaveOpen,
    leaving,
    cancelLeave,
    resolveLeave,
    logout,
    goHome,
    openTree,
    openLinkedTree,
    openMetaTree,
  };
}
