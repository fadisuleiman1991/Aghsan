"use client";
import { defaultNodeLevels, levelIdFor, nodeLevelRules } from "../../../../domain/trees/node-levels";
import { nodeLevelLabel } from "../../../../domain/trees/node-levels";
import { useState, type FormEvent } from "react";
import { isMetaTree, validateMetaProperties } from "../../../../domain/meta/meta-tree";
import {
  applicableDefinitions,
  validateRequiredPropertyChanges,
  missingRequiredProperties,
} from "../../../../domain/properties/property-applicability";
import { normalizeProperties } from "../../../../domain/properties/tree-properties";
import { applyBulkEdits } from "../../../../domain/trees/bulk-edits";
import { detachedShortcutBoundary } from "../../../../domain/trees/branch-detach";
import { planSelectedDeletion } from "../../../../domain/trees/delete-selection";
import { normalizeRichText, type RichText } from "../../../../domain/trees/rich-text";
import { nodeIndex, nodePath, type Node } from "../../../../domain/trees/model";
import {
  addToSelectedNodes,
  cloneSelectedBranches,
  selectedBranchRoots,
  nodeActionTargets,
  selectedTargets,
} from "../../../../domain/trees/bulk-branches";
import { messages } from "../../../../shared/i18n/translations";
import { usePreferences } from "../../../preferences/preferences";
import type { NodeOperationEntry } from "../../../../workspace/hooks/useDialogNavigation";
import { useWorkspace } from "../../../../workspace/context";
import type { BulkAction } from "./BulkActionMenu";
import { buildBulkEditPatch, type BulkEditValues } from "../../node-form/bulk-edit-patch";

type Deletion = ReturnType<typeof planSelectedDeletion>;
type Screen = "menu" | "detach" | "edit" | "delete" | "child" | "sibling" | "details";
const newDraft = {
  name: "",
  description: "",
  kind: "item" as Node["kind"],
  levelId: undefined as string | undefined,
};

/** Owns the dialog session, checks and writes. The panels only render this model. */
export function useBulkOperations({
  anchorId,
  initialAction,
}: {
  anchorId: string;
  initialAction?: NodeOperationEntry;
}) {
  const {
    multiIds,
    setMultiIds,
    selected,
    scope,
    setSelected,
    setScope,
    tree,
    commit,
    $tr,
    activeType,
    user,
    types,
    owned,
    canEdit,
    busy,
    dirty,
    run,
    definitions = [],
    view,
    setOps,
    expanded,
    setExpanded,
    copyBranches,
    pasteBranches,
    clipboard,
    openNodeOperation,
    recordViewChange,
    revealBranchMove,
    editNode,
    addNode,
    depth,
    detach,
    openTree,
    copyNode,
    shortcutTarget,
  } = useWorkspace();
  const { activeLanguage, dataDictionary } = usePreferences();
  const [session] = useState(() => ({
    tree,
    grouped: multiIds.has(anchorId),
    ids: nodeActionTargets(tree?.nodes ?? [], multiIds, anchorId),
  }));
  const [deletion, setDeletion] = useState<Deletion | null>(() =>
    initialAction === "delete" ? planSelectedDeletion(tree?.nodes ?? [], session.ids) : null,
  );
  const [screen, setScreen] = useState<Screen>(initialAction ?? "menu");
  const [draft, setDraft] = useState(newDraft);
  const [newProperties, setNewProperties] = useState<Node["props"]>([]);
  const [renamePattern, setRenamePattern] = useState(false);
  const [values, setValues] = useState<BulkEditValues>({});
  const [descriptionRichText, setDescriptionRichText] = useState<RichText>();
  const [properties, setProperties] = useState<ReadonlyMap<string, string|string[]>>(new Map());
  const [attachment, setAttachment] = useState<File | null>(null);
  const [error, setError] = useState("");
  const meta = isMetaTree(tree);
  const levels = meta ? defaultNodeLevels : (tree?.nodeLevels ?? defaultNodeLevels);
  const levelRules = nodeLevelRules(levels);
  const labelForLevel = (level: (typeof levels)[number]) =>
    nodeLevelLabel(level, activeLanguage) ||
    $tr(
      level.id === "category"
        ? meta
          ? messages.folder
          : messages.category
        : meta
          ? messages.tree2
          : messages.item,
    );
  const valid =
    session.tree === tree ||
    (screen === "detach" && session.tree?.id === tree?.id && session.tree?.nodes === tree?.nodes);
  const rows = tree?.nodes ?? [];
  const { byId: ids, byParent } = nodeIndex(rows);
  const actionIds = selectedTargets(rows, session.ids, session.ids).all;
  const anchor = ids.get(anchorId);
  const selection = [...actionIds].map((id) => ids.get(id)).filter((node) => !!node);
  const roots = selectedBranchRoots(rows, actionIds);
  const descriptionText = selection[0]?.description ?? "";
  const descriptionDoc = normalizeRichText(selection[0]?.descriptionRichText, descriptionText);
  const mixedDescription = selection.some(node => node.description !== descriptionText ||
    JSON.stringify(normalizeRichText(node.descriptionRichText,node.description)) !== JSON.stringify(descriptionDoc));
  const selectedItems =
    values.kind !== undefined
      ? values.kind === "item"
      : selection.some((node) => node.kind === "item");
  const selectedCategories =
    values.kind !== undefined
      ? values.kind === "category"
      : selection.some((node) => node.kind === "category");
  const fieldsetDisabled = !valid || busy || !actionIds.size || !canEdit || (meta && selection.some(node=>node.id.startsWith("shared:")));

  const canAddChild =
    !!selection.length &&
    selection.every((node) => !node.shortcutTo && (!meta || node.kind === "category"));

  function acceptsStructureLevel(id: string, operation: "child" | "sibling") {
    return selection.every((node) => {
      const parent =
        operation === "child" ? node : node.parentId ? ids.get(node.parentId) : undefined;
      return (
        !parent?.shortcutTo &&
        (!meta || parent?.kind !== "item") &&
        levelRules.permits(parent ? levelIdFor(parent) : null, id)
      );
    });
  }
  function finish() {
    setError("");
    setOps(null);
  }
  const hasOperationsParent = !initialAction && screen !== "menu";
  function back() {
    if (busy) return;
    if (!hasOperationsParent) {
      finish();
      return;
    }
    setScreen("menu");
    setDeletion(null);
    setError("");
  }
  function revealNodeInView(node: Node, next: Node[]) {
    const ancestors = nodePath(next, node.parentId).map((parent) => parent.id);
    setExpanded((prior) => new Set([...prior, ...ancestors]));
    if (view === "grid" || view === "slides") setScope(node.parentId);
    setSelected(node.id, false);
  }
  function change(action: BulkAction) {
    if (fieldsetDisabled || !tree) return;
    setError("");
    try {
      if (action === "edit" && selection.length === 1 && selection[0].shortcutTo) {
        editNode(selection[0]);
        return;
      }
      if (!session.grouped && anchor) {
        if (action === "edit") {
          editNode(anchor);
          return;
        }
        if (action === "child") {
          addNode(anchor.id);
          return;
        }
        if (action === "copy" || action === "cut") {
          copyNode(anchor, action === "cut");
          return;
        }
      }
      if (action === "delete") {
        setDeletion(planSelectedDeletion(tree.nodes, actionIds));
        setScreen("delete");
        return;
      }
      if (action === "edit" || action === "child" || action === "sibling") {
        if (action !== "edit") {
          setNewProperties([]);
          const id = ["item", ...levels.map((level) => level.id)].find((id) =>
            acceptsStructureLevel(id, action),
          );
          const kind = id && levelRules.role(id);
          if (kind) setDraft({ ...newDraft, kind, levelId: id === kind ? undefined : id });
        }
        setScreen(action);
        return;
      }
      if (action === "details") {
        if (selection.length === 1) {
          showNodeDetails(selection[0]);
        } else setScreen("details");
        return;
      }
      if (action === "copy" || action === "cut") {
        if (copyBranches(actionIds, action === "cut")) finish();
        return;
      }
      if (action === "paste") {
        if (
          pasteBranches(
            [...actionIds],
            (message, value) => setError(value === undefined ? $tr(message) : $tr(message, value)),
            revealBranchMove,
          )
        )
          finish();
        return;
      }
      if (action === "duplicate") {
        const result = cloneSelectedBranches(
          tree.nodes,
          roots,
          tree.nodes,
          (root) => root.parentId,
          meta,
          true,
        );
        if (commit(result.nodes)) {
          if (session.grouped) setMultiIds(new Set(result.ids));
          const first = result.nodes.find((node) => node.id === result.ids[0]);
          if (first) revealNodeInView(first, result.nodes);
          finish();
        }
        return;
      }
      if (action === "expand" || action === "collapse") {
        const expand = action === "expand";
        const changed = selection.filter(
          (node) => byParent.has(node.id) && expanded.has(node.id) !== expand,
        );
        const changeExpanded = (open: boolean) =>
          setExpanded((prior) => {
            const next = new Set(prior);
            for (const { id } of changed) {
              if (open) next.add(id);
              else next.delete(id);
            }
            return next;
          });
        if (changed.length)
          recordViewChange(
            () => changeExpanded(!expand),
            () => changeExpanded(expand),
          );
        finish();
        return;
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : messages.anErrorOccurred);
    }
  }
  function applyStructure(event: FormEvent) {
    event.preventDefault();
    if (fieldsetDisabled || !tree) return;
    setError("");
    try {
      if (screen !== "child" && screen !== "sibling") return;
      const blocked = selection.filter((node) => {
        const parent =
          screen === "child" ? node : node.parentId ? ids.get(node.parentId) : undefined;
        return (
          !!parent?.shortcutTo ||
          (parent?.kind === "item" && meta) ||
          !levelRules.permits(parent ? levelIdFor(parent) : null, levelIdFor(draft))
        );
      });
      if (blocked.length) {
        setError($tr(messages.bulkNoAllowedParents, blocked.map((node) => node.name).join(", ")));
        return;
      }
      const result = addToSelectedNodes(
        tree.nodes,
        actionIds,
        { ...draft, color: activeType.color, props: newProperties },
        screen,
      );
      {
        const [normalized] = normalizeProperties([result.added[0]], definitions, []);
        const missing = missingRequiredProperties(normalized, definitions);
        if (missing.length) {
          setError(
            $tr(messages.requiredPropertiesNamed, missing.map(({ label }) => label).join("، ")),
          );
          return;
        }
      }
      if (commit(result.nodes)) {
        setExpanded(
          (prior) =>
            new Set([
              ...prior,
              ...result.added.flatMap((node) => (node.parentId ? [node.parentId] : [])),
            ]),
        );
        if (session.grouped) setMultiIds(new Set(result.added.map((node) => node.id)));
        if (result.added[0]) revealNodeInView(result.added[0], result.nodes);
        finish();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : messages.anErrorOccurred);
    }
  }
  function set(key: string, value: string) {
    setValues((prior) => ({
      ...prior,
      [key]: value,
      ...(key === "kind" ? { levelId: undefined } : {}),
    }));
  }
  function setDescription(text: string, doc?: RichText) {
    setValues(prior => ({...prior,description:text}));
    setDescriptionRichText(normalizeRichText(doc,text));
  }
  function toggle(key: string, initial = "") {
    if (key === "description") {
      const enable = values.description === undefined;
      // Do not seed an arbitrary selected row's formatting when values differ.
      setDescriptionRichText(enable && !mixedDescription ? descriptionDoc : undefined);
      setValues(prior => {
        const next={...prior};
        if(enable) next.description = mixedDescription ? "" : descriptionText;
        else delete next.description;
        return next;
      });
      return;
    }
    setValues((prior) => {
      if (prior[key] === undefined) return { ...prior, [key]: initial };
      const next = { ...prior };
      delete next[key];
      if (key === "kind") delete next.levelId;
      return next;
    });
  }
  function setEditLevel(id: string) {
    const kind = levelRules.role(id);
    if (kind) setValues((prior) => ({ ...prior, kind, levelId: id }));
  }

  function setPropertyValue(id: string, value: string | string[] | undefined) {
    setProperties((previous) => {
      const next = new Map(previous);
      if (value === undefined) next.delete(id);
      else next.set(id, value);
      return next;
    });
  }

  async function apply(event: FormEvent) {
    event.preventDefault();
    if (!tree || fieldsetDisabled) return;
    setError("");
    try {
      const edits = buildBulkEditPatch({
        values,
        descriptionRichText,
        renamePattern,
        properties,
        isQuiz: activeType?.semantics === "quiz",
        meta,
        selectedItems,
        selectedCategories,
      });
      if (!meta && values.kind !== undefined) edits.levelId = values.levelId ?? values.kind;
      const next = applyBulkEdits(tree, actionIds, edits, definitions, user?.role === "admin");
      // Validate before uploading a shared replacement file.
      if (meta) validateMetaProperties(next,definitions,tree.nodes,tree.propertyDefinitions);
      else validateRequiredPropertyChanges(
          normalizeProperties(next, definitions),
          tree.nodes,
          definitions,
        );
      if (values.image === "replace") {
        if (!attachment) throw Error(messages.chooseAttachment);
        await run(async () => {
          try {
            const body = new FormData();
            body.append("file", attachment);
            const response = await fetch("/api/media", { method: "POST", body });
            const info = (await response.json()) as { url?: string; error?: string };
            if (!response.ok || !info.url) throw Error(info.error || messages.anErrorOccurred);
            if (
              commit(
                next.map((node) => (actionIds.has(node.id) ? { ...node, image: info.url! } : node)),
              )
            )
              finish();
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : messages.anErrorOccurred);
          }
        });
      } else {
        const removeAttachment = values.image === "remove";
        if (
          commit(
            removeAttachment
              ? next.map((node) => (actionIds.has(node.id) ? { ...node, image: "" } : node))
              : next,
          )
        )
          finish();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : messages.anErrorOccurred);
    }
  }
  function remove() {
    if (!tree || !deletion || !valid || !canEdit || busy) return;
    if (!commit(tree.nodes.filter((node) => !deletion.removed.has(node.id)))) return;
    if (selected && deletion.removed.has(selected)) setSelected(null, false);
    if (scope && deletion.removed.has(scope)) setScope(deletion.survivingScope(scope));
    setMultiIds(
      (prior) => new Set([...prior].filter((id) => ids.has(id) && !deletion.removed.has(id))),
    );
    finish();
  }

  const folders =
    meta && deletion
      ? [...deletion.removed].filter((id) => ids.get(id)?.kind === "category").length
      : 0;
  const shortcutOnly = selection.length === 1 && !!selection[0].shortcutTo;
  const labelByScreen = {
    menu: messages.bulkOperations,
    detach: messages.detachAsASeparateTree,
    edit: messages.editSelected,
    delete: shortcutOnly ? messages.shortcutRemove : messages.deleteSelected,
    child: session.grouped ? messages.bulkAddChildren : messages.addBranch,
    sibling: session.grouped ? messages.bulkAddSiblings : messages.addSibling,
    details: messages.fullDetails,
  };
  const editLabel = $tr(labelByScreen[screen]) + " (" + actionIds.size + ")";
  const onlyNewMetaNodes =
    meta && selection.every((node) => !/^(?:tree|folder):/.test(node.id) && !node.metaSource);
  const editDefinitions = applicableDefinitions(
    definitions,
    values.kind ? [{ kind: values.kind as Node["kind"], levelId: values.levelId }] : selection,
  );
  const addDefinitions = applicableDefinitions(definitions, [draft]);
  const singleNode = selection.length === 1 ? selection[0] : undefined;
  const originalNode = anchor?.shortcutTo ? shortcutTarget(anchor) : undefined;
  const detachRoot =
    owned && !meta && singleNode && !singleNode.shortcutTo ? singleNode : undefined;
  const affectedShortcuts =
    screen === "detach" && detachRoot ? detachedShortcutBoundary(rows, detachRoot.id) : 0;
  function openDetach() {
    setError("");
    setScreen("detach");
  }

  async function confirmDetach() {
    if (!detachRoot || fieldsetDisabled) return;
    setError("");
    const failure = await detach(detachRoot, dirty);
    if (failure) setError(failure);
  }

  function showNodeDetails(node: Node) {
    // Route to the actual information dialog, independent of the inspector's
    // visibility (including fullscreen). Keep selection and view scope intact.
    openNodeOperation(node.id, "details");
  }

  return {
    $tr,
    tree,
    busy,
    dirty,
    valid,
    meta,
    activeType,
    activeLanguage,
    dataDictionary,
    user,
    types,
    definitions,
    rows,
    byParent,
    actionIds,
    selection,
    anchor,
    shortcutOnly,
    originalNode,
    detachRoot,
    affectedShortcuts,
    deletion,
    folders,
    clipboard,
    screen,
    openDetach,
    grouped: session.grouped,
    error,
    canAddChild,
    fieldsetDisabled,
    editLabel,
    hasOperationsParent,
    back,
    finish,
    change,
    openTree,
    depth,
    showNodeDetails,
    applyStructure,
    confirmDetach,
    remove,
    draft,
    setDraft,
    newProperties,
    setNewProperties,
    levels,
    levelRules,
    labelForLevel,
    acceptsStructureLevel,
    addDefinitions,
    apply,
    set,
    setDescription,
    descriptionRichText,
    mixedDescription,
    toggle,
    renamePattern,
    setRenamePattern,
    values,
    setEditLevel,
    properties,
    setPropertyValue,
    attachment,
    setAttachment,
    selectedItems,
    selectedCategories,
    onlyNewMetaNodes,
    editDefinitions,
    singleNode,
  };
}

export type BulkOperationModel = ReturnType<typeof useBulkOperations>;
