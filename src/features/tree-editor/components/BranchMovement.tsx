"use client";
import { messages } from "../../../shared/i18n/translations";
import { useState } from "react";
import { ArrowLeftRight, IndentIncrease, IndentDecrease } from "lucide-react";
import { useBranchEditingState } from "../../../workspace/context";
import Dialog from "../../../shared/ui/Dialog";
import ActionButton from "../../../shared/ui/ActionButton";
import { branchMove } from "../../../domain/trees/node-movement";
import {
  libraryNodes,
  validateLibraryMovement,
} from "../../../domain/library/library-movement";
import type { BranchMove } from "../../../domain/trees/node-movement";
export default function BranchMovement({
  id,
  library = false,
}: {
  id: string;
  library?: boolean;
}) {
  const {
    $tr,
    owned,
    movementNode,
    setMovementNode,
    performBranchMove,
    tree,
    libraryMovement,
    setLibraryMovement,
    performLibraryMove,
    user,
    busy,
    folders,
    trees,
    libraryOrder,
  } = useBranchEditingState();
  const [adapt, setAdapt] = useState(true);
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
            trees.filter(
              (t) => t.owner === user?.id || t.visibility === "public",
            ),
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
  const name = library
    ? (id.startsWith("folder:") ? folders : trees).find(
        (n) => n.id === id.slice(id.indexOf(":") + 1),
      )?.name
    : tree?.nodes.find((n) => n.id === id)?.name;
  const choices: [BranchMove, string, typeof IndentIncrease][] = [
    [adapt ? "indent" : "indentOnly", messages.indent, IndentIncrease],
    [adapt ? "outdentMerge" : "outdent", messages.outdent, IndentDecrease],
  ];
  return (
    <>
      <button
        type="button"
        className="icon-button branch-movement-trigger"
        disabled={
          library ? !user || !!user.must_change || busy : !owned || busy
        }
        aria-label={$tr(messages.indentAndOutdent)}
        title={$tr(messages.indentAndOutdent)}
        onClick={(e) => {
          e.stopPropagation();
          setActive(id);
        }}
      >
        <ArrowLeftRight size={16} />
      </button>
      {active === id && (
        <Dialog
          open
          busy={busy}
          title={$tr(messages.indentAndOutdent) + " — " + name}
          onCloseRequest={() => setActive(null)}
          dismissOnBackdrop
        >
          <div
            className="operation-menu embedded branch-movement-menu"
            onClick={(e) => e.stopPropagation()}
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
                key={label}
                disabled={!available(mode)}
                onClick={() =>
                  library
                    ? void performLibraryMove(id, mode)
                    : performBranchMove(id, mode)
                }
              >
                <Icon size={18} />
                {$tr(label)}
              </ActionButton>
            ))}
          </div>
        </Dialog>
      )}
    </>
  );
}
