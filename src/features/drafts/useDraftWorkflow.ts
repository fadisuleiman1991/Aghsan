"use client";
import { useAppPrompts } from "../../shared/ui/AppPrompts";
import { useEffect, useRef, useState } from "react";
import { api } from "../../infrastructure/browser/workspace-api";
import { messages } from "../../shared/i18n/translations";
import type { User } from "../../shared/accounts/user";
import { repairExistingMultipleValues } from "../../domain/properties/multiple-property-values";
import { validateDefinitions } from "../../domain/properties/tree-properties";
import type { Tree } from "../../domain/trees/model";
import type { Run, Refresh, Translate } from "../../workspace/contracts";

import type { RequestLeave, OpenTree } from "../../workspace/contracts";
import { isMetaTree } from "../../domain/meta/meta-tree";
import { draftSource, type DraftLifecycle } from "../../domain/drafts/lifecycle";
import { propertyTreePrefix } from "../../domain/properties/property-tree";
import { readDraftStatuses, unknownDraftStatuses } from "../../infrastructure/browser/draft-lifecycle";
import {
  listDrafts,
  saveDraft,
  removeDraft,
  canRestoreDraft,
  restoreLibraryDraftRows,
} from "../../infrastructure/browser/drafts";
import type { Draft } from "../../infrastructure/browser/drafts";
import type { useDialogNavigation } from "../../workspace/hooks/useDialogNavigation";
import type { useTreeEditor } from "../tree-editor/hooks/useTreeEditor";

type Dialogs = ReturnType<typeof useDialogNavigation>;
type Editor = ReturnType<typeof useTreeEditor>;

export function useDraftWorkflow({
  tree,
  owned,
  dirty,
  user,
  modal,
  setModal,
  setTree,
  setDirty,
  setPast,
  setFuture,
  run,
  protect,
  requestLeave,
  workspace,
  openTree,
  $tr,
  restoreProjectedDraft,
}: Pick<Dialogs, "modal" | "setModal"> &
  Pick<Editor, "tree" | "owned" | "dirty" | "setTree" | "setDirty" | "setPast" | "setFuture"> & {
    user: User | null;
    run: Run;
    protect: () => boolean;
    requestLeave: RequestLeave;
    workspace: Refresh;
    openTree: OpenTree;
    $tr: Translate;
    restoreProjectedDraft?: (draft: Draft, isCurrent: () => boolean) => Promise<boolean>;
  }) {
  const { confirmAction } = useAppPrompts();
  const [draftTreeId, setDraftTreeId] = useState<string | null>(null);
  const [draftItems, setDraftItems] = useState<Draft[]>([]);
  const [draftStatuses, setDraftStatuses] = useState<Map<string, DraftLifecycle>>(new Map());
  const [draftError, setDraftError] = useState("");
  const draftQueue = useRef(Promise.resolve());
  const account = useRef<{ owner: string | null; generation: number }>({ owner: null, generation: 0 });
  const identity = user?.id ?? null;
  if (account.current.owner !== identity)
    account.current = { owner: identity, generation: account.current.generation + 1 };
  const refreshGeneration = useRef(0);
  const deletedSources = useRef(new Set<string>());
  const archivedSources = useRef(new Set<string>());
  const sourceKey = (owner: string, id: string) => JSON.stringify([owner, id]);
  const permanentlyDeleted = (owner: string, id: string) => {
    const source = draftSource(id, owner);
    return source.kind === "tree" && deletedSources.current.has(sourceKey(owner, source.id));
  };
  const queueDraftWrite = (write: () => Promise<void>) => {
    const next = draftQueue.current.catch(() => {}).then(write);
    draftQueue.current = next.catch(() => {});
    return next;
  };
  // Called only for a server-confirmed hard deletion. Both the normal tree
  // draft and its projected property editor draft share the same source.
  const removeDeletedSource = async (owner: string, id: string) => {
    deletedSources.current.add(sourceKey(owner, id));
    await removeDraft(owner, id);
    await removeDraft(owner, propertyTreePrefix + id);
  };
  const refreshDrafts = async () => {
    const session = account.current, owner = session.owner, generation = ++refreshGeneration.current;
    const current = () => account.current === session && refreshGeneration.current === generation;
    if (!owner) {
      setDraftItems([]);
      setDraftStatuses(new Map());
      setDraftError("");
      return;
    }
    try {
      await draftQueue.current;
      const items = await listDrafts(owner);
      if (!current()) return;
      let statuses: Map<string, DraftLifecycle>;
      try { statuses = await readDraftStatuses(owner, items); }
      catch { statuses = unknownDraftStatuses(owner, items); }
      if (!current()) return;
      for (const item of items) {
        const source = draftSource(item.treeId, owner), key = sourceKey(owner, source.id);
        if (source.kind !== "tree") continue;
        const status = statuses.get(item.treeId);
        if (status === "archived") archivedSources.current.add(key);
        else if (status === "active" || status === "deleted") archivedSources.current.delete(key);
        else if (archivedSources.current.has(key)) statuses.set(item.treeId, "archived");
      }
      const deleted = new Set(items.flatMap(item => {
        const source = draftSource(item.treeId, owner);
        return source.kind === "tree" && (statuses.get(item.treeId) === "deleted" || permanentlyDeleted(owner, item.treeId)) ? [source.id] : [];
      }));
      let storageFailed = false;
      if (deleted.size) await queueDraftWrite(async () => {
        if (!current()) return;
        for (const id of deleted) {
          if (!current()) return;
          try { await removeDeletedSource(owner, id); } catch { storageFailed = true; }
        }
      });
      if (!current()) return;
      const visible = items.filter(item => !permanentlyDeleted(owner, item.treeId) &&
        statuses.get(item.treeId) !== "archived" && statuses.get(item.treeId) !== "deleted");
      setDraftItems(visible);
      setDraftStatuses(statuses);
      setDraftError(storageFailed ? messages.unableToSaveTheDraftOnThis : "");
      return visible;
    } catch {
      if (current()) setDraftError(messages.unableToSaveTheDraftOnThis);
    }
  };
  const lastEffectOwner = useRef<string | null>(null);
  useEffect(() => {
    const changed = lastEffectOwner.current !== identity;
    lastEffectOwner.current = identity;
    if (changed || !user || modal === "drafts") void refreshDrafts();
  }, [user?.id, modal]);
  useEffect(() => {
    if (!owned || !dirty || !tree || !user) return;
    const session = account.current, owner = user.id, snapshot = structuredClone(tree);
    void queueDraftWrite(async () => {
      if (permanentlyDeleted(owner, snapshot.id)) return;
      try {
        await saveDraft(owner, snapshot);
        if (account.current === session) setDraftError("");
      } catch {
        if (account.current === session) setDraftError(messages.unableToSaveTheDraftOnThis);
      }
    });
  }, [tree, dirty, owned, user?.id]);
  async function deleteSavedDraft(item: Draft) {
    if (!user || item.owner !== user.id) return;
    const session = account.current;
    if (session.owner !== user.id) return;
    if (
      !draftTreeId &&
      !(await confirmAction($tr(messages.deleteThisDraftFromTheDevice), true, {
        submitLabel: $tr(messages.deleteDraft),
      }))
    )
      return;
    if (account.current !== session) return;
    await run(async () => {
      await queueDraftWrite(async () => {
        if (account.current === session) await removeDraft(item.owner, item.treeId);
      });
      if (account.current !== session) return;
      await refreshDrafts();
      if (account.current === session && draftTreeId) setModal(null);
    });
  }
  async function restoreDraft(item: Draft, asCopy = false, force = false) {
    if (!user || item.owner !== user.id || !protect()) return;
    const session = account.current;
    if (session.owner !== user.id) return;
    if (permanentlyDeleted(item.owner, item.treeId)) return;
    if (dirty && !force) {
      requestLeave(() => restoreDraft(item, asCopy, true));
      return;
    }
    await run(async () => {
      if (account.current !== session) return;
      // A stale open dialog must not restore a just-archived or deleted tree.
      // A failed check is not deletion evidence; ordinary restore still has
      // its original owner, ID, version and meta-snapshot validation below.
      let status: DraftLifecycle | undefined;
      try { status = (await readDraftStatuses(item.owner, [item])).get(item.treeId); } catch {}
      if (account.current !== session) return;
      const source = draftSource(item.treeId, item.owner);
      if (status === "deleted" && source.kind === "tree") {
        await clearDeletedTreeDrafts(item.owner, source.id);
        throw Error(messages.treeUnavailable);
      }
      if (status === "archived" || permanentlyDeleted(item.owner, item.treeId) ||
          ((status === undefined || status === "unavailable") && source.kind === "tree" && archivedSources.current.has(sourceKey(item.owner, source.id)))) {
        await refreshDrafts();
        throw Error(messages.treeUnavailable);
      }
      if (!asCopy && (await restoreProjectedDraft?.(item, () => account.current === session))) return;
      if (account.current !== session) return;
      if (asCopy && (isMetaTree(item.tree) || item.treeId.startsWith("property_tree_")))
        throw Error(messages.theAdvancedManagementTreeCannotBeCopied);
      const restoredNodes=isMetaTree(item.tree)?item.tree.nodes:repairExistingMultipleValues(item.tree.nodes,item.tree.propertyDefinitions??[]);
      if (asCopy) {
        const result = await api("/api/trees", {
          name: item.tree.name + " — " + $tr(messages.draft),
          type: item.tree.type,
          color: item.tree.color,
          nodes: restoredNodes,
          propertyDefinitions: item.tree.propertyDefinitions,
          taskStages: item.tree.taskStages,
          examPlan: item.tree.examPlan,
          nodeLevels: item.tree.nodeLevels,
          relationTypes: item.tree.relationTypes,
        });
        if (account.current !== session) return;
        await workspace();
        if (account.current !== session) return;
        await openTree(result.id, true);
        if (account.current === session) setModal(null);
        return;
      }
      const fresh = await api(
        isMetaTree(item.tree) ? "/api/meta" : "/api/trees?id=" + encodeURIComponent(item.treeId),
      );
      if (account.current !== session) return;
      if (!canRestoreDraft(item, fresh, user.id))
        throw Error(
          isMetaTree(fresh)
            ? messages.theLibraryChangedInAnotherWindowReopen
            : messages.theOriginalTreeHasChangedRestoreThe,
        );
      setTree({
        ...fresh,
        nodes: isMetaTree(fresh) ? restoreLibraryDraftRows(fresh, restoredNodes) : restoredNodes,
        draftNodeAudit: item.tree.draftNodeAudit,
        propertyDefinitions: item.tree.propertyDefinitions === undefined ? undefined : validateDefinitions(item.tree.propertyDefinitions,true),
        taskStages: item.tree.taskStages,
        examPlan: item.tree.examPlan,
        nodeLevels: item.tree.nodeLevels,
        relationTypes: item.tree.relationTypes,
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

  async function promptForDraft(id: string) {
    if (!user) return;
    const session = account.current;
    if (session.owner !== user.id) return;
    const items = await refreshDrafts();
    if (account.current === session && items?.some(d => d.treeId === id)) {
      setDraftTreeId(id);
      setModal("drafts");
    }
  }

  async function persistSnapshot(owner: string, snapshot: Tree) {
    await queueDraftWrite(async () => {
      if (permanentlyDeleted(owner, snapshot.id)) throw Error(messages.treeUnavailable);
      await saveDraft(owner, snapshot);
    });
  }

  async function discardSnapshot(owner: string, treeId: string) {
    await queueDraftWrite(async () => { await removeDraft(owner, treeId); });
    if (account.current.owner === owner) await refreshDrafts();
  }

  async function clearDeletedTreeDrafts(owner: string, id: string) {
    const session = account.current;
    if (session.owner !== owner) return;
    // Invalidate any outstanding list before the acknowledged deletion.
    ++refreshGeneration.current;
    try {
      await queueDraftWrite(async () => {
        if (account.current === session) await removeDeletedSource(owner, id);
      });
      if (account.current === session) await refreshDrafts();
    } catch {
      if (account.current === session) setDraftError(messages.unableToSaveTheDraftOnThis);
    }
  }

  async function clearAfterSave(treeId: string) {
    if (!user) return;
    const session = account.current;
    try {
      await discardSnapshot(user.id, treeId);
    } catch {
      if (account.current === session) setDraftError(messages.unableToSaveTheDraftOnThis);
    }
  }

  return {
    draftTreeId,
    setDraftTreeId,
    draftItems,
    draftStatuses,
    draftError,
    clearDeletedTreeDrafts,
    deleteSavedDraft,
    restoreDraft,
    promptForDraft,
    persistSnapshot,
    discardSnapshot,
    clearAfterSave,
  };
}
