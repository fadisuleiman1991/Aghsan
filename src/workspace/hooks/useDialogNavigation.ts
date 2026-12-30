"use client";
import { useRef, useState } from "react";
import type { SetStateAction } from "react";
import type { CardOperationContext } from "../../features/tree-editor/card-action-fit";
export type NodeOperationEntry = "edit" | "delete" | "details";
type Location = {
  modal: string | null;
  modalInstance?: number;
  ops: string | null;
  cardOperation?: CardOperationContext;
  operationEntry?: NodeOperationEntry;
  restore?: (result?: string) => void;
};
type State = Location & { parents: Location[] };
const empty: State = { modal: null, ops: null, parents: [] };
/** Child cancellation returns to its caller; completion/root navigation clears history. */
export function useDialogNavigation() {
  const [state, setState] = useState<State>(empty);
  const current = useRef(state);
  const sequence = useRef(0);
  const update = (next: State) => {
    current.current = next;
    setState(next);
  };
  const setModal = (value: SetStateAction<string | null>) => {
    const old = current.current;
    const modal = typeof value === "function" ? value(old.modal) : value;
    if (modal === old.modal && modal !== null) return;
    update({ ...empty, modal, modalInstance: ++sequence.current });
  };
  const setOps = (value: SetStateAction<string | null>) => {
    const old = current.current;
    const ops = typeof value === "function" ? value(old.ops) : value;
    if (ops === old.ops && !old.cardOperation) return;
    update(
      ops
        ? { ...empty, ops }
        : { ...old, ops: null, cardOperation: undefined, operationEntry: undefined },
    );
  };
  const openNodeOperation = (ops: string, operationEntry: NodeOperationEntry) =>
    update({ ...empty, ops, operationEntry });
  const openCardOperations = (ops: string, cardOperation: CardOperationContext) =>
    update({ ...empty, ops, cardOperation });
  const openChildModal = (modal: string, restore?: Location["restore"], allowSame = false) => {
    const old = current.current;
    if (old.modal === modal && !allowSame) return;
    const parents =
      old.modal || old.ops
        ? [
            ...old.parents,
            {
              modal: old.modal,
              modalInstance: old.modalInstance,
              ops: old.ops,
              cardOperation: old.cardOperation,
              operationEntry: old.operationEntry,
              restore,
            },
          ]
        : old.parents;
    update({ modal, modalInstance: ++sequence.current, ops: null, parents });
  };
  const returnToParent = (result?: string) => {
    const old = current.current,
      parent = old.parents.at(-1);
    update(
      parent
        ? {
            modal: parent.modal,
            modalInstance: parent.modalInstance,
            ops: parent.ops,
            cardOperation: parent.cardOperation,
            operationEntry: parent.operationEntry,
            parents: old.parents.slice(0, -1),
          }
        : empty,
    );
    parent?.restore?.(result);
  };
  return {
    dialogDepth: state.parents.length,
    modal: state.modal,
    modalInstance: state.modalInstance,
    ops: state.ops,
    cardOperation: state.cardOperation,
    openCardOperations,
    operationEntry: state.operationEntry,
    openNodeOperation,
    setModal,
    setOps,
    openChildModal,
    closeModal: () => returnToParent(),
    returnToParent,
  };
}
