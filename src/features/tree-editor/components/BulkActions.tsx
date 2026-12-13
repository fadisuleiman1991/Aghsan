"use client";
import { defaultNodeLevels, levelIdFor, nodeLevelRules } from "../../../domain/trees/node-levels";
import ConfirmationContent from "../../../shared/ui/ConfirmationContent";
import FileField from "../../../shared/ui/FileField";
import ColorField from "../../../shared/ui/ColorField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { Crosshair, Folder, GitBranch, Layers } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { applicableDefinitions, validateRequiredPropertyChanges, missingRequiredProperties } from "../../../domain/properties/property-applicability";
import { PropertyValueFields } from "./properties";
import { normalizeProperties } from "../../../domain/properties/tree-properties";
import { applyBulkEdits } from "../../../domain/trees/bulk-edits";
import { detachedShortcutBoundary } from "../../../domain/trees/branch-detach";
import { planSelectedDeletion } from "../../../domain/trees/delete-selection";
import { nodeIndex, nodePath, type Node } from "../../../domain/trees/model";
import { addToSelectedNodes, cloneSelectedBranches, selectedBranchRoots, nodeActionTargets, selectedTargets } from "../../../domain/trees/bulk-branches";
import { orderedTaskStages, taskStageTitle } from "../../../domain/trees/task-stages";
import { addRelationKeyCommand, isShortcutTextControl, treeKeyCommand } from "../editor-shortcuts";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import { usePreferences } from "../../preferences/preferences";
import Dialog from "../../../shared/ui/Dialog";
import type { NodeOperationEntry } from "../../../workspace/hooks/useDialogNavigation";
import { useWorkspace } from "../../../workspace/context";
import { ShortcutBacklinks } from "./ShortcutNodeList";
import BulkField from "./BulkField";
import { CardBranchCount, CardOverflowEntries, useCardOperationSize } from "./CardOperationExtras";
import BulkActionMenu, { type BulkAction } from "./BulkActionMenu";
import BulkTranslations from "./BulkTranslations";
import BulkPropertyFields from "./BulkPropertyFields";
import BulkQuizFields from "./BulkQuizFields";
import { buildBulkEditPatch, type BulkEditValues } from "../node-form/bulk-edit-patch";

type Deletion = ReturnType<typeof planSelectedDeletion>;
type Screen = "menu" | "detach" | "edit" | "delete" | "child" | "sibling" | "details";
const newDraft = { name: "", description: "", kind: "item" as Node["kind"], levelId: undefined as string | undefined };

export default function BulkActions({ anchorId, initialAction }: { anchorId: string; initialAction?: NodeOperationEntry }) {
  const {
    multiIds, setMultiIds, selected, scope, setSelected, requestNodeReveal, setScope, tree, commit,
    $tr, activeType, user, types, owned, busy, dirty, run, definitions = [], view, setOps,
    expanded, setExpanded, copyBranches, pasteBranches, clipboard,
    setInspectorCollapsed, setDesktopInspectorCollapsed, recordViewChange, revealBranchMove,
    editNode, addNode, depth, detach, openTree, copyNode, shortcutTarget,
  } = useWorkspace();
  const size = useCardOperationSize();
  const { activeLanguage, dataDictionary } = usePreferences();
  const [session] = useState(() => ({
    tree, grouped: multiIds.has(anchorId), ids: nodeActionTargets(tree?.nodes ?? [], multiIds, anchorId),
  }));
  const [deletion, setDeletion] = useState<Deletion | null>(() => initialAction === "delete"
    ? planSelectedDeletion(tree?.nodes ?? [], session.ids) : null);
  const [screen, setScreen] = useState<Screen>(initialAction ?? "menu");
  const [draft, setDraft] = useState(newDraft);
  const [newProperties, setNewProperties] = useState<Node["props"]>([]);
  const [renamePattern, setRenamePattern] = useState(false);
  const [values, setValues] = useState<BulkEditValues>({});
  const [properties, setProperties] = useState<ReadonlyMap<string, string>>(new Map());
  const [attachment, setAttachment] = useState<File | null>(null);
  const [error, setError] = useState("");
  const meta = isMetaTree(tree);
  const levels = meta ? defaultNodeLevels : tree?.nodeLevels ?? defaultNodeLevels;
  const levelRules = nodeLevelRules(levels);
  const labelForLevel = ({ id, label }: typeof levels[number]) => label || $tr(id === "category"
    ? (meta ? messages.folder : messages.categoryFolder) : (meta ? messages.tree2 : messages.itemLeaf));
  const valid = session.tree === tree || (screen === "detach" && session.tree?.id === tree?.id && session.tree?.nodes === tree?.nodes);
  const rows = tree?.nodes ?? [];
  const { byId: ids, byParent } = nodeIndex(rows);
  const actionIds = selectedTargets(rows, session.ids, session.ids).all;
  const anchor = ids.get(anchorId);
  const selection = [...actionIds].map(id => ids.get(id)).filter(node => !!node);
  const roots = selectedBranchRoots(rows, actionIds);
  const selectedItems = values.kind !== undefined ? values.kind === "item" : selection.some(node => node.kind === "item");
  const selectedCategories = values.kind !== undefined ? values.kind === "category" : selection.some(node => node.kind === "category");
  const fieldsetDisabled = !valid || busy || !actionIds.size || !owned;

  const canAddChild = !!selection.length && selection.every(node => !node.shortcutTo && (!meta || node.kind === "category"));

  function acceptsStructureLevel(id: string, operation: "child" | "sibling") {
    return selection.every(node => {
      const parent = operation === "child" ? node : node.parentId ? ids.get(node.parentId) : undefined;
      return !parent?.shortcutTo && (!meta || parent?.kind !== "item") && levelRules.permits(parent ? levelIdFor(parent) : null, id);
    });
  }
  function finish() { setError(""); setOps(null); }
  const hasOperationsParent = !initialAction && screen !== "menu";
  function back() {
    if (busy) return;
    if (!hasOperationsParent) { finish(); return; }
    setScreen("menu");
    setDeletion(null);
    setError("");
  }
  function revealNodeInView(node: Node, next: Node[], scroll = false) {
    const ancestors = nodePath(next, node.parentId).map(parent => parent.id);
    setExpanded(prior => new Set([...prior, ...ancestors]));
    if (view === "grid" || view === "slides") setScope(node.parentId);
    setSelected(node.id, false);
    if (scroll && tree) requestNodeReveal({ treeId: tree.id, id: node.id });
  }
  function change(action: BulkAction) {
    if (fieldsetDisabled || !tree) return;
    setError("");
    try {
      if (action === "edit" && selection.length === 1 && selection[0].shortcutTo) { editNode(selection[0]); return; }
      if (!session.grouped && anchor) {
        if (action === "edit") { editNode(anchor); return; }
        if (action === "child") { addNode(anchor.id); return; }
        if (action === "copy" || action === "cut") { copyNode(anchor, action === "cut"); return; }
      }
      if (action === "delete") {
        setDeletion(planSelectedDeletion(tree.nodes, actionIds)); setScreen("delete"); return;
      }
      if (action === "edit" || action === "child" || action === "sibling") {
        if (action !== "edit") {
          setNewProperties([]);
          const id = ["item", ...levels.map(level => level.id)].find(id => acceptsStructureLevel(id, action));
          const kind = id && levelRules.role(id);
          if (kind) setDraft({ ...newDraft, kind, levelId: id === kind ? undefined : id });
        }
        setScreen(action); return;
      }
      if (action === "details") {
        if (selection.length === 1) {
          revealNodeInView(selection[0], rows);
          setInspectorCollapsed(false);
          setDesktopInspectorCollapsed?.(false);
          finish();
        } else setScreen("details");
        return;
      }
      if (action === "copy" || action === "cut") {
        if (copyBranches(actionIds, action === "cut")) finish();
        return;
      }
      if (action === "paste") {
        if (pasteBranches([...actionIds], (message, value) => setError(value === undefined ? $tr(message) : $tr(message, value)),
          revealBranchMove)) finish();
        return;
      }
      if (action === "duplicate") {
        const result = cloneSelectedBranches(tree.nodes, roots, tree.nodes, root => root.parentId, meta, true);
        if (commit(result.nodes)) {
          if (session.grouped) setMultiIds(new Set(result.ids));
          const first = result.nodes.find(node => node.id === result.ids[0]);
          if (first) revealNodeInView(first, result.nodes);
          finish();
        }
        return;
      }
      if (action === "expand" || action === "collapse") {
        const expand = action === "expand";
        const changed = selection.filter(node => byParent.has(node.id) && expanded.has(node.id) !== expand);
        const changeExpanded = (open: boolean) => setExpanded(prior => {
          const next = new Set(prior);
          for (const { id } of changed) {
            if (open) next.add(id); else next.delete(id);
          }
          return next;
        });
        if (changed.length) recordViewChange(() => changeExpanded(!expand), () => changeExpanded(expand));
        finish();
        return;
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : messages.anErrorOccurred); }
  }
  function applyStructure(event: FormEvent) {
    event.preventDefault();
    if (fieldsetDisabled || !tree) return;
    setError("");
    try {
      if (screen !== "child" && screen !== "sibling") return;
      const blocked = selection.filter(node => {
        const parent = screen === "child" ? node : node.parentId ? ids.get(node.parentId) : undefined;
        return !!parent?.shortcutTo || parent?.kind === "item" && meta || !levelRules.permits(parent ? levelIdFor(parent) : null, levelIdFor(draft));
      });
      if (blocked.length) {
        setError($tr(messages.bulkNoAllowedParents, blocked.map(node => node.name).join(", "))); return;
      }
      const result = addToSelectedNodes(tree.nodes, actionIds, { ...draft, color: activeType.color, props: newProperties }, screen);
      if (!meta) {
        const [normalized] = normalizeProperties([result.added[0]], definitions, []);
        const missing = missingRequiredProperties(normalized, definitions);
        if (missing.length) {
          setError($tr(messages.requiredPropertiesNamed, missing.map(({ label }) => label).join("، ")));
          return;
        }
      }
      if (commit(result.nodes)) {
        setExpanded(prior => new Set([...prior, ...result.added.flatMap(node => node.parentId ? [node.parentId] : [])]));
        if (session.grouped) setMultiIds(new Set(result.added.map(node => node.id)));
        if (result.added[0]) revealNodeInView(result.added[0], result.nodes);
        finish();
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : messages.anErrorOccurred); }
  }
  function set(key: string, value: string) {
    setValues(prior => ({ ...prior, [key]: value, ...(key === "kind" ? { levelId: undefined } : {}) }));
  }
  function toggle(key: string, initial = "") {
    setValues(prior => {
      if (prior[key] === undefined) return { ...prior, [key]: initial };
      const next = { ...prior };
      delete next[key];
      if (key === "kind") delete next.levelId;
      return next;
    });
  }
  function field(key: string, message: string, render: (label: string) => ReactNode, initial = "", locked = false) {
    const label = $tr(message);
    const simpleKeys = new Set(["name", "color", "kind", "status", "description"]);
    const different = simpleKeys.has(key) && new Set(selection.map(node => node[key as keyof Node])).size > 1;
    return <BulkField label={different && values[key] === undefined ? label + " · " + $tr(messages.bulkMultipleValues) : label} enabled={values[key] !== undefined} locked={locked}
      onToggle={() => toggle(key, initial)}>{render(label)}</BulkField>;
  }
  async function apply(event: FormEvent) {
    event.preventDefault();
    if (!tree || !valid || !owned || busy || !actionIds.size) return;
    setError("");
    try {
      const edits = buildBulkEditPatch({
        values, renamePattern, properties, isQuiz: activeType?.semantics === "quiz",
        meta, selectedItems, selectedCategories,
      });
      if (!meta && values.kind !== undefined) edits.levelId = values.levelId ?? values.kind;
      const next = applyBulkEdits(tree, actionIds, edits, definitions, user?.role === "admin");
      // Validate before uploading a shared replacement file.
      if (!meta) validateRequiredPropertyChanges(normalizeProperties(next, definitions), tree.nodes, definitions);
      if (!meta && values.image === "replace") {
        if (!attachment) throw Error(messages.chooseAttachment);
        await run(async () => {
          try {
            const body = new FormData();
            body.append("file", attachment);
            const response = await fetch("/api/media", { method: "POST", body });
            const info = await response.json() as { url?: string; error?: string };
            if (!response.ok || !info.url) throw Error(info.error || messages.anErrorOccurred);
            if (commit(next.map(node => actionIds.has(node.id) ? { ...node, image: info.url! } : node)))
              finish();
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : messages.anErrorOccurred);
          }
        });
      } else {
        const removeAttachment = !meta && values.image === "remove";
        if (commit(removeAttachment ? next.map(node => actionIds.has(node.id) ? { ...node, image: "" } : node) : next))
          finish();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : messages.anErrorOccurred);
    }
  }
  function remove() {
    if (!tree || !deletion || !valid || !owned || busy) return;
    if (!commit(tree.nodes.filter(node => !deletion.removed.has(node.id)))) return;
    if (selected && deletion.removed.has(selected)) setSelected(null, false);
    if (scope && deletion.removed.has(scope)) setScope(deletion.survivingScope(scope));
    setMultiIds(prior => new Set([...prior].filter(id => ids.has(id) && !deletion.removed.has(id)))); finish();
  }

  const folders = meta && deletion ? [...deletion.removed].filter(id => ids.get(id)?.kind === "category").length : 0;
  const shortcutOnly = selection.length === 1 && !!selection[0].shortcutTo;
  const labelByScreen = {
    menu: messages.bulkOperations, detach: messages.detachAsASeparateTree, edit: messages.editSelected, delete: shortcutOnly ? messages.shortcutRemove : messages.deleteSelected,
    child: session.grouped ? messages.bulkAddChildren : messages.addBranch,
    sibling: session.grouped ? messages.bulkAddSiblings : messages.addSibling,
    details: messages.fullDetails,
  };
  const editLabel = $tr(labelByScreen[screen]) + " (" + actionIds.size + ")";
  const onlyNewMetaNodes = meta && selection.every(node => !/^(?:tree|folder):/.test(node.id) && !node.metaSource);
  const editDefinitions = applicableDefinitions(definitions, values.kind
    ? [{ kind: values.kind as Node["kind"], levelId: values.levelId }] : selection);
  const addDefinitions = applicableDefinitions(definitions, [draft]);
  const singleNode = selection.length === 1 ? selection[0] : undefined;
  const originalNode = anchor?.shortcutTo ? shortcutTarget(anchor) : undefined;
  const detachRoot = owned && !meta && singleNode && !singleNode.shortcutTo ? singleNode : undefined;
  const affectedShortcuts = screen === "detach" && detachRoot ? detachedShortcutBoundary(rows, detachRoot.id) : 0;
  async function confirmDetach() {
    if (!detachRoot || fieldsetDisabled) return;
    setError("");
    const failure = await detach(detachRoot, dirty);
    if (failure) setError(failure);
  }

  return <Dialog open busy={busy} allowChild className={"bulk-dialog bulk-edit-dialog" + (screen === "details" ? " list-only-scroll-dialog" : "") + (screen === "menu" ? size.className : "")}
      style={screen === "menu" ? size.style : undefined}
      navigationKey={screen} onKeyDown={event => {
        if (screen !== "menu" || fieldsetDisabled || isShortcutTextControl(event.target as Element)) return;
        const relation = addRelationKeyCommand(event.nativeEvent);
        const command = treeKeyCommand(event.nativeEvent);
        const action = relation ?? (command === "copy" || command === "cut" || command === "paste" || command === "duplicate" ? command : null);
        const textSelection = event.currentTarget?.ownerDocument?.getSelection();
        if (!action || (action === "child" && !canAddChild) || (action === "paste" && !clipboard) ||
          ((action === "copy" || action === "cut") && textSelection && !textSelection.isCollapsed)) return;
        event.preventDefault();
        change(action);
      }} title={screen === "menu"
        ? <>{!session.grouped && anchor
          ? <bdi>{translatedTreeText(anchor, anchor.name, activeLanguage, dataDictionary)}</bdi> : editLabel}<CardBranchCount /></>
        : editLabel}
      closeLabel={hasOperationsParent ? $tr(messages.backToPreviousForm) : undefined} onCloseRequest={back}>
      {!valid && <p role="status">{$tr(messages.deleteSelectedChanged)}</p>}
      {screen === "menu" && <>
        {anchor && <CardOverflowEntries node={anchor} />}
        <BulkActionMenu disabled={fieldsetDisabled} single={!session.grouped}
          canAddChild={canAddChild} shortcutOnly={shortcutOnly}
          navigable={anchor && !session.grouped && <>
            {meta && anchor.id.startsWith("tree:") && <ActionButton onClick={() => { finish(); void openTree(anchor.id.slice(5)); }}>
              <GitBranch size={16} />{$tr(messages.openTree)}
            </ActionButton>}
            {anchor.shortcutTo
              ? <ActionButton type="button" disabled={fieldsetDisabled || !originalNode}
                  onClick={() => { depth(anchor); finish(); }}>
                  <Crosshair size={16} aria-hidden="true" />
                  {$tr(originalNode ? messages.nodeShortcutOpen : messages.nodeShortcutMissing)}
                </ActionButton>
              : <ActionButton onClick={() => { depth(anchor); finish(); }}>
                  <Layers size={16} />{$tr(messages.openDescendants)}
                </ActionButton>}
          </>}
          extraEdit={anchor && !anchor.shortcutTo && !session.grouped && anchor.kind === "category" &&
            <ActionButton onClick={() => addNode(anchor.id, "category")}><Folder size={16} />{$tr(messages.addSubcategory)}</ActionButton>}
          extraAdvanced={!meta && <>
            {anchor && !anchor.shortcutTo && !session.grouped && <ShortcutBacklinks node={anchor} onNavigate={finish} />}
            {detachRoot && <ActionButton type="button" disabled={fieldsetDisabled}
              onClick={() => { setError(""); setScreen("detach"); }}>
              <GitBranch size={16} />{$tr(messages.detachAsASeparateTree)}
            </ActionButton>}
          </>} hasBranches={selection.some(node => byParent.has(node.id))}
          onAction={change} translation={<BulkTranslations nodes={selection} definitions={meta ? [] : definitions}
            disabled={fieldsetDisabled} onApplied={finish} />} />
        {error && <p role="alert">{$tr(error)}</p>}
      </>}
      {screen === "detach" && detachRoot && <ConfirmationContent
        question={$tr(messages.turn0AndItsDescendantsIntoA, translatedTreeText(detachRoot, detachRoot.name, activeLanguage, dataDictionary))}
        details={<>
          {dirty && <p className="confirmation-detail">{$tr(messages.saveTheTreeBeforeDetachingABranch)}</p>}
          {affectedShortcuts > 0 && <p className="confirmation-detail">{$tr(messages.detachBreaksShortcutLinks, affectedShortcuts)}</p>}
          {error && <p className="form-error" role="alert">{$tr(error)}</p>}
        </>}
        confirmLabel={$tr(dirty ? messages.saveThenDetach : messages.detachAsASeparateTree)}
        cancelLabel={$tr(messages.cancel)}
        busy={busy} confirmDisabled={fieldsetDisabled}
        onConfirm={() => void confirmDetach()} onCancel={back}
      />}
      {screen === "details" && <>
        <p><strong>{actionIds.size}</strong> {$tr(messages.nodes)}</p>
        <ul className="dialog-item-list bulk-detail-list" tabIndex={0} aria-label={$tr(messages.fullDetails)}>{selection.map(node => <li key={node.id}><button type="button" className="button" onClick={() => {
          revealNodeInView(node, rows, true);
          setInspectorCollapsed(false); setDesktopInspectorCollapsed?.(false); finish();
        }}><bdi>{nodePath(rows, node.id).map(item => item.name).join(" / ")}</bdi></button></li>)}</ul>
      </>}
      {(screen === "child" || screen === "sibling") && <form onSubmit={applyStructure}>
        <fieldset className="bulk-edit-fields" disabled={fieldsetDisabled}>
          <label>{$tr(messages.name)}<input required maxLength={200} value={draft.name}
            onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
          <label>{$tr(messages.representation)}<FieldMenu value={levelIdFor(draft)}
            onValueChange={levelId => {
              const kind = levelRules.role(levelId);
              if (kind) setDraft({ ...draft, kind, levelId: levelId === kind ? undefined : levelId });
            }}>
            {levels.map(level => <option key={level.id} value={level.id}
              disabled={!acceptsStructureLevel(level.id, screen)}>{labelForLevel(level)}</option>)}
          </FieldMenu></label>
          {!meta && <label>{$tr(messages.description)}<textarea rows={3} maxLength={20000} value={draft.description}
            onChange={event => setDraft({ ...draft, description: event.target.value })} /></label>}
          {!meta && addDefinitions.length > 0 && <PropertyValueFields definitions={addDefinitions}
            value={newProperties} onChange={setNewProperties} />}
        </fieldset>
        {error && <p role="alert">{$tr(error)}</p>}
        <div className="inline">
          <button type="submit" className="button accent" disabled={fieldsetDisabled}>{$tr(messages.apply)}</button>
          <button type="button" className="button" disabled={busy} onClick={back}>{$tr(messages.backToPreviousForm)}</button>
        </div>
      </form>}
      {deletion ? <ConfirmationContent
        question={shortcutOnly ? $tr(messages.shortcutRemoveQuestion) : meta
          ? $tr(messages.bulkDeleteLibraryCounts, folders, deletion.removed.size - folders)
          : $tr(deletion.selectedCount === deletion.removed.size ? messages.deleteSelectedCount : messages.deleteSelectedWithDescendants,
            deletion.removed.size, deletion.selectedCount)}
        details={<p className="confirmation-detail">{$tr(messages.deleteSelectedCanUndo)}</p>}
        confirmLabel={$tr(shortcutOnly ? messages.shortcutRemove : messages.confirmDeleteSelected)}
        cancelLabel={$tr(messages.cancel)}
        tone="danger" busy={busy} confirmDisabled={fieldsetDisabled}
        onConfirm={remove} onCancel={back}
      /> : screen === "edit" && <form onSubmit={apply}>
        <fieldset className="bulk-edit-fields" disabled={fieldsetDisabled}>
          <p>{$tr(messages.enableFieldsToApplyToAllSelected)}</p>
          {field("name", messages.name, label => <>
            {selection.length > 1 && <label className="check-label">
              <input type="checkbox" checked={renamePattern} onChange={event => setRenamePattern(event.target.checked)} />
              {$tr(messages.bulkRenamePattern)}
            </label>}
            <input aria-label={label} required maxLength={200} placeholder={renamePattern ? "{name} - {n}" : undefined}
              value={values.name ?? ""} onChange={e => set("name", e.target.value)} />
          </>, singleNode?.name)}
          {field("color",messages.color,label => <ColorField aria-label={label}
            value={values.color ?? "#4f8e71"} onValueChange={fieldValue => set("color",fieldValue)} />, singleNode?.color ?? "#4f8e71")}
          {(!meta || onlyNewMetaNodes) && field("kind",messages.representation,label =>
            <FieldMenu aria-label={label} value={values.levelId ?? values.kind ?? "item"} onValueChange={id => {
              const kind = levelRules.role(id);
              if (kind) setValues(prior => ({ ...prior, kind, levelId: id }));
            }}>
              {levels.map(level => <option key={level.id} value={level.id}>{labelForLevel(level)}</option>)}
            </FieldMenu>, selection[0]?.kind ?? "item")}
          {meta ? selectedItems && <>
            {field("visibility",messages.visibility,label =>
              <FieldMenu aria-label={label} value={values.visibility ?? "private"} onValueChange={fieldValue => set("visibility",fieldValue)}>
                <option value="private">{$tr(messages.private)}</option>
                <option value={user?.role === "admin" ? "public" : "requestPublic"}>
                  {$tr(user?.role === "admin" ? messages.public : messages.requestPublication)}
                </option>
              </FieldMenu>,"private")}
            {field("type",messages.type,label =>
              <FieldMenu aria-label={label} value={values.type ?? "content"} onValueChange={fieldValue => set("type",fieldValue)}>
                {(types ?? []).map(type => <option key={type.id} value={type.id}>{$tr(type.name)}</option>)}
              </FieldMenu>,"content")}
          </> : <>
            {field("description",messages.description,label => <textarea aria-label={label} rows={3}
              maxLength={20000} value={values.description ?? ""} onChange={e => set("description",e.target.value)} />, singleNode?.description)}
            {field("image",messages.nodeAttachment,label => <>
              <FieldMenu aria-label={label} value={values.image ?? "replace"} onValueChange={fieldValue => set("image",fieldValue)}>
                <option value="replace">{$tr(messages.bulkReplaceAttachment)}</option>
                <option value="remove">{$tr(messages.removeAttachment)}</option>
              </FieldMenu>
              {values.image === "replace" && <FileField t={$tr} label={label}
                disabled={busy} fileName={attachment?.name} onSelect={setAttachment} />}
            </>,"replace")}
            {activeType?.semantics === "tasks" && field("status",messages.taskStatusLabel,label =>
              <FieldMenu aria-label={label} value={values.status ?? "todo"} onValueChange={fieldValue => set("status",fieldValue)}>
                {orderedTaskStages(tree?.taskStages).map(stage => <option key={stage.id} value={stage.id}>{taskStageTitle(stage, $tr)}</option>)}
              </FieldMenu>,"todo")}
            {activeType?.semantics === "quiz" && <BulkQuizFields field={field} values={values} set={set}
              items={selectedItems} categories={selectedCategories} />}
            {editDefinitions.length > 0 && <details open>
              <summary>{$tr(messages.customProperties)}</summary>
              <BulkPropertyFields definitions={editDefinitions} values={properties}
                disabledSums={!selection.some(node => !nodeIndex(tree?.nodes ?? []).byParent.has(node.id))}
                set={(id,value) => setProperties(previous => {
                  const next = new Map(previous);
                  if (value === undefined) next.delete(id);
                  else next.set(id,value);
                  return next;
                })} />
            </details>}
          </>}
        </fieldset>
        {error && <p role="alert">{$tr(error)}</p>}
        <div className="inline">
          <button type="submit" className="button accent" disabled={fieldsetDisabled || (!Object.keys(values).length && !properties.size)}>
            {$tr(messages.apply)}
          </button>
        </div>
      </form>}
    </Dialog>;
}
