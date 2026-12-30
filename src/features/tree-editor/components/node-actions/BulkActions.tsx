"use client";
import { ContextHelpButton } from "../../../../workspace/components/DialogHelp";
import { Crosshair, GitBranch, Layers } from "lucide-react";
import { addRelationKeyCommand, isShortcutTextControl, treeKeyCommand } from "../../editor-shortcuts";
import { messages } from "../../../../shared/i18n/translations";
import ActionButton from "../../../../shared/ui/ActionButton";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import Dialog from "../../../../shared/ui/Dialog";
import type { NodeOperationEntry } from "../../../../workspace/hooks/useDialogNavigation";
import { ShortcutBacklinks } from "./ShortcutNodeList";
import { CardBranchCount, CardOverflowEntries, useCardOperationSize } from "../cards/CardOperationExtras";
import BulkActionMenu from "./BulkActionMenu";
import BulkTranslations from "./BulkTranslations";
import BulkEditForm from "./BulkEditForm";
import BulkOperationPanels from "./BulkOperationPanels";
import { useBulkOperations } from "./useBulkOperations";
import {useWorkspace} from "../../../../workspace/context";
import BranchMovement from "./BranchMovement";

export default function BulkActions({
  anchorId,
  initialAction,
}: {
  anchorId: string;
  initialAction?: NodeOperationEntry;
}) {
  const size = useCardOperationSize();
  const w=useWorkspace();
  // Reuse the same row movement popup only in the representations and
  // unprojected hierarchy where its existing row trigger is available.
  const canMove=!!w.owned&&(w.view==="tree"||w.view==="table")&&!w.favoritesOnly&&!w.flatShortcutView&&!w.repeatedSortKey&&!w.projectedFilteredHierarchy&&!w.selectionOnly&&!w.layoutHistory&&!w.directEntryLeaveGuard?.current;
  const model = useBulkOperations({ anchorId, initialAction });
  const {
    $tr,
    activeLanguage,
    dataDictionary,
    valid,
    fieldsetDisabled,
    screen,
    busy,
    anchor,
    grouped,
    editLabel,
    back,
    change,
    error,
    canAddChild,
    shortcutOnly,
    meta,
    openTree,
    finish,
    originalNode,
    depth,
    detachRoot,
    openDetach,
    selection,
    byParent,
    definitions,
    clipboard,
    deletion,
  } = model;
  return (
    <Dialog
      expandable
      open
      busy={busy}
      allowChild
      className={
        "bulk-dialog bulk-edit-dialog" +
        (screen === "details" ? " list-only-scroll-dialog" : "") +
        (screen === "menu" ? size.className : "")
      }
      style={screen === "menu" ? size.style : undefined}
      navigationKey={screen}
      headingActions={!deletion&&screen==="edit"?<ContextHelpButton topic="bulkEdit" title={editLabel} disabled={busy}/>:!deletion&&(screen==="child"||screen==="sibling")?<ContextHelpButton topic="bulkAdd" title={editLabel} disabled={busy}/>:undefined}
      onKeyDown={(event) => {
        if (screen !== "menu" || fieldsetDisabled || isShortcutTextControl(event.target as Element))
          return;
        const relation = addRelationKeyCommand(event.nativeEvent);
        const command = treeKeyCommand(event.nativeEvent);
        const action =
          relation ??
          (command === "copy" || command === "cut" || command === "paste" || command === "duplicate"
            ? command
            : null);
        const textSelection = event.currentTarget?.ownerDocument?.getSelection();
        if (
          !action ||
          (action === "child" && !canAddChild) ||
          (action === "paste" && !clipboard) ||
          ((action === "copy" || action === "cut") && textSelection && !textSelection.isCollapsed)
        )
          return;
        event.preventDefault();
        change(action);
      }}
      title={
        screen === "menu" ? (
          <>
            {!grouped && anchor ? (
              <bdi>{translatedTreeText(anchor, anchor.name, activeLanguage, dataDictionary)}</bdi>
            ) : (
              editLabel
            )}
            <CardBranchCount />
          </>
        ) : (
          editLabel
        )
      }
      onCloseRequest={back}
    >
      {!valid && <p role="status">{$tr(messages.deleteSelectedChanged)}</p>}
      {screen === "menu" && (
        <>
          {anchor && <CardOverflowEntries node={anchor} />}
          {anchor&&canMove&&<div className="operation-menu embedded"><BranchMovement id={anchor.id} labeled/></div>}
          <BulkActionMenu
            disabled={fieldsetDisabled}
            single={!grouped}
            canAddChild={canAddChild}
            shortcutOnly={shortcutOnly}
            navigable={
              anchor &&
              !grouped && (
                <>
                  {meta && anchor.id.startsWith("tree:") && (
                    <ActionButton
                      onClick={() => {
                        finish();
                        void openTree(anchor.id.slice(5));
                      }}
                    >
                      <GitBranch size={16} />
                      {$tr(messages.openTree)}
                    </ActionButton>
                  )}
                  {anchor.shortcutTo ? (
                    <ActionButton
                      type="button"
                      disabled={fieldsetDisabled || !originalNode}
                      onClick={() => {
                        depth(anchor);
                        finish();
                      }}
                    >
                      <Crosshair size={16} aria-hidden="true" />
                      {$tr(originalNode ? messages.nodeShortcutOpen : messages.nodeShortcutMissing)}
                    </ActionButton>
                  ) : (
                    <ActionButton
                      onClick={() => {
                        depth(anchor);
                        finish();
                      }}
                    >
                      <Layers size={16} />
                      {$tr(messages.openDescendants)}
                    </ActionButton>
                  )}
                </>
              )
            }
            extraAdvanced={
              !meta && (
                <>
                  {anchor && !anchor.shortcutTo && !grouped && (
                    <ShortcutBacklinks node={anchor} onNavigate={finish} />
                  )}
                  {detachRoot && (
                    <ActionButton type="button" disabled={fieldsetDisabled} onClick={openDetach}>
                      <GitBranch size={16} />
                      {$tr(messages.detachAsASeparateTree)}
                    </ActionButton>
                  )}
                </>
              )
            }
            hasBranches={selection.some((node) => byParent.has(node.id))}
            onAction={change}
            translation={
              <BulkTranslations
                nodes={selection}
                definitions={definitions}
                disabled={fieldsetDisabled}
                onApplied={finish}
              />
            }
          />
          {error && <p role="alert">{$tr(error)}</p>}
        </>
      )}
      <BulkOperationPanels {...model} />
      {!deletion && screen === "edit" && <BulkEditForm {...model} />}
    </Dialog>
  );
}
