"use client";
import { useAppPrompts } from "../../shared/ui/AppPrompts";
import { useEffect, useRef, useState } from "react";
import { api } from "../../infrastructure/browser/workspace-api";
import { messages } from "../../shared/i18n/translations";
import type { User } from "../../shared/accounts/user";
import { validateDefinitions } from "../../domain/properties/tree-properties";
import type { Tree } from "../../domain/trees/model";
import type { Run, Refresh, Translate } from "../../workspace/contracts";

import type { RequestLeave, OpenTree } from "../../workspace/contracts";
import { isMetaTree } from "../../domain/meta/meta-tree";
import {
  listDrafts,
  saveDraft,
  removeDraft,
  canRestoreDraft,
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
    restoreProjectedDraft?: (draft: Draft) => Promise<boolean>;
  }) {
  const { confirmAction } = useAppPrompts();
  const [draftTreeId, setDraftTreeId] = useState<string | null>(null);
  const [draftItems, setDraftItems] = useState<Draft[]>([]);
  const [draftError, setDraftError] = useState("");
  const draftQueue = useRef(Promise.resolve());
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
      snapshot = structuredClone(tree);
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
    if (
      !draftTreeId &&
      !(await confirmAction($tr(messages.deleteThisDraftFromTheDevice), true, {
        submitLabel: $tr(messages.deleteDraft),
      }))
    )
      return;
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
      if (!asCopy && (await restoreProjectedDraft?.(item))) return;
      if (asCopy && (isMetaTree(item.tree) || item.treeId.startsWith("property_tree_")))
        throw Error(messages.theAdvancedManagementTreeCannotBeCopied);
      if (asCopy) {
        const result = await api("/api/trees", {
          name: item.tree.name + " — " + $tr(messages.draft),
          type: item.tree.type,
          color: item.tree.color,
          nodes: item.tree.nodes,
          propertyDefinitions: item.tree.propertyDefinitions,
          taskStages: item.tree.taskStages,
          examPlan: item.tree.examPlan,
          nodeLevels: item.tree.nodeLevels,
          relationTypes: item.tree.relationTypes,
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
        throw Error(
          isMetaTree(fresh)
            ? messages.theLibraryChangedInAnotherWindowReopen
            : messages.theOriginalTreeHasChangedRestoreThe,
        );
      setTree({
        ...fresh,
        nodes: item.tree.nodes,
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

  async function persistSnapshot(owner: string, snapshot: Tree) {
    await draftQueue.current;
    await saveDraft(owner, snapshot);
  }

  async function discardSnapshot(owner: string, treeId: string) {
    await draftQueue.current;
    await removeDraft(owner, treeId);
    await refreshDrafts();
  }

  async function clearAfterSave(treeId: string) {
    if (!user) return;
    try {
      await discardSnapshot(user.id, treeId);
    } catch {
      setDraftError(messages.unableToSaveTheDraftOnThis);
    }
  }

  return {
    draftTreeId,
    setDraftTreeId,
    draftItems,
    draftError,
    deleteSavedDraft,
    restoreDraft,
    promptForDraft,
    persistSnapshot,
    discardSnapshot,
    clearAfterSave,
  };
}
