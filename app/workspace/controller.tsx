"use client";
import { messages } from "../translations";
import { isMetaTree, metaTreeId, validateMetaNodes } from "../lib/meta-tree";
import { dropZone } from "../lib/drop-zone";
import { libraryNodes, validateLibraryMovement } from "../lib/library-movement";
import { relocate, branchMove } from "../lib/node-movement";
import type { BranchMove } from "../lib/node-movement";
import { defaultImportSettings, detectMapping } from "../lib/import-mapping";
import type { ImportSettings } from "../lib/import-mapping";
import type { ImportSource } from "../lib/import-source";
import { initialQuizNodes } from "../lib/quiz-example";
import { exportFields } from "../lib/export-data";
import type { ExportSettings } from "../lib/export-data";
import { getLocale } from "../lib/locales";
import {
  libraryDragType,
  readLibraryDrag,
  planLibraryDrop,
} from "../lib/library-drag";
import type { LibraryDrag } from "../lib/library-drag";
import { dataColors } from "../lib/colors";

import {
  listDrafts,
  saveDraft,
  removeDraft,
  canRestoreDraft,
} from "../lib/drafts";
import type { Draft } from "../lib/drafts";
import { useSettings, useSavedState, useDeviceState } from "../settings-store";
import React, { useEffect, useRef, useState, useMemo } from "react";
import { applyPlan } from "../lib/assistant-model";
import type { Plan } from "../lib/assistant-model";
import type { LibraryFolder } from "../lib/library-folders";
import { folderColor, folderSiblings } from "../lib/library-folders";
import type { Node } from "../lib/model";
import {
  baseTypes,
  children,
  descendants,
  nodeIndex,
  validateNodes,
} from "../lib/model";
import type { PropertyDefinition } from "../lib/tree-properties";
import { inferDefinitions, mergePropertySchemas } from "../lib/tree-properties";
import { usePreferences } from "../preferences";
import { api } from "./api";
import { translateTreeData } from "./translate-tree-data";
import { useDialogNavigation } from "./hooks/useDialogNavigation";
import { useTreeEditor } from "./hooks/useTreeEditor";
import { useCanvasDrag } from "./hooks/useCanvasDrag";
import { useTreePresentation } from "./hooks/useTreePresentation";

type User = {
  id: string;
  email: string;
  role: string;
  must_change: number;
  email_verified: number;
};
type Kind = "tree" | "grid" | "table" | "slides";
const uid = () => crypto.randomUUID();
const clone = <T,>(v: T): T => structuredClone(v);
export function useWorkspaceController() {
  const { language, theme, setLanguage, setTheme, t: $tr } = usePreferences();
  const preferences = useSettings();
  const [gridColumns, setGridColumns] = useDeviceState("gridColumns", 0);
  const [inspectorSize, setInspectorSize] = useDeviceState("inspectorSize", 25);
  const [multiIds, setMultiIds] = useState<Set<string>>(new Set());
  function toggleMulti(id: string) {
    setMultiIds((previous) => {
      const next = new Set(previous);
      const branch = tree ? descendants(tree.nodes, id) : new Set([id]);
      const all = [...branch].every((key) => previous.has(key));
      if (!previous.has(id)) branch.forEach((key) => next.add(key));
      else if (branch.size > 1 && all) {
        branch.forEach((key) => next.delete(key));
        next.add(id);
      } else branch.forEach((key) => next.delete(key));
      return next;
    });
  }
  const [importSettings, setImportSettings] = useSavedState<ImportSettings>(
    "account:import",
    defaultImportSettings,
  );
  const [importSource, setImportSource] = useState<ImportSource | null>(null);
  const [importImageCount, setImportImageCount] = useState(0);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [importPreviewSettings, setImportPreviewSettings] = useState("");
  const importFileRef = useRef<File | null>(null);
  const importReadKey = useRef("");
  const importPreviewReadKey = useRef("");
  const importImages = useRef<Record<string, string>>({});
  const importUploaded = useRef<Record<string, string>>({});
  const [importTarget, setImportTarget] = useState<"new" | "current">("new");
  const [importParent, setImportParent] = useState("");
  const [importPosition, setImportPosition] = useState(0);
  const importTreeId = useRef<string | null>(null);
  const [importColor, setImportColor] = useState<string | null>(null);
  const [importDefinitions, setImportDefinitions] = useState<
    PropertyDefinition[] | undefined
  >(undefined);
  const [folderRevision, setFolderRevision] = useState(0);
  const [capabilities, setCapabilities] = useState({
      emailEnabled: false,
      aiEnabled: false,
    }),
    [chatMessage, setChatMessage] = useState(""),
    [chatMode, setChatMode] = useState("commands"),
    [chatPlan, setChatPlan] = useState<Plan | null>(null),
    [chatRevision, setChatRevision] = useState<Node[] | null>(null),
    [importText, setImportText] = useState(""),
    [importName, setImportName] = useState(""),
    [importNodes, setImportNodes] = useState<Node[] | null>(null),
    [importProgress, setImportProgress] = useState(""),
    [forceOcr, setForceOcr] = useSavedState("account:ocrForce", false),
    [ocrLanguage, setOcrLanguage] = useSavedState(
      "account:ocrLanguage",
      "ara+eng",
    ),
    [recoveryToken, setRecoveryToken] = useState("");
  const importNeedsPreview =
    !!importSource &&
    (JSON.stringify(importSettings) !== importPreviewSettings ||
      JSON.stringify([
        importSettings.headerRow,
        importSettings.documentColumns,
        importSettings.headingSize,
        ocrLanguage,
        forceOcr,
      ]) !== importPreviewReadKey.current);
  const [user, setUser] = useState<User | null>(null),
    [trees, setTrees] = useState<any[]>([]),
    [folders, setFolders] = useState<LibraryFolder[]>([]),
    [types, setTypes] = useState<any[]>(baseTypes);
  const [folderExpandedValues, setFolderExpandedValues] = useSavedState<
    string[]
  >("account:folders", []);
  const folderExpanded = new Set(folderExpandedValues);
  const setFolderExpanded: React.Dispatch<React.SetStateAction<Set<string>>> = (
    next,
  ) =>
    setFolderExpandedValues((old) =>
      Array.from(typeof next === "function" ? next(new Set(old)) : next),
    );
  const [librarySearch, setLibrarySearch] = useState("");
  const [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const {
    tree,
    setTree,
    dirty,
    setDirty,
    past,
    setPast,
    future,
    setFuture,
    owned,
    commit,
    commitSchema,
    undo,
    redo,
  } = useTreeEditor(user, setError);
  const {
    cardFace,
    toggleCardFace,
    favoritesOnly,
    setFavoritesOnly,
    favoriteIds,
    favoritesReady,
    toggleFavorite,
    displayLimit,
    setDisplayLimit,
    selected,
    setSelected,
    inspectorCollapsed,
    setInspectorCollapsed,
    scope,
    setScope,
    view,
    setView,
    expanded,
    setExpanded,
    search,
    setSearch,
    slide,
    setSlide,
    sort,
    setSort,
    filters,
    setFilters,
    sortActive,
    allFlat,
    matching,
    levelNodes,
    customKeys,
    keys,
    label,
    propEntries,
    cell,
    visibleRows,
    filteredTreeNodes,
    toggle,
    depth,
    outlineRows,
    searchOptions,
    setSearchOptions,
    searchActive,
    fieldInfo,
    filterRule,
    setFilterRule,
    clearFilters,
    filterErrors,
    definitions,
  } = useTreePresentation(tree, types, user?.id ?? null);
  const {
    modal,
    setModal,
    ops,
    setOps,
    openChildModal,
    closeModal,
    dialogDepth,
  } = useDialogNavigation();
  const [draft, setDraft] = useState<Node | null>(null),
    [editId, setEditId] = useState<string | null>(null),
    [showProps, setShowProps] = useSavedState(
      "tree:" + (tree?.id || "none") + ":propertyPanel",
      true,
    ),
    [sidebar, setSidebar] = useDeviceState("sidebar", false),
    [clipboard, setClipboard] = useState<{
      nodes: Node[];
      propertyDefinitions: PropertyDefinition[];
      root: string;
      cut: boolean;
      tree: string;
      version: number;
    } | null>(null);
  const [typeForm, setTypeForm] = useState({
      name: "",
      icon: "◇",
      color: dataColors.node,
      semantics: "content",
    }),
    [newTree, setNewTree] = useState({ name: "", type: "content", folder: "" }),
    [folderForm, setFolderForm] = useState<{
      id: string | null;
      name: string;
      parent: string;
      color: string;
      position: number;
    }>({ id: null, name: "", parent: "", color: folderColor, position: 0 }),
    [exportOptions, setExportOptions] = useSavedState<ExportSettings>(
      "tree:" + (tree?.id || "none") + ":export",
      preferences.values["account:export"] || {
        headingColor: "",
        pageColumns: 2,
        pageNumbers: true,
        toc: false,
        template: "{{name}}",
        imageMode: "link",
        excelStyled: true,
        fields: [...exportFields],
        compact: false,
        color: dataColors.documentText,
        font: getLocale(language).documentFont,
        size: 12,
        rtl: getLocale(language).direction === "rtl",
        sum: false,
      },
    ),
    [columns, setColumns] = useSavedState<string[]>(
      "tree:" + (tree?.id || "none") + ":exportColumns",
      keys.filter((k) => k === "name" || k.startsWith("p:")),
    ),
    [auth, setAuth] = useState({
      email: "",
      password: "",
      currentPassword: "",
      newPassword: "",
    }),
    [authMode, setAuthMode] = useState("login");
  const clipboardIds = useMemo(
    () => new Set(clipboard?.nodes.map((n) => n.id) || []),
    [clipboard],
  );
  const drag = useRef<string | null>(null),
    fileRef = useRef<HTMLInputElement>(null),
    [importFormat, setImportFormat] = useState("auto");
  const latestTree = useRef(tree);
  latestTree.current = tree;
  const current =
    (tree && selected ? nodeIndex(tree.nodes).byId.get(selected) : null) ||
    null;
  const typeName = (value: any) =>
    baseTypes.some((x) => x.id === value.id) ? $tr(value.name) : value.name;
  const activeType = types.find((t) => t.id === tree?.type) || baseTypes[0];
  function newFolder(parent = "") {
    if (!protect()) return;
    setFolderForm({
      id: null,
      name: "",
      parent,
      color: folderColor,
      position: folderSiblings(folders, parent || null).length,
    });
    if (modal === "folderOps")
      openChildModal("folder", () => setFolderForm(folderForm));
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
  const [libraryOrder, setLibraryOrder] = useState<Record<string, number>>({});
  const [libraryZone, setLibraryZone] = useState<{
    id: string;
    zone: "before" | "inside" | "after";
  } | null>(null);
  const [libraryMovement, setLibraryMovement] = useState<string | null>(null);
  const libraryNodeList = libraryNodes(
    folders,
    trees.filter((t) => t.owner === user?.id || t.visibility === "public"),
    libraryOrder,
  );
  async function performLibraryMove(
    id: string,
    mode?: BranchMove,
    parent?: string | null,
    before?: string,
    dryRun = false,
  ) {
    if (!user || user.must_change || busy) return false;
    try {
      const next = validateLibraryMovement(
        mode
          ? branchMove(libraryNodeList, id, mode)
          : relocate(libraryNodeList, id, parent ?? null, before),
      );
      if (dryRun) return true;
      finishLibraryDrag();
      const success = await run(async () => {
        const result = await folderRequest({
          action: "moveLibrary",
          id,
          mode,
          parent,
          before,
          treeVersions: Object.fromEntries(
            trees.map((t) => [
              t.id,
              latestTree.current && latestTree.current.id === t.id
                ? latestTree.current.version
                : t.version,
            ]),
          ),
        });
        setLibraryMovement(null);
        const moved = next.find((n) => n.id === id);
        if (moved?.parentId)
          setFolderExpanded((s) => new Set([...s, moved.parentId!.slice(7)]));
        for (const update of result?.treeUpdates || [])
          setTree((current) =>
            current &&
            current.id === update.id &&
            current.version === update.previousVersion
              ? { ...current, folder: update.folder, version: update.version }
              : current,
          );
        setNotice(messages.movedInTheLibrary);
      });
      return success;
    } catch (e) {
      if (!dryRun) setError(e instanceof Error ? e.message : messages.anErrorOccurred);
      return false;
    }
  }
  function libraryItemDropProps(id: string) {
    return {
      "data-library-item": id,
      onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as globalThis.Node | null)) setLibraryZone(null); },
      "data-drop-zone": libraryZone?.id === id ? libraryZone.zone : undefined,
      onDragOver: (e: React.DragEvent) => {
        if (!libraryDrag || busy) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect(),
          fraction = (e.clientY - rect.top) / rect.height;
        const zone = fraction < 0.25 ? "before" : fraction > 0.75 ? "after" : "inside";
        const source = libraryDrag.kind + ":" + libraryDrag.id;
        try {
          const target = libraryNodeList.find(n=>n.id===id);
          if (!target || source === id) throw Error();
          const parent = zone === "inside" ? id : target.parentId;
          const siblings = children(libraryNodeList,parent).filter(n=>n.id!==source);
          const before = zone === "before" ? id : zone === "after" ? siblings[siblings.findIndex(n=>n.id===id)+1]?.id : undefined;
          validateLibraryMovement(relocate(libraryNodeList,source,parent,before));
          setLibraryDropTarget(undefined);
          setLibraryZone({id,zone});
        } catch { setLibraryZone(null); setLibraryDropTarget(undefined); }
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const source = libraryDrag;
        if (!source) return;
        const target = libraryNodeList.find((n) => n.id === id);
        if (!target) return;
        let parent: string | null = id,
          before: string | undefined;
        if (libraryZone?.zone !== "inside") {
          parent = target.parentId;
          const siblings = children(libraryNodeList, parent).filter(
            (n) => n.id !== source.kind + ":" + source.id,
          );
          before =
            libraryZone?.zone === "before"
              ? id
              : siblings[siblings.findIndex((n) => n.id === id) + 1]?.id;
        }
        void performLibraryMove(
          source.kind + ":" + source.id,
          undefined,
          parent,
          before,
        );
      },
    };
  }
  const [libraryDrag, setLibraryDrag] = useState<LibraryDrag | null>(null);
  const [libraryDropTarget, setLibraryDropTarget] = useState<
    string | null | undefined
  >(undefined);
  const finishLibraryDrag = () => {
    setLibraryZone(null);
    setLibraryDrag(null);
    setLibraryDropTarget(undefined);
  };
  function startLibraryDrag(e: React.DragEvent, item: LibraryDrag) {
    if (busy || !user || user.must_change) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(libraryDragType, JSON.stringify(item));
    e.dataTransfer.effectAllowed = "move";
    setLibraryDrag(item);
  }
  async function moveLibraryItem(item: LibraryDrag, target: string | null) {
    await performLibraryMove(
      item.kind + ":" + item.id,
      undefined,
      target ? "folder:" + target : null,
    );
  }
  function libraryDropProps(target: string | null) {
    return {
      "data-library-folder": target || "root",
      onDragOver: (e: React.DragEvent) => {
        if (!libraryDrag || busy || !user) return;
        try {
          if (!planLibraryDrop(libraryDrag, target, folders, trees, user.id))
            return;
        } catch {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        setLibraryDropTarget(target);
      },
      onDragLeave: () => setLibraryDropTarget(undefined),
      onDrop: (e: React.DragEvent) => {
        const item = readLibraryDrag(e.dataTransfer.getData(libraryDragType));
        if (!item) return;
        e.preventDefault();
        e.stopPropagation();
        void moveLibraryItem(item, target);
      },
    };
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
  const [draftTreeId, setDraftTreeId] = useState<string | null>(null);
  const [draftItems, setDraftItems] = useState<Draft[]>([]);
  const [draftError, setDraftError] = useState("");
  const draftQueue = useRef(Promise.resolve());
  const updateReload = useRef(false);
  const refreshDrafts = async () => {
    if (!user) {
      setDraftItems([]);
      setDraftError("");
      return;
    }
    try {
      setDraftItems(await listDrafts(user.id));
      setDraftError("");
    } catch {
      setDraftError(messages.unableToSaveTheDraftOnThis);
    }
  };
  useEffect(() => {
    void refreshDrafts();
  }, [user?.id, modal]);
  useEffect(() => {
    if (!owned || !dirty || !tree || !user) return;
    const owner = user.id,
      snapshot = clone(tree);
    draftQueue.current = draftQueue.current
      .catch(() => {})
      .then(async () => {
        try {
          await saveDraft(owner, snapshot);
          setDraftError("");
        } catch {
          setDraftError(messages.unableToSaveTheDraftOnThis);
        }
      });
  }, [tree, dirty, owned, user?.id]);
  async function deleteSavedDraft(item: Draft) {
    if (!user || item.owner !== user.id) return;
    if (!draftTreeId && !confirm($tr(messages.deleteThisDraftFromTheDevice))) return;
    await run(async () => {
      await draftQueue.current;
      await removeDraft(user.id, item.treeId);
      await refreshDrafts();
      if (draftTreeId) setModal(null);
    });
  }
  async function restoreDraft(item: Draft, asCopy = false, force = false) {
    if (!user || item.owner !== user.id || !protect()) return;
    if (dirty && !force) {
      requestLeave(() => restoreDraft(item, asCopy, true));
      return;
    }
    await run(async () => {
      if (asCopy && isMetaTree(item.tree)) throw Error(messages.theAdvancedManagementTreeCannotBeCopied);
      if (asCopy) {
        const result = await api("/api/trees", {
          name: item.tree.name + " — " + $tr(messages.draft),
          type: item.tree.type,
          color: item.tree.color,
          nodes: item.tree.nodes,
          propertyDefinitions: item.tree.propertyDefinitions,
        });
        await workspace();
        await openTree(result.id, true);
        setModal(null);
        return;
      }
      const fresh = await api(
        isMetaTree(item.tree) ? "/api/meta" : "/api/trees?id=" + encodeURIComponent(item.treeId),
      );
      if (!canRestoreDraft(item, fresh, user.id))
        throw Error(isMetaTree(fresh) ? messages.theLibraryChangedInAnotherWindowReopen : messages.theOriginalTreeHasChangedRestoreThe);
      setTree({
        ...fresh,
        nodes: item.tree.nodes,
        propertyDefinitions: item.tree.propertyDefinitions,
        name: item.tree.name,
        color: item.tree.color,
        type: item.tree.type,
      });
      setDirty(true);
      setPast([]);
      setFuture([]);
      setModal(null);
    });
  }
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
      !confirm(
        $tr(
          messages.resetPreferencesToDefaultsTreesFoldersAnd,
        ),
      )
    )
      return;
    await run(async () => {
      await preferences.reset();
      clearFilters();
      setNotice(messages.defaultPreferencesRestored);
    });
  }
  async function workspace() {
    const data = await api("/api/workspace");
    setUser(data.user);
    await preferences.load(data.user?.id || null);
    setTrees(data.trees);
    setFolders(data.folders);
    setLibraryOrder(data.libraryOrder || {});
    setFolderRevision(data.folderRevision);
    setTypes(data.types);
    if (data.user?.must_change)
      setModal((m) => (m === "reset" ? m : "password"));
    return data;
  }
  useEffect(() => {
    api("/api/account")
      .then(setCapabilities)
      .catch(() => {});
    const params = new URLSearchParams(location.hash.slice(1));
    const token = params.get("reset") || params.get("verify");
    if (token) {
      history.replaceState(null, "", location.pathname);
      if (params.has("reset")) {
        setRecoveryToken(token);
        setModal("reset");
      } else
        run(async () => {
          await api("/api/account", { action: "verify", token });
          await workspace();
          setNotice(messages.yourEmailHasBeenVerified);
          setCapabilities((c) => ({ ...c, emailEnabled: true }));
        });
    }
  }, []);
  useEffect(() => {
    setDisplayLimit(200);
  }, [scope, view, search, searchOptions, sort, filters]);
  useEffect(() => {
    workspace()
      .catch((e) => setError(e instanceof Error ? e.message : messages.anErrorOccurred))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (scope && tree && !tree.nodes.some((n) => n.id === scope))
      setScope(null);
    if (selected && tree && !tree.nodes.some((n) => n.id === selected))
      setSelected(null);
  }, [tree?.nodes]);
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
  useEffect(() => {
    if (!notice && !error) return;
    const t = setTimeout(() => {
      setNotice("");
      setError("");
    }, 5000);
    return () => clearTimeout(t);
  }, [notice, error]);
  function protect() {
    if (!user) {
      setModal("auth");
      return false;
    }
    if (user.must_change) {
      setModal("password");
      return false;
    }
    return true;
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.anErrorOccurred);
      return false;
    } finally {
      setBusy(false);
    }
  }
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
        const snapshot = clone(tree);
        await draftQueue.current;
        await saveDraft(user.id, snapshot);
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
        await draftQueue.current;
        if (choice === "draft") await saveDraft(user.id, clone(tree));
        else await removeDraft(user.id, tree.id);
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
    setTree(null);
    setPast([]);
    setFuture([]);
    setDirty(false);
    setModal(null);
    setSidebar(false);
  }
  async function openTree(id: string, force = false) {
    if (!force) {
      requestLeave(() => openTree(id, true));
      return;
    }
    await run(async () => {
      const t = await api(id === (user && metaTreeId(user.id)) ? "/api/meta" : "/api/trees?id=" + encodeURIComponent(id));
      setTree(t);
      setPast([]);
      setFuture([]);
      setDirty(false);
      setMultiIds(new Set());
      clearFilters();
      setSidebar(false);
      if (user && t.owner === user.id) {
        try {
          await draftQueue.current;
          const items = await listDrafts(user.id);
          setDraftItems(items);
          if (items.some((d) => d.treeId === id)) {
            setDraftTreeId(id);
            setModal("drafts");
          }
        } catch {
          setDraftError(messages.unableToSaveTheDraftOnThis);
        }
      }
    });
  }
  function openMetaTree() {
    if (protect() && user) void openTree(metaTreeId(user.id));
  }
  async function save() {
    if (!tree || !owned) return false;
    return await run(async () => {
      const result = await api(
        isMetaTree(tree) ? "/api/meta" : "/api/trees",
        {
          id: tree.id,
          metaSnapshot: tree.metaSnapshot,
          name: tree.name,
          color: tree.color,
          folder: tree.folder,
          type: tree.type,
          nodes: tree.nodes,
          propertyDefinitions: tree.propertyDefinitions,
          version: tree.version,
        },
        "PUT",
      );
      setTree(isMetaTree(tree) ? result : { ...tree, version: result.version });
      if (isMetaTree(tree)) {
        setPast([]);
        setFuture([]);
        setMultiIds(new Set());
        setClipboard(null);
      } else if (result.typeChanged) {
        // Keep ordinary filters, but retire rules specific to the old type.
        setFilters(({ status: _status, ...remaining }) => remaining);
        setSort((previous) => previous?.key === "status" ? null : previous);
        setSearchOptions((previous) => previous.field === "status"
          ? { ...previous, field: "all" } : previous);
      }
      setDirty(false);
      if (user) {
        await draftQueue.current;
        try {
          await removeDraft(user.id, tree.id);
          await refreshDrafts();
        } catch {
          setDraftError(messages.unableToSaveTheDraftOnThis);
        }
      }
      setNotice(messages.treeSaved);
      await workspace();
    });
  }
  function addNode(parent: string | null, kind: "category" | "item" = "item") {
    if (!owned) return;
    const p = tree?.nodes.find((n) => n.id === parent);
    if (isMetaTree(tree) && p?.kind === "item") {
      setError(messages.foldersAndTreesCanOnlyBePlaced);
      return;
    }
    if (p?.kind === "item") kind = "item";
    setEditId(null);
    setDraft({
      id: uid(),
      parentId: parent,
      kind,
      name: "",
      color: activeType.color,
      image: "",
      description: "",
      props: [],
      order: children(tree!.nodes, parent).length,
    });
    if (ops) openChildModal("node");
    else setModal("node");
  }
  function editNode(n: Node) {
    if (!owned) return;
    setEditId(n.id);
    setDraft(clone(n));
    if (ops) openChildModal("node");
    else setModal("node");
  }
  function submitNode(e: React.FormEvent, autoTranslate = false) {
    e.preventDefault();
    if (!draft || !tree || !owned || busy) return;
    const apply = (next: Node[]) => {
      if (!commit(next)) return;
      setSelected(draft.id);
      if (draft.parentId) setExpanded((x) => new Set([...x, draft.parentId!]));
      setModal(null);
    };
    try {
      const next = validateNodes(
        editId
          ? tree.nodes.map((n) => (n.id === editId ? draft : n))
          : [...tree.nodes, draft],
      );
      if (!autoTranslate || isMetaTree(tree)) {
        apply(next);
        return;
      }
      void run(async () => {
        const candidate = next.find((node) => node.id === draft.id);
        if (!candidate) throw Error(messages.nodeNotFound);
        const [translated] = await translateTreeData([candidate], definitions, tree.id);
        if (latestTree.current !== tree)
          throw Error(messages.theTreeChangedWhilePreparingTheRequest);
        apply(next.map((node) => node.id === draft.id ? translated : node));
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.anErrorOccurred);
    }
  }
  const [nodeDropTarget, setNodeDropTargetState] = useState<{
    id: string;
    zone: "before" | "inside" | "after";
  } | null>(null);
  function canDropNode(id: string, zone: "before" | "inside" | "after") {
    if (!tree || !drag.current || id === drag.current) return false;
    const target = tree.nodes.find(n => n.id === id);
    if (!target) return false;
    try {
      const parent = zone === "inside" ? id : target.parentId;
      const siblings = children(tree.nodes, parent).filter(n=>n.id!==drag.current);
      const before = zone === "before" ? id : zone === "after" ? siblings[siblings.findIndex(n=>n.id===id)+1]?.id : undefined;
      const next = relocate(tree.nodes, drag.current, parent, before);
      if (isMetaTree(tree)) validateMetaNodes(next);
      return true;
    } catch { return false; }
  }
  function setNodeDropTarget(target: {id:string;zone:"before"|"inside"|"after"} | null) {
    setNodeDropTargetState(target && canDropNode(target.id,target.zone) ? target : null);
  }
  const [movementNode, setMovementNode] = useState<string | null>(null);
  function performBranchMove(id: string, mode: BranchMove, dryRun = false) {
    if (!tree || !owned) return false;
    try {
      const next = branchMove(tree.nodes, id, mode);
      if (isMetaTree(tree)) validateMetaNodes(next);
      if (!dryRun) {
        commit(next);
        setMovementNode(null);
      }
      return true;
    } catch (e) {
      if (!dryRun) setError(e instanceof Error ? e.message : messages.anErrorOccurred);
      return false;
    }
  }
  const { canvasRef, trackNodeDrag, stopDragScroll } = useCanvasDrag(drag, () =>
    setNodeDropTarget(null),
  );
  function finishNodeDrag() {
    drag.current = null;
    setNodeDropTarget(null);
    stopDragScroll();
  }
  function nodeDragOver(e: React.DragEvent, n: Node) {
    if (
      favoritesOnly ||
      !owned ||
      !drag.current ||
      !canvasRef.current?.contains(e.currentTarget)
    )
      return;
    trackNodeDrag(e);
    e.preventDefault();
    e.stopPropagation();
    const zone = dropZone(e, e.currentTarget.getBoundingClientRect(), view === "grid", document.documentElement.dir === "rtl");
    setNodeDropTarget({ id: n.id, zone });
  }
  function moveNode(id: string, parentId: string | null, order?: number) {
    if (!tree || !owned) return;
    try {
      const before =
        order === undefined
          ? undefined
          : children(tree.nodes, parentId).filter((n) => n.id !== id)[order]
              ?.id;
      if (commit(relocate(tree.nodes, id, parentId, before)) && parentId)
        setExpanded((s) => new Set([...s, parentId]));
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.anErrorOccurred);
    }
  }
  function deleteNode(n: Node) {
    if (
      !tree ||
      !confirm(
        $tr(
          isMetaTree(tree) ? messages.deleting0WillDeleteItsRepresentedFolders : messages.delete0AndAllDescendantsYouCan,
          n.name,
        ),
      )
    )
      return;
    const ids = descendants(tree.nodes, n.id);
    commit(tree.nodes.filter((x) => !ids.has(x.id)));
    if (ids.has(selected || "")) setSelected(null);
    if (ids.has(scope || "")) setScope(null);
    setOps(null);
  }
  function copyNode(n: Node, cut = false) {
    if (!tree) return;
    if (cut && dirty && !isMetaTree(tree)) {
      setError(messages.saveTheTreeBeforeCuttingABranch);
      return;
    }
    const ids = descendants(tree.nodes, n.id);
    setClipboard({
      nodes: clone(tree.nodes.filter((x) => ids.has(x.id))),
      propertyDefinitions: clone(
        tree.propertyDefinitions || inferDefinitions(tree.nodes),
      ),
      root: n.id,
      cut,
      tree: tree.id,
      version: tree.version,
    });
    setOps(null);
    setNotice(
      cut ? messages.branchCutChooseADestination : messages.branchCopied,
    );
  }
  function paste(parent: string | null) {
    if (!tree || !owned || !clipboard) return;
    if (isMetaTree(tree) !== clipboard.tree.startsWith("meta_")) {
      setError(messages.copyingAndMovingBetweenAdvancedManagementAnd);
      return;
    }
    if (isMetaTree(tree) && parent && tree.nodes.find(n => n.id === parent)?.kind !== "category") {
      setError(messages.foldersAndTreesCanOnlyBePlaced);
      return;
    }
    if (clipboard.cut && clipboard.tree !== tree.id) {
      if (dirty) {
        setError(messages.saveTheDestinationTreeBeforeMoving);
        return;
      }
      const captured = clipboard;
      run(async () => {
        const result = await api(
          "/api/trees",
          {
            id: tree.id,
            version: tree.version,
            action: "transfer",
            sourceId: captured.tree,
            sourceVersion: captured.version,
            nodeId: captured.root,
            parentId: parent,
          },
          "PUT",
        );
        setClipboard(null);
        await workspace();
        await openTree(tree.id, true);
        setSelected(result.id);
        setNotice(messages.theBranchWasMovedBetweenTreesAnd);
      });
      return;
    }
    if (clipboard.cut) {
      moveNode(clipboard.root, parent);
      setClipboard(null);
      return;
    }
    const ids = new Map(clipboard.nodes.map((n) => [n.id, uid()]));
    const nodes = clipboard.nodes.map((n) => ({
      ...n,
      id: ids.get(n.id)!,
      ...(isMetaTree(tree) ? {metaVisibility:"private",metaPending:false} : {}),
      parentId: n.id === clipboard.root ? parent : ids.get(n.parentId!)!,
      order:
        n.id === clipboard.root ? children(tree.nodes, parent).length : n.order,
    }));
    try {
      const merged = mergePropertySchemas(
        tree.propertyDefinitions || inferDefinitions(tree.nodes),
        clipboard.propertyDefinitions,
        nodes,
      );
      commit([...tree.nodes, ...merged.nodes], merged.propertyDefinitions);
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.anErrorOccurred);
    }
  }
  async function createTree(e: React.FormEvent, includeExample = false) {
    e.preventDefault();
    if (!protect()) return;
    requestLeave(() => performCreateTree(includeExample));
  }
  async function performCreateTree(includeExample: boolean) {
    await run(async () => {
      const t = await api("/api/trees", {
        ...newTree,
        folder: newTree.folder || null,
        nodes: initialQuizNodes(includeExample, newTree.type, types, $tr),
      });
      setModal(null);
      await workspace();
      await openTree(t.id, true);
    });
  }
  async function saveAs(filtered = false) {
    if (!tree || !protect() || isMetaTree(tree)) return;
    const name = prompt(
      $tr(messages.newCopyName),
      tree.name + (filtered ? $tr(messages.filtered) : $tr(messages.copy)),
    );
    if (!name?.trim()) return;
    await run(async () => {
      const t = await api("/api/trees", {
        name,
        type: tree.type,
        color: tree.color,
        folder: tree.owner === user?.id ? tree.folder : null,
        nodes: filtered ? filteredTreeNodes() : tree.nodes,
        propertyDefinitions: tree.propertyDefinitions,
      });
      setDirty(false);
      await workspace();
      await openTree(t.id, true);
      setModal(null);
    });
  }
  async function detach(n: Node) {
    if (!tree || !owned || isMetaTree(tree)) return;
    if (dirty) {
      setError(messages.saveTheTreeBeforeDetachingABranch);
      return;
    }
    if (
      !confirm(
        $tr(
          messages.turn0AndItsDescendantsIntoA,
          n.name,
        ),
      )
    )
      return;
    await run(async () => {
      const t = await api(
        "/api/trees",
        { action: "detach", id: tree.id, nodeId: n.id, version: tree.version },
        "PUT",
      );
      setOps(null);
      await workspace();
      await openTree(t.id, true);
    });
  }
  async function visibility(action: string, id = tree?.id) {
    if (!id || id.startsWith("meta_")) return;
    await run(async () => {
      await api("/api/trees", { id, action }, "PUT");
      await workspace();
      if (tree?.id === id) await openTree(id, true);
      setNotice(
        action === "requestPublic"
          ? messages.publicationRequestSentToTheAdministrator
          : messages.visibilityUpdated,
      );
    });
  }
  async function uploadImage(file: File) {
    await run(async () => {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/media", { method: "POST", body: form });
      const data: any = await res.json();
      if (!res.ok) throw Error(data.error);
      setDraft((d) => (d ? { ...d, image: data.url } : d));
    });
  }
  function drop(
    e: React.DragEvent,
    n: Node | null,
    zone?: "before" | "inside" | "after",
  ) {
    e.preventDefault();
    e.stopPropagation();
    if (favoritesOnly || !canvasRef.current?.contains(e.currentTarget)) {
      finishNodeDrag();
      return;
    }
    if (drag.current && owned && tree) {
      const target =
        zone && n
          ? { id: n.id, zone }
          : nodeDropTarget?.id === n?.id
            ? nodeDropTarget
            : null;
      try {
        let parent = n?.id || null,
          before: string | undefined;
        if (n && target && target.zone !== "inside") {
          parent = n.parentId;
          const siblings = children(tree.nodes, parent).filter(
            (x) => x.id !== drag.current,
          );
          before =
            target.zone === "before"
              ? n.id
              : siblings[siblings.findIndex((x) => x.id === n.id) + 1]?.id;
        }
        if (
          commit(relocate(tree.nodes, drag.current, parent, before)) &&
          parent
        )
          setExpanded((s) => new Set([...s, parent]));
      } catch (error) {
        setError(error instanceof Error ? error.message : messages.anErrorOccurred);
      }
    }
    finishNodeDrag();
  }
  function startImport(intoCurrent = false) {
    if (intoCurrent && isMetaTree(tree)) return;
    if (!protect()) return;
    if (intoCurrent && (!tree || !owned)) return;
    setImportTarget(intoCurrent ? "current" : "new");
    importTreeId.current = intoCurrent ? tree!.id : null;
    const parent = intoCurrent ? scope || "" : "";
    setImportParent(parent);
    setImportPosition(
      intoCurrent ? children(tree!.nodes, parent || null).length : 0,
    );
    setImportNodes(null);
    setImportSource(null);
    setImportWarnings([]);
    setImportImageCount(0);
    setImportPreviewSettings("");
    openChildModal("import");
  }
  async function showImportPreview(
    source: ImportSource,
    settings: ImportSettings,
  ) {
    const { previewImport } = await import("../lib/import-source");
    const result = previewImport(
      source,
      settings,
      importTarget === "current" && tree?.id === importTreeId.current ? definitions : undefined,
    );
    setImportNodes(result.nodes);
    setImportDefinitions(result.definitions);
    setImportColor(result.color || null);
    setImportWarnings(result.warnings);
    importImages.current = result.images;
    setImportImageCount(Object.keys(result.images).length);
    setImportPreviewSettings(JSON.stringify(settings));
    importPreviewReadKey.current = importReadKey.current;
    setImportProgress("");
    openChildModal("importPreview");
  }
  async function importFile(file: File, manual = false) {
    if (!protect()) return;
    await run(async () => {
      setImportProgress("");
      setImportDefinitions(undefined);
      setImportColor(null);
      setImportNodes(null);
      setImportSource(null);
      setImportPreviewSettings("");
      importPreviewReadKey.current = "";
      setImportWarnings([]);
      importUploaded.current = {};
      const { readImportSource } = await import("../lib/import-source");
      const settings: ImportSettings = {
        ...importSettings,
        rtl: getLocale(language).direction === "rtl",
        mapping: null,
      };
      const source = await readImportSource(
        file,
        manual ? "txt" : importFormat,
        settings,
        { ocrLanguage, forceOcr, progress: setImportProgress },
      );
      if (source.columns.length)
        settings.mapping = detectMapping(source.columns);
      importFileRef.current = file;
      importReadKey.current = JSON.stringify([
        settings.headerRow,
        settings.documentColumns,
        settings.headingSize,
        ocrLanguage,
        forceOcr,
      ]);
      setImportSource(source);
      setImportSettings(settings);
      setImportName(file.name.replace(/\.[^.]+$/, ""));
      // Open the mapper even if the first automatic guess requires correction.
      openChildModal("importPreview");
      await showImportPreview(source, settings);
    });
  }
  async function rebuildImport() {
    if (!importSource || !importFileRef.current) return;
    await run(async () => {
      let source = importSource;
      let settings = importSettings;
      const readKey = JSON.stringify([
        settings.headerRow,
        settings.documentColumns,
        settings.headingSize,
        ocrLanguage,
        forceOcr,
      ]);
      if (readKey !== importReadKey.current) {
        const { readImportSource } = await import("../lib/import-source");
        source = await readImportSource(
          importFileRef.current!,
          source.format,
          settings,
          { ocrLanguage, forceOcr, progress: setImportProgress },
        );
        importReadKey.current = readKey;
        setImportSource(source);
        if (
          source.columns.length &&
          !source.columns.includes(settings.mapping?.name || "")
        ) {
          settings = { ...settings, mapping: detectMapping(source.columns) };
          setImportSettings(settings);
        }
      }
      await showImportPreview(source, settings);
    });
  }
  async function acceptImport(e: React.MouseEvent<HTMLButtonElement>, automaticTranslation = false) {
    e.preventDefault();
    if (busy) return;
    if (dirty && importTarget === "new") {
      requestLeave(() => performAcceptImport(automaticTranslation));
      return;
    }
    await performAcceptImport(automaticTranslation);
  }
  async function performAcceptImport(automaticTranslation: boolean) {
    if (
      !importNodes ||
      (importTarget !== "current" && !importName.trim()) ||
      importNeedsPreview
    )
      return;
    await run(async () => {
      let nodes = clone(importNodes);
      let insertion: Awaited<
        ReturnType<typeof import("../lib/import-into-tree").importIntoTree>
      > | null = null;
      if (importTarget === "current") {
        if (!tree || !owned || tree.id !== importTreeId.current)
          throw Error(messages.couldNotCompleteTheOperation);
        if (latestTree.current !== tree)
          throw Error(messages.theTreeChangedWhilePreparingTheRequest);
        const { importIntoTree } = await import("../lib/import-into-tree");
        insertion = importIntoTree(
          tree,
          nodes,
          importDefinitions,
          importParent || null,
          importPosition,
        );
      }
      if (automaticTranslation) {
        nodes = await translateTreeData(
          validateNodes(nodes),
          importDefinitions,
          insertion ? tree!.id : undefined,
        );
        if (insertion && latestTree.current !== tree)
          throw Error(messages.theTreeChangedWhilePreparingTheRequest);
      }
      for (const node of nodes) {
        const data = importImages.current[node.id];
        if (!data) continue;
        if (!importUploaded.current[node.id]) {
          const response = await fetch(data);
          const blob = await response.blob();
          const form = new FormData();
          form.append(
            "file",
            new File([blob], "imported-image.png", { type: blob.type }),
          );
          const upload = await fetch("/api/media", {
            method: "POST",
            body: form,
          });
          const result: any = await upload.json();
          if (!upload.ok) throw Error(result.error || messages.imageUploadFailed);
          importUploaded.current[node.id] = result.url;
        }
        node.image = importUploaded.current[node.id];
      }
      if (insertion) {
        if (latestTree.current !== tree)
          throw Error(messages.theTreeChangedWhilePreparingTheRequest);
        const byId = new Map(insertion.nodes.map((n) => [n.id, n]));
        for (const node of nodes) {
          const mapped = byId.get(insertion.idMap.get(node.id)!);
          if (!mapped) throw Error(messages.couldNotCompleteTheOperation);
          mapped.image = node.image;
          if (automaticTranslation) mapped.dataTranslations = node.dataTranslations;
        }
        if (!commit(insertion.nodes, insertion.propertyDefinitions)) return;
        if (importParent)
          setExpanded((prev) => new Set([...prev, importParent]));
        setScope(importParent || null);
        setSelected(insertion.roots[0] || null);
        setImportNodes(null);
        setModal(null);
        setNotice(messages.nodesInsertedSaveToKeepTheChanges);
        return;
      }
      const result = await api("/api/trees", {
        name: importName,
        type: newTree.type,
        folder: null,
        nodes,
        propertyDefinitions: importDefinitions,
        color: importColor,
      });
      await workspace();
      setImportNodes(null);
      setModal(null);
      await openTree(result.id, true);
      setNotice(messages.treeImportedAsAPrivateCopy);
    });
  }
  async function chat() {
    if (!tree || !owned) return;
    await run(async () => {
      let context = tree.nodes;
      if (chatMode === "ai" && scope) {
        const ids = descendants(tree.nodes, scope);
        let parent = tree.nodes.find((n) => n.id === scope)?.parentId;
        const index = nodeIndex(tree.nodes);
        while (parent) {
          ids.add(parent);
          parent = index.byId.get(parent)?.parentId;
        }
        context = tree.nodes.filter((n) => ids.has(n.id));
      }
      const result = await api("/api/assistant", {
        treeId: tree.id,
        nodes: context,
        scope,
        message: chatMessage,
        mode: chatMode,
        language,
      });
      if (
        latestTree.current?.id !== tree.id ||
        latestTree.current.nodes !== tree.nodes
      )
        throw Error(messages.theTreeChangedWhilePreparingTheRequest);
      if (!commit(applyPlan(tree.nodes, result.plan.operations))) return;
      setChatPlan(result.plan);
      setChatRevision(tree.nodes);
      setChatMessage("");
      setNotice(messages.theRequestWasAppliedSaveToKeep);
    });
  }
  async function accountAction(action: string) {
    await run(async () => {
      const result = await api("/api/account", {
        action,
        email: auth.email,
        language,
      });
      setNotice(
        result.message
          ? result.message
          : messages.verificationEmailSentCheckYourInbox,
      );
      if (action === "forgotPassword") setModal("auth");
    });
  }
  async function exportFile(format: string) {
    if (!tree) return;
    // Open synchronously while the click still grants popup permission, including Android's print bridge.
    const popup = format.includes("pdf") ? window.open("", "_blank") : null;
    await run(async () => {
      try {
        const tools = await import("../lib/office");
        const options = { ...exportOptions, language };
        if (format === "word" || format === "word-pdf")
          await tools.exportWord(tree, options);
        if (format === "excel")
          await tools.exportExcel(
            { ...tree, nodes: filteredTreeNodes() },
            columns,
            exportOptions.sum,
            language,
            options,
          );
        if (["json", "yaml", "txt"].includes(format))
          await tools.downloadStructured(tree, format, options);
        if (format.includes("pdf")) tools.printTree(tree, options, popup);
        setNotice(
          format.includes("pdf")
            ? messages.chooseSaveAsPdfInThePrint
            : messages.filePrepared,
        );
      } catch (error) {
        popup?.close?.();
        throw error;
      }
    });
  }
  async function authenticate(e: React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      if (modal === "password") {
        await api("/api/auth", {
          action: "password",
          currentPassword: auth.currentPassword,
          password: auth.newPassword,
        });
        setNotice(messages.passwordChanged);
      } else
        await api("/api/auth", {
          action: authMode,
          email: auth.email,
          password: auth.password,
          language,
        });
      setAuth({
        email: "",
        password: "",
        currentPassword: "",
        newPassword: "",
      });
      setModal(null);
      await workspace();
    });
  }
  useEffect(() => {
    setMultiIds(new Set());
  }, [tree?.id]);
  return {
    multiIds,
    setMultiIds,
    libraryNodeList,
    libraryOrder,
    libraryZone,
    setLibraryZone,
    libraryMovement,
    setLibraryMovement,
    performLibraryMove,
    libraryItemDropProps,
    toggleMulti,
    nodeDropTarget,
    setNodeDropTarget,
    canvasRef,
    trackNodeDrag,
    finishNodeDrag,
    nodeDragOver,
    movementNode,
    setMovementNode,
    performBranchMove,
    importTarget,
    importParent,
    setImportParent,
    importPosition,
    setImportPosition,
    startImport,
    requestLeave,
    updateApplication,
    leaveOpen,
    leaving,
    cancelLeave,
    resolveLeave,
    logout,
    gridColumns,
    setGridColumns,
    inspectorSize,
    setInspectorSize,
    preferences,
    resetPreferences,
    resetTreePreferences,
    cardFace,
    toggleCardFace,
    favoritesOnly,
    setFavoritesOnly,
    favoriteIds,
    favoritesReady,
    toggleFavorite,
    draftTreeId,
    setDraftTreeId,
    deleteSavedDraft,
    draftItems,
    draftError: draftError ? $tr(draftError) : "",
    restoreDraft,
    importSettings,
    setImportSettings,
    importSource,
    importWarnings,
    importImageCount,
    importNeedsPreview,
    rebuildImport,
    importDefinitions,
    setImportDefinitions,
    language,
    theme,
    setLanguage,
    setTheme,
    $tr,
    capabilities,
    setCapabilities,
    chatMessage,
    setChatMessage,
    chatMode,
    setChatMode,
    chatPlan,
    setChatPlan,
    chatRevision,
    setChatRevision,
    importText,
    setImportText,
    importName,
    setImportName,
    importNodes,
    setImportNodes,
    importProgress,
    setImportProgress,
    forceOcr,
    setForceOcr,
    ocrLanguage,
    setOcrLanguage,
    recoveryToken,
    setRecoveryToken,
    displayLimit,
    setDisplayLimit,
    user,
    setUser,
    trees,
    setTrees,
    folders,
    setFolders,
    types,
    setTypes,
    tree,
    setTree,
    selected,
    setSelected,
    inspectorCollapsed,
    setInspectorCollapsed,
    scope,
    setScope,
    view,
    setView,
    expanded,
    setExpanded,
    folderExpanded,
    setFolderExpanded,
    search,
    setSearch,
    librarySearch,
    setLibrarySearch,
    busy,
    setBusy,
    loading,
    setLoading,
    // Store source messages; display them in the current locale even if it changed after the operation.
    error: error ? $tr(error) : "",
    setError,
    notice: notice ? $tr(notice) : "",
    setNotice,
    dirty,
    setDirty,
    past,
    setPast,
    future,
    setFuture,
    modal,
    setModal,
    dialogDepth,
    openChildModal,
    closeModal,
    ops,
    setOps,
    draft,
    setDraft,
    editId,
    setEditId,
    slide,
    setSlide,
    showProps,
    setShowProps,
    sidebar,
    setSidebar,
    clipboard,
    clipboardIds,
    setClipboard,
    sort,
    setSort,
    filters,
    setFilters,
    typeForm,
    setTypeForm,
    newTree,
    setNewTree,
    folderForm,
    setFolderForm,
    newFolder,
    manageFolder,
    folderRequest,
    libraryDrag,
    setLibraryDrag,
    libraryDropTarget,
    setLibraryDropTarget,
    startLibraryDrag,
    finishLibraryDrag,
    moveLibraryItem,
    libraryDropProps,
    folderRevision,
    exportOptions,
    setExportOptions,
    columns,
    setColumns,
    auth,
    setAuth,
    authMode,
    setAuthMode,
    drag,
    fileRef,
    importFormat,
    setImportFormat,
    owned,
    current,
    typeName,
    activeType,
    sortActive,
    allFlat,
    matching,
    levelNodes,
    customKeys,
    keys,
    label,
    propEntries,
    cell,
    visibleRows,
    filteredTreeNodes,
    workspace,
    protect,
    goHome,
    run,
    openTree,
    openMetaTree,
    commit,
    commitSchema,
    undo,
    redo,
    save,
    addNode,
    editNode,
    submitNode,
    moveNode,
    deleteNode,
    copyNode,
    paste,
    createTree,
    saveAs,
    detach,
    visibility,
    uploadImage,
    toggle,
    depth,
    drop,
    outlineRows,
    searchOptions,
    setSearchOptions,
    searchActive,
    fieldInfo,
    filterRule,
    setFilterRule,
    clearFilters,
    filterErrors,
    definitions,
    importFile,
    acceptImport,
    chat,
    accountAction,
    exportFile,
    authenticate,
  };
}
