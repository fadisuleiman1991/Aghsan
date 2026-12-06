"use client";
import { useState } from "react";
import { messages } from "../../../shared/i18n/translations";
import type { Node, Tree } from "../../../domain/trees/model";
import type { Run, Translate } from "../../../workspace/contracts";

import { isMetaTree } from "../../../domain/meta/meta-tree";
import { children, descendants, validateNodes } from "../../../domain/trees/model";
import { translateTreeData } from "../translate-tree-data";
import type { useDialogNavigation } from "../../../workspace/hooks/useDialogNavigation";
import type { useTreeEditor } from "../hooks/useTreeEditor";
import type { useTreePresentation } from "../hooks/useTreePresentation";

type Dialogs = ReturnType<typeof useDialogNavigation>;
type Editor = ReturnType<typeof useTreeEditor>;
type Presentation = ReturnType<typeof useTreePresentation>;

export function useNodeForm({
  tree,
  owned,
  commit,
  busy,
  activeColor,
  latestTree,
  run,
  definitions,
  selected,
  scope,
  setSelected,
  setScope,
  setExpanded,
  ops,
  setOps,
  setModal,
  openChildModal,
  setError,
  $tr,
}: Pick<Editor, "tree" | "owned" | "commit"> &
  Pick<Dialogs, "ops" | "setOps" | "setModal" | "openChildModal"> &
  Pick<Presentation, "definitions" | "selected" | "scope" | "setSelected" | "setScope" | "setExpanded"> & {
    busy: boolean;
    activeColor: string;
    latestTree: { current: Tree | null };
    run: Run;
    setError: (message: string) => void;
    $tr: Translate;
  }) {
  const [draft, setDraft] = useState<Node | null>(null),
    [editId, setEditId] = useState<string | null>(null);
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
      id: crypto.randomUUID(),
      parentId: parent,
      kind,
      name: "",
      color: activeColor,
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
    setDraft(structuredClone(n));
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
        editId ? tree.nodes.map((n) => (n.id === editId ? draft : n)) : [...tree.nodes, draft],
      );
      if (!autoTranslate || isMetaTree(tree)) {
        apply(next);
        return;
      }
      void run(async () => {
        const candidate = next.find((node) => node.id === draft.id);
        if (!candidate) throw Error(messages.nodeNotFound);
        const [translated] = await translateTreeData([candidate], definitions, tree.id);
        if (latestTree.current !== tree) throw Error(messages.theTreeChangedWhilePreparingTheRequest);
        apply(next.map((node) => (node.id === draft.id ? translated : node)));
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.anErrorOccurred);
    }
  }
  function deleteNode(n: Node) {
    if (
      !tree ||
      !confirm(
        $tr(
          isMetaTree(tree)
            ? messages.deleting0WillDeleteItsRepresentedFolders
            : messages.delete0AndAllDescendantsYouCan,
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

  return {
    draft,
    setDraft,
    editId,
    setEditId,
    addNode,
    editNode,
    submitNode,
    deleteNode,
    uploadImage,
  };
}
