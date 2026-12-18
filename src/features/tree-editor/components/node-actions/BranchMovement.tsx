"use client";
import { keyboardPopoverProps } from "../../../../shared/ui/KeyboardPopover";
import { messages } from "../../../../shared/i18n/translations";
import { useRef, useState } from "react";
import { Popover } from "radix-ui";
import { ArrowLeftRight, IndentIncrease, IndentDecrease } from "lucide-react";
import { useWorkspace } from "../../../../workspace/context";
import ActionButton from "../../../../shared/ui/ActionButton";
import { branchMove } from "../../../../domain/trees/node-movement";
import { libraryNodes, validateLibraryMovement } from "../../../../domain/library/library-movement";
import type { BranchMove } from "../../../../domain/trees/node-movement";
export default function BranchMovement({ id, library = false }: { id: string; library?: boolean }) {
  const {
    $tr,
    owned,
    movementNode,
    setMovementNode,
    performBranchMove,
    libraryMovement,
    setLibraryMovement,
    performLibraryMove,
    user,
    busy,
    folders,
    trees,
    libraryOrder,
  } = useWorkspace();
  const [adapt, setAdapt] = useState(true);
  const trigger = useRef<HTMLButtonElement>(null);
  const active = library ? libraryMovement : movementNode,
    setActive = library ? setLibraryMovement : setMovementNode;
  const available = (mode: BranchMove) => {
    if (busy) return false;
    if (!library) return performBranchMove(id, mode, true);
    try {
      validateLibraryMovement(
        branchMove(
          libraryNodes(
            folders,
            trees.filter((t) => t.owner === user?.id || t.visibility === "public"),
            libraryOrder,
          ),
          id,
          mode,
        ),
      );
      return !!user && !user.must_change;
    } catch {
      return false;
    }
  };
  const choices: [BranchMove, string, typeof IndentIncrease][] = [
    [!adapt ? "indentOnly" : "indent", messages.indent, IndentIncrease],
    [adapt ? "outdentMerge" : "outdent", messages.outdent, IndentDecrease],
  ];
  return (
    <Popover.Root
      open={active === id}
      onOpenChange={(open) => {
        if (open) setActive(id);
        else if (active === id) setActive(null);
      }}
    >
      <Popover.Trigger
        ref={trigger}
        type="button"
        className="icon-button branch-movement-trigger"
        disabled={library ? !user || !!user.must_change || busy : !owned || busy}
        aria-label={$tr(messages.indentAndOutdent)}
        title={$tr(messages.indentAndOutdent)}
        onClick={(event) => event.stopPropagation()}
      >
        <ArrowLeftRight size={16} />
      </Popover.Trigger>
      {active === id && (
        <Popover.Portal
          container={
            trigger.current?.closest<HTMLElement>(
              ":fullscreen, [data-workspace-fullscreen], dialog[open]",
            ) ?? undefined
          }
        >
          <Popover.Content
            align="start"
            sideOffset={5}
            collisionPadding={8}
            hideWhenDetached
            className="operation-menu branch-movement-menu"
            aria-label={$tr(messages.indentAndOutdent)}
            onCloseAutoFocus={(event) => {
              // The trigger itself can move. Do not scroll back to its old position.
              event.preventDefault();
            }}
            {...keyboardPopoverProps({
              onEscapeKeyDown: () => trigger.current?.focus({ preventScroll: true }),
            })}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <label className="check-label">
              <input
                type="checkbox"
                checked={adapt}
                disabled={busy}
                onChange={(e) => setAdapt(e.target.checked)}
              />
              {$tr(messages.adaptChildOrSiblingNodes)}
            </label>
            {choices.map(([mode, label, Icon]) => (
              <ActionButton
                key={mode}
                disabled={!available(mode)}
                onClick={() =>
                  library ? void performLibraryMove(id, mode) : performBranchMove(id, mode)
                }
              >
                <Icon size={18} />
                {$tr(label)}
              </ActionButton>
            ))}
          </Popover.Content>
        </Popover.Portal>
      )}
    </Popover.Root>
  );
}
