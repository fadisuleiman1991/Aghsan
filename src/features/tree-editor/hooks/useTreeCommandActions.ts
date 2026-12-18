"use client";
import { useWorkspace } from "../../../workspace/context";
import { runViewChoice } from "../view-choice";

export function useTreeViewCommand() {
  const { view, setView, toggleCardFace } = useWorkspace();
  return (choice: typeof view) => runViewChoice(view, choice, setView, toggleCardFace);
}

/** Keep editing permissions, current scope and availability identical in both toolbars. */
export function useTreeCommandActions() {
  const { canEdit, busy, dirty, past, future, save, undo, redo, addNode, scope, layoutHistory } =
    useWorkspace();
  return {
    add: { disabled: !canEdit || busy, run: () => addNode(scope) },
    save: {
      disabled: layoutHistory ? busy || !layoutHistory.canSave : !canEdit || busy || !dirty,
      run: layoutHistory?.save ?? save,
    },
    undo: {
      disabled: layoutHistory ? busy || !layoutHistory.canUndo : !canEdit || busy || !past?.length,
      run: layoutHistory?.undo ?? undo,
    },
    redo: {
      disabled: layoutHistory
        ? busy || !layoutHistory.canRedo
        : !canEdit || busy || !future?.length,
      run: layoutHistory?.redo ?? redo,
    },
  };
}
