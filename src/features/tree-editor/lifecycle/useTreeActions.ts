"use client";
import { useState } from "react";
import type { NameVariants } from "../../../domain/library/localized-library-name";
import { api } from "../../../infrastructure/browser/workspace-api";
import { messages } from "../../../shared/i18n/translations";
import type { User } from "../../../infrastructure/cloudflare/server";
import type { Node } from "../../../domain/trees/model";
import type { Run, Setter, Refresh, Translate } from "../../../workspace/contracts";

import type { RequestLeave, OpenTree } from "../../../workspace/contracts";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { initialTreeExample } from "../../../domain/trees/tree-example";
import { dataColors } from "../../../shared/theme/colors";
import type { useDialogNavigation } from "../../../workspace/hooks/useDialogNavigation";
import type { useTreeEditor } from "../hooks/useTreeEditor";
import type { useTreePresentation } from "../hooks/useTreePresentation";

type Dialogs = ReturnType<typeof useDialogNavigation>;
type Editor = ReturnType<typeof useTreeEditor>;
type Presentation = ReturnType<typeof useTreePresentation>;

export function useTreeActions({
  tree,
  owned,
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
  clearClipboard,
  setFilters,
  setSort,
  setSearchOptions,
  filteredTreeNodes,
  clearSavedDraft,
  setModal,
  setOps,
  setError,
  setNotice,
  $tr,
}: Pick<Editor, "tree" | "owned" | "dirty" | "setTree" | "setDirty" | "setPast" | "setFuture"> &
  Pick<Dialogs, "setModal" | "setOps"> &
  Pick<Presentation, "setFilters" | "setSort" | "setSearchOptions" | "filteredTreeNodes"> & {
    user: User | null;
    types: Parameters<typeof initialTreeExample>[2];
    run: Run;
    protect: () => boolean;
    requestLeave: RequestLeave;
    workspace: Refresh;
    openTree: OpenTree;
    clearSavedDraft: (id: string) => Promise<void>;
    setMultiIds: Setter<Set<string>>;
    clearClipboard: () => void;
    setError: (message: string) => void;
    setNotice: (message: string) => void;
    $tr: Translate;
  }) {
  const [typeForm, setTypeForm] = useState({
      name: "",
      icon: "◇",
      color: dataColors.node,
      semantics: "content",
    }),
    [newTree, setNewTree] = useState({ name: "", type: "content", folder: "" });
  async function save() {
    if (!tree || !owned) return false;
    return await run(async () => {
      const result = await api(
        isMetaTree(tree) ? "/api/meta" : "/api/trees",
        {
          id: tree.id,
          metaSnapshot: tree.metaSnapshot,
          name: tree.name,
          nameVariants: tree.localizedName?.source === tree.name ? tree.localizedName.variants : undefined,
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
        clearClipboard();
      } else if (result.typeChanged) {
        // Keep ordinary filters, but retire rules specific to the old type.
        setFilters(({ status: _status, ...remaining }) => remaining);
        setSort((previous) => (previous?.key === "status" ? null : previous));
        setSearchOptions((previous) =>
          previous.field === "status" ? { ...previous, field: "all" } : previous,
        );
      }
      setDirty(false);
      await clearSavedDraft(tree.id);
      setNotice(messages.treeSaved);
      await workspace();
    });
  }
  async function createTree(e: React.FormEvent, includeExample = false, nameVariants?: NameVariants) {
    e.preventDefault();
    if (!protect()) return;
    requestLeave(() => performCreateTree(includeExample, nameVariants));
  }
  async function performCreateTree(includeExample: boolean, nameVariants?: NameVariants) {
    await run(async () => {
      const t = await api("/api/trees", {
        ...newTree,
        nameVariants,
        folder: newTree.folder || null,
        ...initialTreeExample(includeExample, newTree.type, types, $tr),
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
    if (!confirm($tr(messages.turn0AndItsDescendantsIntoA, n.name))) return;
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

  return {
    typeForm,
    setTypeForm,
    newTree,
    setNewTree,
    save,
    createTree,
    saveAs,
    detach,
    visibility,
  };
}
