"use client";
import { keyboardPopoverProps } from "../../../../shared/ui/KeyboardPopover";
import { messages } from "../../../../shared/i18n/translations";
import { useRef, useState } from "react";
import { Popover } from "radix-ui";
import { ArrowLeftRight, IndentIncrease, IndentDecrease } from "lucide-react";
import { useWorkspace,type WorkspaceController } from "../../../../workspace/context";
import ActionButton from "../../../../shared/ui/ActionButton";
import { branchMove } from "../../../../domain/trees/node-movement";
import { libraryNodes, validateLibraryMovement } from "../../../../domain/library/library-movement";
import type { BranchMove } from "../../../../domain/trees/node-movement";
type RestrictedMovement = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  available: (mode: "indent" | "outdent") => boolean;
  perform: (mode: "indent" | "outdent") => void | Promise<void>;
};
/** The top-level library command may only target a tree already in the
 * current account library and eligible for the same row movement model. */
export function currentLibraryTreeMovementAvailable(w:WorkspaceController){
  return !!w.tree&&!!w.user&&!w.user.must_change&&!!w.trees?.some(item=>item.id===w.tree?.id&&(item.owner===w.user?.id||item.visibility==="public"));
}

/** Restricted callers reuse the exact ordinary trigger and menu, without
 * inheriting generic tree mutation rights or adaptation of other nodes. */
export default function BranchMovement({id,library=false,restricted,labeled=false,embedded=false,onComplete}:{id:string;library?:boolean;restricted?:RestrictedMovement;labeled?:boolean;embedded?:boolean;onComplete?:()=>void}) {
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
  // A dialog shortcut reuses the movement menu but owns only its transient
  // popup state, so closing the dialog cannot leave a row popup open.
  const [dialogOpen,setDialogOpen]=useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const active = library ? libraryMovement : movementNode,
    setActive = library ? setLibraryMovement : setMovementNode;
  const available = (mode: BranchMove) => {
    if (restricted) return !restricted.busy && (mode==="indent"||mode==="outdent") && restricted.available(mode);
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
    [!adapt && !restricted ? "indentOnly" : "indent", library?messages.libraryIndent:messages.indent, IndentIncrease],
    [adapt && !restricted ? "outdentMerge" : "outdent", library?messages.libraryOutdent:messages.outdent, IndentDecrease],
  ];
  const movementChoices=()=><>
            {!restricted && <label className="check-label">
              <input
                type="checkbox"
                checked={adapt}
                disabled={busy}
                onChange={(e) => setAdapt(e.target.checked)}
              />
              {$tr(messages.adaptChildOrSiblingNodes)}
            </label>}
            {choices.map(([mode, label, Icon]) => (
              <ActionButton
                key={mode}
                disabled={!available(mode)}
                onClick={() => {
                  if (restricted) {
                    if ((mode==="indent"||mode==="outdent") && available(mode)) {
                      restricted.onOpenChange(false);
                      void restricted.perform(mode);
                    }
                    return;
                  }
                  if(!available(mode))return;
                  if(labeled)setDialogOpen(false);
                  return library ? void Promise.resolve(performLibraryMove(id,mode)).then(success=>{if(success)onComplete?.();}) : performBranchMove(id, mode);
                }}
              >
                <Icon size={18} />
                {$tr(label)}
              </ActionButton>
            ))}
  </>;
  if(embedded)return <div className="operation-menu embedded">{movementChoices()}</div>;
  return (
    <Popover.Root
      open={restricted ? restricted.open : labeled ? dialogOpen : active === id}
      onOpenChange={(open) => {
        if (restricted) { restricted.onOpenChange(open); return; }
        if(labeled){setDialogOpen(open);return;}
        if (open) setActive(id);
        else if (active === id) setActive(null);
      }}
    >
      <Popover.Trigger
        ref={trigger}
        type="button"
        className={(labeled?"button":"icon-button")+" branch-movement-trigger"}
        disabled={restricted ? restricted.busy || !choices.some(([mode])=>available(mode)) : library ? !user || !!user.must_change || busy : !owned || busy}
        aria-label={$tr(library?messages.libraryIndentAndOutdent:messages.indentAndOutdent)}
        title={$tr(library?messages.libraryIndentAndOutdent:messages.indentAndOutdent)}
        onClick={(event) => event.stopPropagation()}
      >
        {labeled?<><ArrowLeftRight size={16}/><span>{$tr(library?messages.libraryIndentAndOutdent:messages.indentAndOutdent)}</span></>:<ArrowLeftRight size={16}/>}
      </Popover.Trigger>
      {(restricted ? restricted.open : labeled ? dialogOpen : active === id) && (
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
            aria-label={$tr(library?messages.libraryIndentAndOutdent:messages.indentAndOutdent)}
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
            {movementChoices()}
          </Popover.Content>
        </Popover.Portal>
      )}
    </Popover.Root>
  );
}
