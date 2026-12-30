"use client";
import { useWorkspace } from "../../../workspace/context";
import { runViewChoice } from "../view-choice";

export function useTreeViewCommand() {
  const { view, setView, toggleCardFace } = useWorkspace();
  return (choice: typeof view) => runViewChoice(view, choice, setView, toggleCardFace);
}

/** The global desktop and mobile entry open the existing contextual node menu
 * for the active node or checked selection, never an unrelated fallback node. */
export function useCurrentNodeOperations(){
  const {tree,selected,multiIds,busy,setOps}=useWorkspace();
  const target=tree?.nodes.find(node=>node.id===selected)??tree?.nodes.find(node=>multiIds?.has(node.id));
  return {disabled:!target||busy,run:()=>{if(target&&!busy)setOps(target.id);}};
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
