"use client";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import { useState } from "react";
import { uploadNodeAttachment } from "./upload-node-attachment";
import {validateSiblingNames} from "../../../domain/trees/unique-node-path";
import { validateNodeRelations } from "../../../domain/trees/node-relations";
import { defaultNodeLevels, levelIdFor, nodeLevelRules } from "../../../domain/trees/node-levels";
import { messages } from "../../../shared/i18n/translations";
import { inferDefinitions, normalizeProperties } from "../../../domain/properties/tree-properties";
import { missingRequiredProperties } from "../../../domain/properties/property-applicability";
import type { Node } from "../../../domain/trees/model";
import type { Run, Translate } from "../../../workspace/contracts";

import { isMetaTree } from "../../../domain/meta/meta-tree";
import { children, descendants, validateNodes } from "../../../domain/trees/model";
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
  run,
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
  Pick<Presentation, "selected" | "scope" | "setSelected" | "setScope" | "setExpanded"> & {
    busy: boolean;
    activeColor: string;
    run: Run;
    setError: (message: string) => void;
    $tr: Translate;
  }) {
  const { confirmAction } = useAppPrompts();
  const [draft, setDraft] = useState<Node | null>(null),
    [nodeFormError, setNodeFormError] = useState(""),
    [attachmentProblem, setAttachmentProblem] = useState<{ target: string; message: string }>(),
    [editId, setEditId] = useState<string | null>(null);
  function addNode(parent: string | null, kind: "category" | "item" = "item") {
    if (!owned) return;
    const p = tree?.nodes.find((n) => n.id === parent);
    if (p?.shortcutTo) {
      setError(messages.nodeShortcutNoChildren);
      return;
    }
    if (isMetaTree(tree) && p?.kind === "item") {
      setError(messages.foldersAndTreesCanOnlyBePlaced);
      return;
    }
    if (p?.kind === "item") kind = "item";
    const levels = tree?.nodeLevels ?? defaultNodeLevels;
    const rules = nodeLevelRules(levels);
    const parentLevel = p ? levelIdFor(p) : null;
    const levelId = rules.permits(parentLevel, kind)
      ? kind
      : (levels.find(({ id }) => rules.permits(parentLevel, id) && rules.role(id) === kind)?.id ??
        parentLevel ??
        kind);
    setNodeFormError("");
    setAttachmentProblem(undefined);
    setEditId(null);
    setDraft({
      id: crypto.randomUUID(),
      parentId: parent,
      kind,
      ...(levelId !== kind ? { levelId } : {}),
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
    if (tree?.id.startsWith("meta_") && n.id.startsWith("shared:")) return;
    if (!owned) return;
    setNodeFormError("");
    setAttachmentProblem(undefined);
    setEditId(n.id);
    setDraft(structuredClone(n));
    if (ops) openChildModal("node");
    else setModal("node");
  }
  function submitNode(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !tree || !owned || busy) return;
    setNodeFormError("");
    if (draft.shortcutTo !== undefined) {
      const target = tree.nodes.find((node) => node.id === draft.shortcutTo);
      const old = editId ? tree.nodes.find((node) => node.id === editId) : undefined;
      if (
        (!target || target.shortcutTo) &&
        !(old?.shortcutTo && old.shortcutTo === draft.shortcutTo)
      ) {
        setNodeFormError($tr(messages.invalidNodeShortcut));
        return;
      }
    }
    const apply = (next: Node[]) => {
      if (!commit(next)) return;
      setSelected(draft.id);
      if (draft.parentId) setExpanded((x) => new Set([...x, draft.parentId!]));
      setModal(null);
    };
    try {
      const next = validateNodes(
        editId ? tree.nodes.map((n) => {
          if (n.id !== editId) return n;
          return n.name !== draft.name.trim() ? { ...draft, temporaryLevel: undefined } : draft;
        }) : [...tree.nodes, draft],
      );
      if (!isMetaTree(tree)) {
        try {
          validateSiblingNames(next,tree.nodes);
          validateNodeRelations(next, tree.relationTypes);
        } catch (error) {
          setNodeFormError($tr((error as Error).message));
          return;
        }
      }
      {
        const defs = tree.propertyDefinitions ?? inferDefinitions(tree.nodes);
        const [normalized] = normalizeProperties([draft], defs, children(tree.nodes, draft.id));
        const missing = missingRequiredProperties(normalized, defs);
        if (missing.length) {
          setNodeFormError(
            $tr(messages.requiredPropertiesNamed, missing.map(({ label }) => label).join("، ")),
          );
          return;
        }
      }
      apply(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.anErrorOccurred);
    }
  }
  async function deleteNode(n: Node) {
    if (
      !tree ||
      !(await confirmAction(
        $tr(
          isMetaTree(tree)
            ? messages.deleting0WillDeleteItsRepresentedFolders
            : messages.delete0AndAllDescendantsYouCan,
          n.name,
        ),
        true,
      ))
    )
      return;
    const ids = descendants(tree.nodes, n.id);
    commit(tree.nodes.filter((x) => !ids.has(x.id)));
    if (ids.has(selected || "")) setSelected(null);
    if (ids.has(scope || "")) setScope(null);
    setOps(null);
  }
  async function uploadImage(file: File) {
    const target = draft?.id;
    if (!target || busy) return;
    let url: string | undefined;
    setAttachmentProblem(undefined);
    await run(async () => {
      try {
        const uploaded = await uploadNodeAttachment(file);
        url = uploaded;
        setDraft((d) => (d?.id === target ? { ...d, image: uploaded } : d));
      } catch (error) {
        setAttachmentProblem({
          target,
          message: error instanceof Error ? error.message : messages.nodeAttachmentUploadFailed,
        });
      }
    });
    return url;
  }

  return {
    draft,
    setDraft,
    editId,
    setEditId,
    addNode,
    editNode,
    submitNode,
    nodeFormError,
    attachmentError:
      attachmentProblem?.target === draft?.id ? attachmentProblem?.message : undefined,
    clearAttachmentError: () => setAttachmentProblem(undefined),
    deleteNode,
    uploadImage,
  };
}
