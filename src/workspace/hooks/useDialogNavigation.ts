"use client";
import { useRef, useState } from "react";
import type { SetStateAction } from "react";
type Location = {
  modal: string | null;
  ops: string | null;
  restore?: (result?: string) => void;
};
type State = Location & { parents: Location[] };
const empty: State = { modal: null, ops: null, parents: [] };
/** Child cancellation returns to its caller; completion/root navigation clears history. */
export function useDialogNavigation() {
  const [state, setState] = useState<State>(empty);
  const current = useRef(state);
  const update = (next: State) => {
    current.current = next;
    setState(next);
  };
  const setModal = (value: SetStateAction<string | null>) => {
    const old = current.current;
    const modal = typeof value === "function" ? value(old.modal) : value;
    if (modal === old.modal && modal !== null) return;
    update({ ...empty, modal });
  };
  const setOps = (value: SetStateAction<string | null>) => {
    const old = current.current;
    const ops = typeof value === "function" ? value(old.ops) : value;
    if (ops === old.ops) return;
    update(ops ? { ...empty, ops } : { ...old, ops: null });
  };
  const openChildModal = (modal: string, restore?: Location["restore"], allowSame = false) => {
    const old = current.current;
    if (old.modal === modal && !allowSame) return;
    const parents =
      old.modal || old.ops
        ? [...old.parents, { modal: old.modal, ops: old.ops, restore }]
        : old.parents;
    update({ modal, ops: null, parents });
  };
  const returnToParent = (result?: string) => {
    const old = current.current,
      parent = old.parents.at(-1);
    update(
      parent
        ? {
            modal: parent.modal,
            ops: parent.ops,
            parents: old.parents.slice(0, -1),
          }
        : empty,
    );
    parent?.restore?.(result);
  };
  return {
    dialogDepth:state.parents.length,
    modal: state.modal,
    ops: state.ops,
    setModal,
    setOps,
    openChildModal,
    closeModal: () => returnToParent(),
    returnToParent,
  };
}
