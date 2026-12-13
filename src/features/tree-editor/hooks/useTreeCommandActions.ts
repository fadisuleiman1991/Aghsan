"use client";
import { useWorkspace } from "../../../workspace/context";

/** Keep editing permissions, current scope and availability identical in both toolbars. */
export function useTreeCommandActions() {
  const { owned, busy, dirty, past, future, save, undo, redo, addNode, scope, layoutHistory } = useWorkspace();
  return {
    add: { disabled: !owned || busy, run: () => addNode(scope) },
    save: { disabled: layoutHistory ? busy || !layoutHistory.canSave : !owned || busy || !dirty, run: layoutHistory?.save ?? save },
    undo: { disabled: layoutHistory ? busy || !layoutHistory.canUndo : !owned || busy || !past?.length, run: layoutHistory?.undo ?? undo },
    redo: { disabled: layoutHistory ? busy || !layoutHistory.canRedo : !owned || busy || !future?.length, run: layoutHistory?.redo ?? redo },
  };
}
