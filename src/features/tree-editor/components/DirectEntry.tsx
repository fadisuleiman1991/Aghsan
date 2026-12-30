"use client";
import { propertyTypeGroupLabels } from "../../../domain/properties/property-types";
import MultiplePropertyPopover from "./fields/MultiplePropertyPopover";
import DatePropertyInput from "../../../shared/ui/DatePropertyInput";
import {LinkPropertyPopover} from "./fields/LinkPropertyInput";
import {propertyLinkDisplay} from "../../../domain/properties/link-property-value";
import FilePropertyInput from "./fields/FilePropertyInput";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ClipboardEvent,
  type ReactNode,
} from "react";
import ChoiceTextInput from "../../../shared/ui/ChoiceTextInput";
import { ChevronLeft, PencilLine, X } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import { useInterfaceProfile } from "../../preferences/hooks/useInterfaceProfile";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { isPropertyTree, propertyMeta, propertyRowDuplicateAllowedValue } from "../../../domain/properties/property-tree";
import Dialog from "../../../shared/ui/Dialog";
import ConfirmationContent from "../../../shared/ui/ConfirmationContent";
import { representationChangeQuestion } from "../movement/describe-branch-move";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import { levelIdFor } from "../../../domain/trees/node-levels";
import { validateSiblingNames } from "../../../domain/trees/unique-node-path";
import { nodePath, type Node } from "../../../domain/trees/model";
import { formatOrdinal } from "../../../shared/i18n/locales";
import { messages } from "../../../shared/i18n/translations";
import { collapseBlankEntryRows, entryGapNumbers, nameEntryGaps, planEntryRemoval, unnamedDraftWithContent } from "../direct-entry-cleanup";
import { canMoveTextCaret } from "../vertical-text-caret";
import {
  appendEntryDraft,
  blankEntry,
  insertEntry,
  draftNode,
  followingEntry,
  namePartsAtCaret,
  precedingEntry,
  foldBlankEntryLevels,
  hasEntryContent,
  indentEntry,
  indentTemporaryEntry,
  isEntryGap,
  entryField,
  materializeEntry,
  missingDraftName,
  outdentEntry,
  outdentTemporaryEntry,
  previewEntryRows,
  moveNamedEntry,
  replaceOwnedEntryGap,
  startsNameForLevelMove,
  rebaseEntryDraft,
  retainsEntryOrder,
  updateDraftNode,
  type EntryDraft,
  type EntryRow,
} from "../direct-entry";

type GapChoice = "keep" | "unchanged" | "drop";

type EntryControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
type Cell = { id: string; key: string; value: string; values?:string[]; caret?: "start" | "end" };
const DirectEntryContext = createContext<ReturnType<typeof useDirectEntryController> | null>(null);
export const useDirectEntry = () => useContext(DirectEntryContext);

function useDirectEntryController() {
  const {
    tree,
    canEdit,
    busy,
    commit,
    definitions,
    view,
    outlineRows,
    visibleRows,
    displayLimit,
    favoritesOnly,
    flatShortcutView,
    searchActive,
    sortActive,
    filterContextIds,
    selected,
    setSelected,
    scope,
    displayScope,
    setScope,
    expanded,
    setExpanded,
    canvasRef,
    setDisplayLimit,
    $tr,
    language,
    activeType,
    setError,
    directEntryLeaveGuard,
    discardRevision,
  } = useWorkspace();
  const { confirmAction, chooseConfirmation } = useAppPrompts();
  const [enabled, setEnabled] = useState(false);
  const [decidingGaps, setDecidingGaps] = useState(false);
  const [pending, setPending] = useState<EntryDraft | null>(null);
  const [closedDrafts, setClosedDrafts] = useState<Set<string>>(new Set());
  const [foldedBlanks, setFoldedBlanks] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Cell | null>(null);
  const current = useRef<Cell | null>(null);
  const queuedTyped = useRef<{treeId:string; cell:Cell}|null>(null);
  const showingStructuralPrompt = useRef(false);
  const latestTree = useRef(tree);
  latestTree.current = tree;
  const available = !!tree && canEdit && !isMetaTree(tree) && (view === "table" || view === "tree");
  const active = available && enabled;
  const canInsert = active && !favoritesOnly && !flatShortcutView && !searchActive && !sortActive;
  const sourceRows: readonly EntryRow[] = view === "table" ? visibleRows : outlineRows;
  const draftRow = active && (canInsert || pending?.gaps?.length) ? pending : null;
  const projectedNodes = useMemo(
    () => tree && draftRow ? materializeEntry(tree.nodes, draftRow) : null,
    [tree?.nodes, draftRow],
  );
  // The card drill-down can stay saved while tree/table show the whole outline.
  const projectedRows = tree && draftRow && projectedNodes
    ? previewEntryRows(sourceRows, tree.nodes, expanded, draftRow, displayScope, closedDrafts, projectedNodes)
    : sourceRows;
  const draftParents = useMemo(() => {
    const parents = new Set<string>();
    for (const node of projectedNodes ?? []) {
      if (node.parentId) parents.add(node.parentId);
    }
    return parents;
  }, [projectedNodes]);
  const rows = foldBlankEntryLevels(projectedRows, foldedBlanks);
  const blankBranches = new Set<string>();
  if (draftRow) {
    for (const row of projectedRows) {
      const parentId = row.node.parentId;
      const parent = parentId ? draftNode(draftRow, parentId) : undefined;
      if (row.draft && !hasEntryContent(row.node) && parent && !hasEntryContent(parent))
        blankBranches.add(parent.id);
    }
  }
  function toggleBlankBranch(id: string) {
    setFoldedBlanks((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleDraftBranch(id: string) {
    setClosedDrafts((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function edit(cell: Cell | null) {
    current.current = cell;
    setEditing(cell);
  }
  useLayoutEffect(() => {
    current.current = null;
    queuedTyped.current = null;
    setEditing(null);
    setPending(null);
    setFoldedBlanks(new Set());
    setClosedDrafts(new Set());
  }, [discardRevision]);
  useLayoutEffect(() => {
    const next=queuedTyped.current;
    if(!next)return;
    if(!active||!tree||tree.id!==next.treeId){queuedTyped.current=null;return;}
    if(busy||current.current)return;
    queuedTyped.current=null;
    commitValue(next.cell);
  },[tree,active,busy,editing,pending]);
  function focusTrigger(id: string, key: string) {
    const target = Array.from(
      canvasRef.current?.querySelectorAll<HTMLButtonElement>("[data-entry-node]") ?? [],
    ).find((button) => button.dataset.entryNode === id && button.dataset.entryColumn === key);
    (target ?? canvasRef.current)?.focus({ preventScroll: true });
  }
  function focus(node: Node, key: string, caret: "start" | "end" = "end") {
    if(filterContextIds?.has(node.id))return false;
    const field = entryField(node, key, definitions);
    if (!field) return false;
    edit({ id: node.id, key, value: field.value, caret });
    if (!draftNode(pending, node.id)) setSelected(node.id, false);
    return true;
  }
  function openFollowingDraft(anchor: Node, nodes = tree?.nodes, existing?: EntryDraft) {
    if (!tree || !nodes || busy || !canInsert) return;
    const projected = existing ? materializeEntry(nodes, existing) : nodes;
    const currentAnchor = projected.find(({ id }) => id === anchor.id) ?? anchor;
    const next = followingEntry({ ...tree, nodes: projected }, currentAnchor, crypto.randomUUID(), activeType.color);
    if (!next) {
      setError(messages.directEntryCannotAdd);
      return;
    }
    const combined = existing ? appendEntryDraft({ ...tree, nodes }, existing, next) : next;
    showDraft(combined, nodes, next.node.id);
  }
  function splitName(node: Node, parts: { before: string; after: string }) {
    if (!tree) return;
    const temporary = draftNode(pending, node.id);
    const original = temporary ?? tree.nodes.find(({ id }) => id === node.id);
    if (!original) return;
    const renamed = entryField(original, "name", definitions)!.write(parts.before || parts.after);
    const id = crypto.randomUUID();
    let nodes = temporary ? tree.nodes : tree.nodes.map((item) => item.id === node.id ? renamed : item);
    const updated = pending && temporary ? updateDraftNode(pending, renamed) : pending;
    const context = { ...tree, nodes: updated ? materializeEntry(nodes, updated) : nodes };
    const anchor = context.nodes.find((item) => item.id === node.id) ?? renamed;
    const row = (parts.before ? followingEntry : precedingEntry)(context, anchor, id, activeType.color);
    if (!row) {
      setError(messages.directEntryCannotAdd);
      return;
    }
    const add = (base: Node[], existing: EntryDraft | null, entry: EntryDraft) =>
      existing ? appendEntryDraft({ ...tree, nodes: base }, existing, entry) : entry;

    if (!parts.before) {
      // A stored node cannot have an empty name. Insert a blank line above it
      // and leave all of its metadata, links and children on the original node.
      if (!temporary && original.name !== renamed.name && !commit(nodes)) return;
      const preview = add(nodes, updated, row);
      showDraft(preview, nodes, id);
      edit({ id: original.id, key: "name", value: renamed.name, caret: "start" });
      return;
    }
    const filled = { ...row, node: entryField(row.node, "name", definitions)!.write(parts.after) };
    const preview = add(nodes, updated, filled);
    const projected = materializeEntry(nodes, preview);
    const finish = (focusNode: Node) => {
      const ancestors = focusNode.parentId ? nodePath(projected, focusNode.parentId).map(({ id }) => id) : [];
      const open = new Set(ancestors);
      setExpanded((prior) => new Set([...prior, ...ancestors]));
      setClosedDrafts((prior) => new Set([...prior].filter((id) => !open.has(id))));
      setFoldedBlanks((prior) => new Set([...prior].filter((id) => !open.has(id))));
      const index = rows.findIndex(({ node: item }) => item.id === node.id);
      if (index + 1 >= displayLimit) setDisplayLimit(Math.ceil((index + 2) / 200) * 200);
      focus(focusNode, "name", "start");
    };
    if (temporary) {
      if (missingDraftName(preview)) {
        showDraft(preview, nodes, id);
        edit({ id, key: "name", value: filled.node.name, caret: "start" });
      } else if (finalizeDraft(preview)) finish(filled.node);
      return;
    }

    // Commit both named parts together, so Escape/undo cannot lose the tail.
    // If other draft rows are open, rebase their preview on that durable split.
    if (updated) {
      const base = { ...tree, nodes };
      const baseRow = followingEntry(base, renamed, id, activeType.color);
      if (!baseRow) {
        setError(messages.directEntryCannotAdd);
        return;
      }
      nodes = materializeEntry(nodes, { ...baseRow, node: { ...baseRow.node, name: filled.node.name } });
    } else nodes = projected;
    if (!retainsEntryOrder(tree.nodes, nodes) || !commit(nodes)) return;
    setPending(updated ? rebaseEntryDraft(nodes, projected, updated) : null);
    finish(filled.node);
  }
  function showDraft(next: EntryDraft, nodes: Node[], id = next.node.id) {
    const node = draftNode(next, id);
    if (!node) return;
    const placement = next.relocated?.get(id);
    const parentId = placement ? placement.parentId : node.parentId;
    const ancestors = parentId ? nodePath(materializeEntry(nodes, next), parentId) : [];
    const needToOpen = ancestors.filter(({ id }) => !expanded.has(id)).map(({ id }) => id);
    const opening = new Set([...expanded, ...needToOpen]);
    if (needToOpen.length) setExpanded((prior) => new Set([...prior, ...needToOpen]));
    const path = new Set(ancestors.map(({ id }) => id));
    const remainingFolds = new Set([...foldedBlanks].filter((id) => !path.has(id)));
    const remainingClosed = new Set([...closedDrafts].filter((id) => !path.has(id)));
    const index = foldBlankEntryLevels(
      previewEntryRows(sourceRows, nodes, opening, next, displayScope, remainingClosed), remainingFolds,
    ).findIndex(({ node: n }) => n.id === node.id);
    if (index >= displayLimit) setDisplayLimit(Math.ceil((index + 1) / 200) * 200);
    setPending(next);
    if (remainingFolds.size !== foldedBlanks.size) setFoldedBlanks(remainingFolds);
    if (remainingClosed.size !== closedDrafts.size) setClosedDrafts(remainingClosed);
    edit({ id: node.id, key: "name", value: "" });
    requestAnimationFrame(() =>
      canvasRef.current?.querySelector<HTMLElement>("[data-entry-editor]")?.focus({ preventScroll: true }),
    );
  }
  function keepCaretAtStart(id: string) {
    requestAnimationFrame(() => {
      if (current.current?.id !== id || current.current.key !== "name") return;
      const editor = canvasRef.current?.querySelector<HTMLTextAreaElement>("[data-entry-editor]");
      editor?.focus({ preventScroll: true });
      editor?.setSelectionRange(0, 0);
    });
  }
  function changeDraftLevel(draft: EntryDraft, indent: boolean, id = draft.node.id) {
    const row = draftNode(draft, id);
    if (!tree || !canInsert || !row) return;
    keepCaretAtStart(id);
    if (hasEntryContent(row)) {
      setError(messages.directEntryNameRequired);
      return;
    }
    const temporaryMove = id !== draft.node.id || (!!draft.relocated && !draft.outdentFrom);
    const next = temporaryMove
      ? indent ? indentTemporaryEntry(tree, draft, id) : outdentTemporaryEntry(tree, draft, id)
      : indent ? indentEntry(tree, draft) : outdentEntry(tree, draft);
    const removed = draft.gaps?.find((gap) =>
      hasEntryContent(gap.node) && !next?.gaps?.some(({ node }) => node.id === gap.node.id),
    );
    if (next && removed) {
      setError(messages.directEntryClearGap);
      focus(removed.node, "name");
      return;
    }
    if (next && !retainsEntryOrder(materializeEntry(tree.nodes, draft), materializeEntry(tree.nodes, next))) {
      setError(messages.directEntryWouldMoveRows);
      return;
    }
    if (next === undefined) {
      setError(
        indent ? messages.directEntryCannotIndent : messages.directEntryCannotOutdentInPlace,
      );
      return;
    }
    // At level zero, leave the editor open for typing; Escape cancels the draft.
    if (next) showDraft(next, tree.nodes, id);
  }
  function commitValue(cell: Cell) {
    if (!tree || !active || busy) return false;
    const temporary = draftNode(pending, cell.id);
    const base = temporary ?? tree.nodes.find((node) => node.id === cell.id);
    const field = base && entryField(base, cell.key, definitions);
    if (!field) return false;
    if(cell.values!==undefined&&!field.writeValues)return false;
    if(cell.values===undefined?field.value===cell.value:JSON.stringify(field.values)===JSON.stringify(cell.values))return true;
    const next=cell.values!==undefined?field.writeValues!(cell.values):field.write(cell.value);
    if (isPropertyTree(tree) && propertyRowDuplicateAllowedValue(next)!==undefined) {
      setError(messages.allowedValuesMustBeUnique);
      return false;
    }
    if (temporary && pending) {
      setPending(updateDraftNode(pending, next));
      return true;
    }
    if (!next.name) {
      setError(messages.directEntryNameRequired);
      return false;
    }
    const updated = tree.nodes.map((node) => (node.id === next.id ? next : node));
    if (cell.key === "name" && !retainsEntryOrder(tree.nodes, updated)) {
      setError(messages.directEntryWouldMoveRows);
      return false;
    }
    return commit(updated);
  }
  function finalizeDraft(draft: EntryDraft) {
    if (!tree || missingDraftName(draft) || busy) return false;
    if (!commit(materializeEntry(tree.nodes, draft))) return false;
    setPending(null);
    return true;
  }
  function finishCell(cell: Cell, nextNode?: string) {
    const temporary = draftNode(pending, cell.id);
    if (pending && temporary && !draftNode(pending, nextNode ?? "")) {
      const field = entryField(temporary, cell.key, definitions);
      if (field) {
        const next=field.write(cell.value);
        if (isPropertyTree(tree) && propertyRowDuplicateAllowedValue(next)!==undefined) {
          setError(messages.allowedValuesMustBeUnique);
          return false;
        }
        const updated = updateDraftNode(pending, next);
        if (!updated.relocated && !missingDraftName(updated)) return finalizeDraft(updated);
      }
    }
    return commitValue(cell);
  }
  function requireGapNames(draft: EntryDraft, afterId?: string) {
    if (!draft.gaps?.length) return true;
    const first = missingDraftName(draft);
    if (!first) return true;
    const after = afterId ? rows.findIndex(({ node }) => node.id === afterId) : -1;
    const missing = after < 0
      ? first
      : rows.slice(after + 1).map(({ node }) => draftNode(draft, node.id))
        .find((node) => node && !node.name.trim()) ?? first;
    if (!afterId || missing.id === afterId) setError(messages.directEntryFillGaps);
    if (tree && draft.parentId) {
      const ancestors = nodePath(tree.nodes, draft.parentId);
      if (ancestors.some(({ id }) => !expanded.has(id)))
        setExpanded((prior) => new Set([...prior, ...ancestors.map(({ id }) => id)]));
    }
    setPending(draft);
    if (!rows.some(({ node }) => node.id === missing.id)) {
      setFoldedBlanks(new Set());
      setClosedDrafts(new Set());
    }
    focus(missing, "name");
    requestAnimationFrame(() =>
      canvasRef.current?.querySelector<HTMLElement>("[data-entry-editor]")?.focus({ preventScroll: true }),
    );
    return false;
  }
  function pendingWithCell() {
    const cell = current.current;
    const temporary = cell && draftNode(pending, cell.id);
    const field = temporary && cell ? entryField(temporary, cell.key, definitions) : undefined;
    return field && cell && pending ? updateDraftNode(pending, field.write(cell.value)) : pending;
  }
  function finishEditing(choice?: GapChoice) {
    if (busy || !tree) return false;
    const cell = current.current;
    const draft = pendingWithCell();
    const inDraft = !!cell && !!draftNode(draft, cell.id);
    // Persist the active value together with the structural cleanup so undo is one step.
    let nodes = tree.nodes;
    if (cell && !inDraft) {
      const original = nodes.find(({ id }) => id === cell.id);
      const field = original && entryField(original, cell.key, definitions);
      if (!field) return false;
      if (field.value !== cell.value && original) {
        const updated = field.write(cell.value);
        if (!updated.name) {
          setError(messages.directEntryNameRequired);
          return false;
        }
        nodes = nodes.map((node) => node.id === cell.id ? updated : node);
      }
    }
    const context = { ...tree, nodes };
    const projected = draft ? materializeEntry(nodes, draft) : nodes;
    const savedHelpers = projected.filter((node) => node.temporaryLevel);
    if (!choice && (savedHelpers.length || projected.some((node) => isEntryGap(draft, node.id) && !node.name.trim()))) {
      setDecidingGaps(true);
      return false;
    }
    const resolved = draft && choice && choice !== "drop"
      ? nameEntryGaps(context, draft, (rank) => formatGapName(choice === "keep"
        ? messages.directEntryPermanentNode : messages.directEntryTemporaryNode, rank), choice === "unchanged")
      : draft;
    const unfinished = resolved && unnamedDraftWithContent(resolved);
    if (unfinished) {
      setError(messages.directEntryNameRequired);
      setPending(draft);
      focus(unfinished, "name");
      return false;
    }
    const discarded = new Set(choice === "drop" ? savedHelpers.map(({ id }) => id) : []);
    if (discarded.size && projected.some(({ shortcutTo }) => shortcutTo && discarded.has(shortcutTo))) {
      setError(messages.directEntryTemporaryLinked);
      return false;
    }
    const filledHelper = choice === "drop" && savedHelpers.find((node) =>
      hasEntryContent({ ...node, name: "" }) || node.image || node.quiz || node.quizPassMinimum != null ||
      node.dataTranslations?.length || node.status || node.done || node.taskStageId);
    if (filledHelper) {
      setError(messages.directEntryTemporaryHasContent);
      focus(filledHelper, "name");
      return false;
    }
    if (choice === "keep" && savedHelpers.length) {
      const converted = new Map(savedHelpers.map((node) => [
        node.id, formatGapName(messages.directEntryPermanentNode, node.temporaryLevel!),
      ]));
      nodes = nodes.map((node) => converted.has(node.id)
        ? { ...node, name: converted.get(node.id)!, temporaryLevel: undefined } : node);
    }
    if (resolved || discarded.size) {
      const cleaned = collapseBlankEntryRows({ ...tree, nodes }, resolved, [...discarded]);
      nodes = cleaned;
    }
    if (!retainsEntryOrder(projected, nodes)) {
      setError(messages.directEntryWouldMoveRows);
      return false;
    }
    if (nodes !== tree.nodes && !commit(nodes)) return false;
    setPending(null);
    edit(null);
    setEnabled(false);
    setFoldedBlanks(new Set());
    setClosedDrafts(new Set());
    return true;
  }
  function toggle() {
    if (busy) return;
    if (enabled) finishEditing();
    else setEnabled(true);
  }
  useLayoutEffect(() => {
    if (!directEntryLeaveGuard || !active) return;
    const guard = (destination?: "view" | "check") => {
      if (destination === "view") return finishEditing();
      if (destination === "check") return !pending?.gaps?.length && !pending?.pendingNamedMove;
      // Leaving the tree and saving read a captured tree snapshot; don't allow
      // either to race the pending transaction.
      const draft = pendingWithCell();
      if (!draft?.gaps?.length && !draft?.pendingNamedMove) return true;
      setError(messages.directEntryCompleteBeforeLeaving);
      return false;
    };
    directEntryLeaveGuard.current = guard;
    return () => {
      if (directEntryLeaveGuard.current === guard) directEntryLeaveGuard.current = null;
    };
  });
  function start(node: Node, key: string) {
    if (!active || busy || filterContextIds?.has(node.id)) return;
    if (current.current && !finishCell(current.current, node.id)) return;
    focus(node, key);
  }
  function blur(id: string, key: string, nextNode?: string) {
    if (showingStructuralPrompt.current) return;
    const cell = current.current;
    if (cell?.id === id && cell.key === key && finishCell(cell, nextNode)) edit(null);
  }
  function blurDraftControls(nextNode?: string) {
    if (!current.current && pending && !pending.relocated && !missingDraftName(pending) && !draftNode(pending, nextNode ?? ""))
      finalizeDraft(pending);
  }
  async function removeRow(node: Node) {
    if (!tree || !active || busy || filterContextIds?.has(node.id)) return;
    try {
      const draft = pendingWithCell();
      const planWith = (allowMixed = false) => planEntryRemoval(tree, draft, node.id,
        (rank) => formatGapName(messages.directEntryTemporaryNode, rank), expanded, closedDrafts, allowMixed);
      let plan = planWith();
      const shifted = plan.conflicts.every((reason) => reason === "order") && plan.conflicts.length
        ? planWith(true) : undefined;
      const canKeepRowOrder = !!shifted && !shifted.insertedBridge;
      if (!plan.isDraft || plan.insertedBridge || plan.hasShortcuts) {
        const question = [
          node.name ? $tr(plan.hasShortcuts ? messages.directEntryRemoveOnlyQuestionWithShortcuts
            : messages.directEntryRemoveOnlyQuestion, node.name) : $tr(messages.directEntryRemoveOnly),
          plan.conflicts.includes("level") && $tr(messages.directEntryRemoveLevelConflict),
          plan.conflicts.includes("relation") && $tr(messages.directEntryRemoveLinkConflict),
          plan.conflicts.includes("order") && $tr(canKeepRowOrder ? messages.directEntryRemoveMixedOrderNotice
            : messages.directEntryRemoveGroupingConflict),
          plan.insertedBridge && !canKeepRowOrder && $tr(messages.directEntryRemoveBridgeNotice),
        ].filter(Boolean).join(" ");
        showingStructuralPrompt.current = true;
        try {
          if (canKeepRowOrder) {
            const choice = await chooseConfirmation(question, {
              submitLabel: $tr(messages.directEntryRemoveKeepRowOrder),
              alternativeLabel: $tr(messages.directEntryRemoveWithBridge),
            });
            if (!choice) return;
            if (choice === "confirm") plan = shifted;
          } else if (!(await confirmAction(question, true, plan.insertedBridge
            ? { submitLabel: $tr(messages.directEntryRemoveWithBridge) } : undefined))) return;
          // A collaboration update while the dialog was open invalidates the plan.
          if (latestTree.current?.nodes !== tree.nodes) {
            setError(messages.directEntryRemoveStale);
            return;
          }
        } finally {
          showingStructuralPrompt.current = false;
          if (current.current) requestAnimationFrame(() =>
            canvasRef.current?.querySelector<HTMLElement>("[data-entry-editor]")?.focus({ preventScroll: true }),
          );
        }
      }
      if (plan.changed && !commit(plan.next)) return;
      setPending(plan.pending);
      if (plan.openedReceiver) setExpanded((prior) => new Set([...prior, plan.openedReceiver!]));
      if (current.current?.id === node.id) edit(null);
      if (selected === node.id) setSelected(null);
      if (scope === node.id) setScope(node.parentId);
      if (!current.current) requestAnimationFrame(() => canvasRef.current?.focus({ preventScroll: true }));
    } catch (error) {
      setError(error instanceof Error ? error.message : messages.anErrorOccurred);
    }
  }
  async function changeNamedLevel(node: Node, indent: boolean) {
    if (!tree || !canInsert || busy || showingStructuralPrompt.current) return;
    keepCaretAtStart(node.id);
    const draft = pending;
    const temporary = draftNode(draft, node.id);
    const updated = draft && temporary ? updateDraftNode(draft, node) : draft;
    const base = draft ? materializeEntry(tree.nodes, draft) : tree.nodes;
    const replacement = updated && indent && replaceOwnedEntryGap(tree, base, updated, node, displayScope);
    const context = { ...tree, nodes: base };
    let next = replacement || moveNamedEntry(context, node, indent, displayScope ?? null);
    if (!next) {
      try { next = moveNamedEntry(context, node, indent, displayScope ?? null, true); }
      catch { /* No safe conversion is available. */ }
    }
    if (!next) {
      setError(indent ? messages.directEntryCannotIndent : messages.directEntryCannotOutdentInPlace);
      return;
    }
    const question = representationChangeQuestion(tree, base, next, $tr, language);
    if (question) {
      showingStructuralPrompt.current = true;
      try {
        if (!(await confirmAction(question, false, { submitLabel: $tr(messages.moveChangeRepresentation) }))) return;
        if (latestTree.current !== tree) {
          setError(messages.moveRepresentationStale);
          return;
        }
      } finally {
        showingStructuralPrompt.current = false;
        keepCaretAtStart(node.id);
      }
    }
    const moved = next.find(({ id }) => id === node.id)!;
    if (updated) {
      // Text changes to a stored row remain independent from projected placement.
      if (!temporary && current.current && !commitValue(current.current)) return;
      const rebased = rebaseEntryDraft(tree.nodes, next, updated);
      if (!rebased && !commit(next)) return;
      setPending(rebased ? { ...rebased, pendingNamedMove: true } : null);
    } else if (!commit(next)) return;
    const previousChildren = new Set(base.filter(({ parentId }) => parentId === moved.id).map(({ id }) => id));
    const adopted = !indent && next.some(({ id, parentId }) => parentId === moved.id && !previousChildren.has(id));
    if (moved.parentId || adopted) {
      const ancestors = moved.parentId ? nodePath(next, moved.parentId).map(({ id }) => id) : [];
      if (adopted) ancestors.push(moved.id);
      setExpanded((prior) => new Set([...prior, ...ancestors]));
      setClosedDrafts((prior) => new Set([...prior].filter((id) => !ancestors.includes(id))));
      setFoldedBlanks((prior) => new Set([...prior].filter((id) => !ancestors.includes(id))));
    }
    edit({ id: node.id, key: "name", value: current.current?.value ?? node.name, caret: "start" });
    keepCaretAtStart(node.id);
  }
  function insertPastedNames(text: string, node: Node) {
    const cell = current.current;
    if (!/\r|\n/.test(text)) return false;
    const names = text.split(/\r\n|\r|\n/).map((line) => line.trim()).filter(Boolean);
    // A single meaningful line (including the usual final copied newline) is
    // ordinary text paste. Multiple lines are a structural entry operation.
    if (names.length < 2) return false;
    if (!tree || !active || !cell || cell.id !== node.id || cell.key !== "name") return false;
    if (!canInsert || busy || filterContextIds?.has(node.id)) {
      setError(messages.directEntryCannotAdd);
      return true;
    }
    if (names.some((name) => name.length > 200)) {
      setError(messages.directEntryPasteNameTooLong);
      return true;
    }
    let nodes = tree.nodes;
    let draft = pending;
    const temporary = draftNode(draft, node.id);
    let anchor = temporary ?? nodes.find((item) => item.id === node.id);
    if (!anchor) return true;
    const field = entryField(anchor, "name", definitions)!;
    const fillsDraft = !!temporary && !cell.value.trim();
    const name = fillsDraft ? names.shift()! : cell.value.trim() || anchor.name;
    // Preserve the stored anchor and its metadata. A blank entry becomes the
    // first pasted node; otherwise insert after the anchor just like Enter.
    anchor = field.write(name);
    if (temporary && draft) draft = updateDraftNode(draft, anchor);
    else nodes = nodes.map((item) => item.id === anchor!.id ? anchor! : item);
    if (draft) {
      // Do not silently materialize or discard another unnamed level/row.
      if (missingDraftName(draft)) {
        setError(messages.directEntryFillGaps);
        return true;
      }
      nodes = materializeEntry(nodes, draft);
      anchor = nodes.find((item) => item.id === anchor!.id)!;
    }
    for (let i = 0; i < names.length; i++) {
      const context = { ...tree, nodes };
      // A filled blank entry defines the exact sibling level even when a
      // prior structural edit gave it children.
      const id = crypto.randomUUID();
      let entry: Pick<EntryDraft, "node" | "afterId"> | undefined;
      if (i === 0 && !fillsDraft) entry = followingEntry(context, anchor, id, activeType.color);
      else {
        const sibling: Node | undefined = blankEntry(context, anchor.parentId, id, activeType.color, levelIdFor(anchor));
        if (sibling) entry = { node: sibling, afterId: anchor.id };
      }
      if (!entry) {
        setError(messages.directEntryCannotAdd);
        return true;
      }
      anchor = entryField(entry.node, "name", definitions)!.write(names[i]);
      nodes = insertEntry(nodes, anchor, entry.afterId);
    }
    if (!retainsEntryOrder(tree.nodes, nodes)) {
      setError(messages.directEntryWouldMoveRows);
      return true;
    }
    try {
      validateSiblingNames(nodes, tree.nodes);
    } catch (error) {
      setError(error instanceof Error ? error.message : messages.duplicateSiblingName);
      return true;
    }
    // One workspace commit makes the complete batch one undo operation.
    if (!commit(nodes)) return true;
    setPending(null);
    const ancestors = anchor.parentId ? nodePath(nodes, anchor.parentId).map(({ id }) => id) : [];
    setExpanded((prior) => new Set([...prior, ...ancestors]));
    const index = rows.findIndex(({ node: item }) => item.id === node.id);
    if (index + names.length >= displayLimit) setDisplayLimit(Math.ceil((index + names.length + 1) / 200) * 200);
    edit(null);
    setSelected(anchor.id, false);
    const selectedId = anchor.id;
    requestAnimationFrame(() => focusTrigger(selectedId, "name"));
    return true;
  }
  function pasteNames(event: ClipboardEvent<HTMLTextAreaElement>, node: Node) {
    const text = event.clipboardData?.getData("text/plain") || event.clipboardData?.getData("text") || "";
    if (insertPastedNames(text, node)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
  function handle(
    event: KeyboardEvent<EntryControl>,
    node: Node,
    key: string,
    columns: readonly string[],
  ) {
    const cell = current.current;
    const erase = event.key === "Backspace" || event.key === "Delete";
    const space = event.key === " ";
    const control = event.currentTarget;
    const atStart = !!cell && key === "name" && canInsert &&
      startsNameForLevelMove(cell.value,
        control && "selectionStart" in control ? control.selectionStart : undefined,
        control && "selectionEnd" in control ? control.selectionEnd : undefined);
    const blankName =
      !!cell && key === "name" && !cell.value.trim() && !!draftNode(pending, node.id);
    if (
      !tree ||
      !active ||
      busy ||
      !cell ||
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !(erase || space
        ? (blankName || (event.key !== "Delete" && atStart)) && !event.shiftKey
        : ["Enter", "Tab", "Escape", "ArrowDown", "ArrowUp"].includes(event.key)) ||
      (event.key === "Enter" && event.shiftKey)
    )
      return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (pending?.node.id === node.id && !pending.gaps?.length) setPending(null);
      edit(null);
      requestAnimationFrame(() => focusTrigger(node.id, key));
      return;
    }
    const pos = rows.findIndex(({ node: row }) => row.id === node.id);
    const field = entryField(node, key, definitions);
    const draft = field?.write(cell.value) ?? node;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      // Let the browser move the caret on wrapped lines and handle text selection natively.
      if (event.shiftKey || field?.type === "select" || field?.type === "selectText") return;
      const down = event.key === "ArrowDown";
      const control = event.currentTarget;
      if (
        control?.tagName === "TEXTAREA" &&
        canMoveTextCaret(control as HTMLTextAreaElement, down ? "down" : "up")
      )
        return;
      if (control && "selectionStart" in control && control.selectionStart !== control.selectionEnd)
        return;
      let nextIndex = pos + (down ? 1 : -1);
      while(rows[nextIndex]&&filterContextIds?.has(rows[nextIndex].node.id))nextIndex+=down?1:-1;
      const next = pos < 0 ? undefined : rows[nextIndex];
      if (!next) return;
      event.preventDefault();
      event.stopPropagation();
      if (!finishCell(cell, next.node.id)) return;
      if (nextIndex >= displayLimit) setDisplayLimit(Math.ceil((nextIndex + 1) / 200) * 200);
      if (!focus(next.node, key, down ? "start" : "end"))
        focus(next.node, "name", down ? "start" : "end");
      return;
    }
    if (event.key === "Tab") {
      const row = draftNode(pending, node.id) ? draft : node;
      const editable = columns.filter((column) => !filterContextIds?.has(row.id)&&entryField(row, column, definitions));
      const nextCol = editable[editable.indexOf(key) + (event.shiftKey ? -1 : 1)];
      const nextRow = nextCol || pos < 0 ? undefined : rows[pos + (event.shiftKey ? -1 : 1)];
      // At the edge the native Tab event leaves the editor; blur commits.
      if (!nextCol && !nextRow) return;
      if (!finishCell(cell, nextCol ? node.id : nextRow?.node.id)) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (nextCol) focus(row, nextCol);
      else if (nextRow) {
        if (pos + 1 >= displayLimit) setDisplayLimit((n) => n + 200);
        const keys = columns.filter((column) => !filterContextIds?.has(nextRow.node.id)&&entryField(nextRow.node, column, definitions));
        if (!focus(nextRow.node, (event.shiftKey ? keys.at(-1) : keys[0]) ?? "name")) edit(null);
      }
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (key !== "name") {
      // Excel-style Enter commits this field and goes down, never horizontal.
      const nextIndex =
        pos < 0
          ? -1
          : rows.findIndex(
              ({ node: next }, index) => index > pos && !filterContextIds?.has(next.id)&&!!entryField(next, key, definitions),
            );
      if (!finishCell(cell, rows[nextIndex]?.node.id)) return;
      if (nextIndex >= 0) {
        if (nextIndex >= displayLimit) setDisplayLimit(Math.ceil((nextIndex + 1) / 200) * 200);
        focus(rows[nextIndex].node, key);
      } else {
        edit(null);
        requestAnimationFrame(() => focusTrigger(node.id, key));
      }
      return;
    }
    if ((space || event.key === "Backspace") && atStart && !blankName) {
      if (!event.repeat) void changeNamedLevel(draft, space);
      return;
    }
    if (event.key === "Enter" && canInsert && control && "selectionStart" in control) {
      const parts = namePartsAtCaret(cell.value, control.selectionStart, control.selectionEnd);
      if (parts) {
        splitName(node, parts);
        return;
      }
    }
    if (pending && draftNode(pending, node.id)) {
      const independent = pending.gaps?.some((gap) => gap.independent && gap.node.id === node.id);
      if (!draft.name && (erase || space || independent || pending.node.id === node.id)) {
        if (event.repeat) return;
        changeDraftLevel(updateDraftNode(pending, draft), space, node.id);
        return;
      }
      const updated = updateDraftNode(pending, draft);
      if (updated.gaps?.some((gap) => gap.independent) && missingDraftName(updated)) {
        openFollowingDraft(draft, tree.nodes, updated);
        return;
      }
      if (!requireGapNames(updated, node.id)) return;
      const next = materializeEntry(tree.nodes, updated);
      if (!finalizeDraft(updated)) return;
      setSelected(draft.id, false);
      openFollowingDraft(next.find(({ id }) => id === draft.id) ?? draft, next);
      return;
    }
    if (!commitValue(cell)) return;
    if (canInsert && columns.includes("name")) {
      openFollowingDraft(node, tree.nodes, pending ?? undefined);
      return;
    }
    edit(null);
    requestAnimationFrame(() => focusTrigger(node.id, key));
  }
  function formatGapName(message: string, rank: number) {
    return $tr(message, formatOrdinal(rank, language));
  }
  const gapNumbers = useMemo(() => draftRow && projectedNodes ? entryGapNumbers(projectedNodes, draftRow) : null,
    [draftRow, projectedNodes]);
  return {
    active,
    available,
    decidingGaps: active && decidingGaps,
    resolveGaps: (choice?: GapChoice) => {
      setDecidingGaps(false);
      if (choice) finishEditing(choice);
    },
    gapName: (id: string) => {
      const rank = gapNumbers?.get(id);
      return rank === undefined ? undefined : formatGapName(messages.directEntryTemporaryNode, rank);
    },
    canInsert,
    pending: draftRow,
    isGap: (id: string) => isEntryGap(draftRow, id),
    rows,
    blankBranches,
    foldedBlanks,
    toggleBlankBranch,
    draftParents,
    closedDrafts,
    toggleDraftBranch,
    editing: active ? editing : null,
    definitions,
    $tr,
    toggle,
    start,
    setTypedValues: (node:Node,key:string,values:string[])=>{
      if(!active||busy||filterContextIds?.has(node.id))return false;
      const next={id:node.id,key,value:values[0]??"",values};
      if(current.current&&!(current.current.id===node.id&&current.current.key===key)){
        if(!finishCell(current.current,node.id))return false;
        if(tree)queuedTyped.current={treeId:tree.id,cell:next};
        edit(null);return true;
      }
      edit(null);return commitValue(next);
    },
    setTypedValue: (node:Node,key:string,value:string)=>{
      if(!active||busy||filterContextIds?.has(node.id))return false;
      // Normal input focus blurs the previous cell before changing a native
      // date/file control. Do not double-commit from the same stale snapshot.
      if(current.current) {
        if(!finishCell(current.current,node.id))return false;
        if(tree)queuedTyped.current={treeId:tree.id,cell:{id:node.id,key,value}};
        edit(null);
        return true;
      }
      return commitValue({id:node.id,key,value});
    },
    blur,
    blurDraftControls,
    removeRow,
    busy,
    handle,
    pasteNames,
    setValue: (value: string, node?: Node, precedingSpace = false, native?: InputEvent) => {
      const cell = current.current;
      if (!cell) return;
      if (node && cell.key === "name" && !native?.isComposing) {
        // Android keyboard clipboards can use insertText/insertReplacementText
        // without ever emitting a ClipboardEvent. Recover the inserted portion
        // from the native data, or from the changed value when data is absent.
        if (value.includes("\n") || value.includes("\r")) {
          let start = 0, end = 0;
          while (start < cell.value.length && start < value.length && cell.value[start] === value[start]) start++;
          while (end < cell.value.length - start && end < value.length - start &&
            cell.value[cell.value.length - 1 - end] === value[value.length - 1 - end]) end++;
          const delta = value.slice(start, value.length - end);
          const pasted = native?.data?.match(/[\r\n]/) ? native.data : delta;
          if (insertPastedNames(pasted, node) ||
            // A replacement may share a prefix/suffix with the previous name.
            (native?.inputType === "insertFromPaste" && insertPastedNames(value, node))) return;
        }
        // The native maxLength attribute otherwise truncates a long IME paste
        // before the fallback can split it. Keep the same single-name limit.
        value = value.slice(0, 200);
      }
      // Some on-screen keyboards insert a space without delivering a keydown.
      if (
        value === " " &&
        cell.value === "" &&
        cell.key === "name" &&
        pending && draftNode(pending, cell.id)
      ) {
        changeDraftLevel(pending, true, cell.id);
        return;
      }
      if (precedingSpace && node && cell.key === "name" && canInsert &&
        cell.value.trim() && value === " " + cell.value) {
        const updated = entryField(node, "name", definitions)?.write(cell.value);
        if (updated) void changeNamedLevel(updated, true);
        return;
      }
      edit({ ...cell, value });
    },
  };
}

export function DirectEntryProvider({ children }: { children: ReactNode }) {
  const editor = useDirectEntryController();
  const { $tr } = editor;
  return (
    <DirectEntryContext.Provider value={editor}>
      {children}
      {editor.decidingGaps && (
        <Dialog open title={$tr(messages.directEntryTemporaryTitle)} onCloseRequest={() => editor.resolveGaps()}>
          <ConfirmationContent
            question={$tr(messages.directEntryTemporaryQuestion)}
            confirmLabel={$tr(messages.directEntryKeepTemporary)}
            cancelLabel={$tr(messages.cancel)}
            busy={editor.busy}
            onConfirm={() => editor.resolveGaps("keep")}
            onCancel={() => editor.resolveGaps()}
            alternatives={
              <>
                <button type="button" className="button" disabled={editor.busy} onClick={() => editor.resolveGaps("unchanged")}>
                  {$tr(messages.directEntryKeepUnchanged)}
                </button>
                <button type="button" className="button" disabled={editor.busy} onClick={() => editor.resolveGaps("drop")}>
                  {$tr(messages.directEntryDropTemporary)}
                </button>
              </>
            }
          />
        </Dialog>
      )}
    </DirectEntryContext.Provider>
  );
}

/** Only disclosure and the inline removal control remain during entry. */
export function EntryInactiveControls({ children }: { children: ReactNode }) {
  const editor = useDirectEntry();
  return editor?.active ? null : <>{children}</>;
}

export function DirectEntryToggle({ keepVisible = false }: { keepVisible?: boolean } = {}) {
  const editor = useDirectEntry();
  const { $tr } = useWorkspace();
  const {shows}=useInterfaceProfile();
  // Always allow an active editor to finish/leave safely even if its profile changes.
  if (!shows("inlineEditing")&&!editor?.active) return null;
  if (!keepVisible && !editor?.available) return null;
  const label = $tr(messages.directEntry);
  const disabled = !editor?.available || !!editor.busy || editor.decidingGaps;
  return (
    <button
      type="button"
      className="icon-button direct-entry-toggle"
      data-direct-entry-toggle=""
      aria-pressed={editor?.active ?? false}
      disabled={disabled}
      aria-label={label}
      title={label}
      onClick={() => { if (!disabled) editor?.toggle(); }}
    >
      <PencilLine size={17} aria-hidden />
    </button>
  );
}

export function EntryBlankDisclosure({ node }: { node: Node }) {
  const { id } = node;
  const editor = useDirectEntry();
  if (!editor) return null;
  const blank = !hasEntryContent(node);
  if (blank ? !editor.blankBranches.has(id) : !editor.draftParents.has(id)) return null;
  const open = !(blank ? editor.foldedBlanks : editor.closedDrafts).has(id);
  const label = blank ? editor.$tr(messages.directEntryFoldBlankLevels)
    : editor.$tr(messages.expandOrCollapse) + node.name;
  return (
    <button
      type="button"
      className="disclosure"
      data-entry-blank-disclosure={id}
      aria-label={label}
      title={label}
      aria-expanded={open}
      onClick={() => blank ? editor.toggleBlankBranch(id) : editor.toggleDraftBranch(id)}
    >
      <ChevronLeft size={15} style={{ transform: open ? "rotate(-90deg)" : undefined }} aria-hidden />
    </button>
  );
}

export function entryRowId(target: EventTarget | null) {
  return typeof Element !== "undefined" && target instanceof Element
    ? target.closest<HTMLElement>("[data-entry-row-id]")?.dataset.entryRowId
    : undefined;
}

function EntryRemoveButton({ node }: { node: Node }) {
  const editor = useDirectEntry();
  if (!editor?.active) return null;
  const label = editor.$tr(messages.directEntryRemoveOnly);
  return (
    <button
      type="button"
      className="icon-button direct-entry-remove"
      data-entry-remove={node.id}
      aria-label={node.name ? label + ": " + node.name : label}
      title={label}
      disabled={editor.busy}
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        event.stopPropagation();
        return editor.removeRow(node);
      }}
    >
      <X size={17} aria-hidden />
    </button>
  );
}

export function EntryCell({
  node,
  column,
  columns,
  label,
  children,
}: {
  node: Node;
  column: string;
  columns: readonly string[];
  label: string;
  children?: ReactNode;
}) {
  const editor = useDirectEntry();
  const { fieldInfo, tree } = useWorkspace();
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null>(null);
  const cell = editor?.editing;
  const editing = cell?.id === node.id && cell?.key === column;
  useLayoutEffect(() => {
    if (!editing) return;
    const input = inputRef.current;
    input?.focus({ preventScroll: true });
    input?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    if (input && input.tagName !== "SELECT") {
      const field = input as HTMLInputElement | HTMLTextAreaElement;
      const position = cell?.caret === "start" ? 0 : field.value.length;
      field.setSelectionRange(position, position);
    }
  }, [editing]);
  if (!editor?.active) return children;
  const field = entryField(node, column, editor.definitions);
  const gapName = column === "name" && !node.name.trim() ? editor.gapName(node.id) : undefined;
  if (gapName) label = editor.$tr(messages.directEntryGapName);
  if (!field) return children;
  // The table already knows the localized labels for canonical select
  // values. Apply the same mapping in entry mode without rewriting data.
  const optionLabels = field.type === "select" || field.type === "selectText" ? fieldInfo?.(column)?.optionLabels : undefined;
  const displayValue = (value: string) => field.type==="link"?propertyLinkDisplay(value):optionLabels?.[value] ?? value;
  const withNameAction = (control: ReactNode) =>
    column === "name" ? (
      <span className="direct-entry-name">
        {control}
        <EntryRemoveButton node={node} />
      </span>
    ) : (
      control
    );
  if(field.multiple&&field.definition)return <MultiplePropertyPopover definition={field.definition} label={label} values={field.values??[]} display={field.type==="file"?editor.$tr(messages.nodeAttachment)+" ("+(field.values?.length??0)+")":(field.values??[]).map(displayValue).join(" · ")} disabled={editor.busy} editFocused={editing} nodeId={node.id} column={column} onSave={values=>editor.setTypedValues(node,column,values)}/>;
  if(field.type==="date") return <DatePropertyInput compact label={label} disabled={editor.busy} value={field.value} t={editor.$tr} onValueChange={value=>editor.setTypedValue(node,column,value)}/>;
  if(field.type==="link") return <LinkPropertyPopover label={label} value={field.value} disabled={editor.busy} nodeId={node.id} column={column} editFocused={editing} onSave={value=>editor.setTypedValue(node,column,value)}/>;
  if(field.type==="file") return <FilePropertyInput label={label} disabled={editor.busy} value={field.value} t={editor.$tr} onValueChange={value=>editor.setTypedValue(node,column,value)}/>;
  if (!editing || !cell) {
    return withNameAction(
      <button
        type="button"
        className="direct-entry-cell"
        title={label}
        aria-label={label + ": " + (displayValue(field.value) || gapName || editor.$tr(messages.noValue2))}
        data-entry-node={node.id}
        data-entry-column={column}
        onClick={() => editor.start(node, column)}
      >
        {children || displayValue(field.value) || gapName || <span aria-hidden>—</span>}
      </button>,
    );
  }
  const invalidOptions=isPropertyTree(tree)&&column==="p:"+propertyMeta.options&&
    propertyRowDuplicateAllowedValue(field.write(cell.value))!==undefined;
  const input = {
    className: "direct-entry-input",
    "aria-label": label,
    "aria-invalid":invalidOptions||undefined,
    title:invalidOptions?editor.$tr(messages.allowedValuesMustBeUnique):undefined,
    "data-entry-editor": "",
    value: cell.value,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
    ) => {
      const field = event.currentTarget;
      const native = event.nativeEvent as InputEvent;
      editor.setValue(field.value, node, native?.inputType === "insertText" && native.data === " " &&
        "selectionStart" in field && field.selectionStart === 1 && field.selectionEnd === 1, native);
    },
    onKeyDown: (event: KeyboardEvent<EntryControl>) => editor.handle(event, node, column, columns),
    onBlur: (event: React.FocusEvent<EntryControl>) =>
      editor.blur(node.id, column, entryRowId(event.relatedTarget)),
  };
  if (field.type === "select" || field.type === "selectText")
    return <ChoiceTextInput {...input} onChange={undefined} inline ref={element=>{inputRef.current=element;}}
      allowFreeText={field.type==="selectText"} options={field.options ?? []} optionLabels={optionLabels}
      optionGroups={isPropertyTree(tree)&&column==="p:"+propertyMeta.type?propertyTypeGroupLabels(editor.$tr):undefined}
      onValueChange={value=>editor.setValue(value,node)}/>;
  if (field.type === "multiline" || column === "name")
    return withNameAction(
      <textarea
        {...input}
        dir="auto"
        ref={(element) => {
          inputRef.current = element;
        }}
        placeholder={gapName}
        rows={column === "name" ? 1 : 2}
        onPaste={column === "name" ? (event) => editor.pasteNames(event, node) : undefined}
        data-entry-wrapped-name={column === "name" || undefined}
        maxLength={column === "name" ? undefined : column === "description" ? 20000 : 10000}
      />,
    );
  return (
    <input
      {...input}
      dir={field.type === "number" ? "ltr" : "auto"}
      ref={(element) => {
        inputRef.current = element;
      }}
      type="text"
      inputMode={field.type === "number" ? "decimal" : "text"}
      maxLength={column === "name" ? 200 : 10000}
    />
  );
}
