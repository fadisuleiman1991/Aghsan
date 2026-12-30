"use client";
import { useEffect, useRef, useState } from "react";
import { startupRequestDeadline } from "../../infrastructure/browser/startup-request";
import { api } from "../../infrastructure/browser/workspace-api";
import { messages } from "../../shared/i18n/translations";
import type { User } from "../../shared/accounts/user";
import type { Node, Tree } from "../../domain/trees/model";
import type { Run, Setter } from "../../workspace/contracts";

import { useSavedState } from "../preferences/settings-store";
import { folderColor, folderSiblings } from "../../domain/library/library-folders";
import type { LibraryFolder } from "../../domain/library/library-folders";
import type { LibraryNameItem } from "../../domain/library/localized-library-name";
import { baseTypes } from "../../domain/trees/model";
import type { useDialogNavigation } from "../../workspace/hooks/useDialogNavigation";
import { useLibraryMovement } from "./useLibraryMovement";

type Dialogs = ReturnType<typeof useDialogNavigation>;

export function useWorkspaceLibrary({
  user,
  setUser,
  loadPreferences,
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
}: Pick<Dialogs, "modal" | "setModal" | "openChildModal"> & {
  user: User | null;
  setUser: Setter<User | null>;
  loadPreferences: (owner: string | null) => Promise<void>;
  latestTree: { current: Tree | null };
  setTree: Setter<Tree | null>;
  busy: boolean;
  protect: () => boolean;
  run: Run;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  const [folderRevision, setFolderRevision] = useState(0);
  const [trees, setTrees] = useState<any[]>([]),
    [folders, setFolders] = useState<LibraryFolder[]>([]),
    [types, setTypes] = useState<any[]>(baseTypes);
  const [folderExpandedValues, setFolderExpandedValues] = useSavedState<string[]>(
    "account:folders",
    [],
  );
  const folderExpanded = new Set(folderExpandedValues);
  const setFolderExpanded: React.Dispatch<React.SetStateAction<Set<string>>> = (next) =>
    setFolderExpandedValues((old) =>
      Array.from(typeof next === "function" ? next(new Set(old)) : next),
    );
  const [librarySearch, setLibrarySearch] = useState("");
  const [folderForm, setFolderForm] = useState<{
    id: string | null;
    name: string;
    parent: string;
    color: string;
    position: number;
    nameTranslations?: LibraryNameItem["localizedName"];
  }>({ id: null, name: "", parent: "", color: folderColor, position: 0 });
  const [libraryOrder, setLibraryOrder] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  async function workspace(signal?: AbortSignal, preservePresentation = false) {
    const data = await api("/api/workspace", undefined, "POST", signal);
    setUser(data.user);
    // A catalog-only refresh leaves the live account settings and any pending
    // presentation edits untouched. Still initialize preferences for a changed account.
    if (!preservePresentation || (data.user?.id ?? null) !== (user?.id ?? null))
      await loadPreferences(data.user?.id || null);
    setTrees(data.trees);
    setFolders(data.folders);
    setLibraryOrder(data.libraryOrder || {});
    setFolderRevision(data.folderRevision);
    setTypes(data.types);
    if (data.user?.must_change) setModal((m) => (m === "reset" ? m : "password"));
    return data;
  }
  const refreshPending = useRef(false);
  const [libraryRefreshing, setLibraryRefreshing] = useState(false);
  async function refreshLibraries() {
    if (busy || loading || refreshPending.current) return;
    refreshPending.current = true;
    setLibraryRefreshing(true);
    try {
      await run(async () => {
        const deadline = startupRequestDeadline();
        try {
          await workspace(deadline.signal, true);
          setNotice(messages.librariesRefreshed);
        } finally {
          deadline.finish();
        }
      });
    } finally {
      refreshPending.current = false;
      setLibraryRefreshing(false);
    }
  }
  useEffect(() => {
    const deadline = startupRequestDeadline();
    workspace(deadline.signal)
      .catch((e) => setError(e instanceof Error ? e.message : messages.anErrorOccurred))
      .finally(() => { deadline.finish(); setLoading(false); });
  }, []);
  function newFolder(parent = "", fromPicker = false) {
    if (!protect()) return;
    setFolderForm({
      id: null,
      name: "",
      parent,
      color: folderColor,
      position: folderSiblings(folders, parent || null).length,
    });
    if (fromPicker && modal === "tree") openChildModal("folderFromTree");
    else if (
      fromPicker &&
      (modal === "folder" || modal === "folderFromTree" || modal === "folderParent") &&
      !folderForm.id
    ) {
      openChildModal(
        "folderParent",
        (id) => {
          setFolderForm(id ? { ...folderForm, parent: id, position: 0 } : folderForm);
        },
        true,
      );
    } else if (modal === "folderOps") openChildModal("folder", () => setFolderForm(folderForm));
    else setModal("folder");
  }
  function manageFolder(id: string) {
    const f = folders.find((f) => f.id === id);
    if (!f || !protect()) return;
    setFolderForm({
      id: f.id,
      name: f.name,
      parent: f.parent || "",
      color: f.color,
      position: f.sort_order,
    });
    setModal("folderOps");
  }
  async function folderRequest(body: Record<string, unknown>) {
    try {
      const result = await api("/api/workspace", {
        ...body,
        libraryVersion: folderRevision,
      });
      await workspace();
      return result;
    } catch (e) {
      await workspace();
      throw e;
    }
  }

  const movement = useLibraryMovement({
    trees,
    folders,
    libraryOrder,
    user,
    busy,
    latestTree,
    setTree,
    setFolderExpanded,
    folderRequest,
    run,
    setError,
    setNotice,
  });

  return {
    trees,
    setTrees,
    folders,
    setFolders,
    types,
    setTypes,
    loading,
    setLoading,
    workspace,
    refreshLibraries,
    libraryRefreshing,
    folderRevision,
    folderExpanded,
    setFolderExpanded,
    librarySearch,
    setLibrarySearch,
    folderForm,
    setFolderForm,
    newFolder,
    manageFolder,
    folderRequest,
    libraryOrder,
    ...movement,
  };
}
