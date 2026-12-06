"use client";
import { useState } from "react";
import type { Node, Tree } from "../../../domain/trees/model";
import { isMetaTree, validateMetaNodes } from "../../../domain/meta/meta-tree";
import { validateNodes } from "../../../domain/trees/model";
import type { User } from "../../../infrastructure/cloudflare/server";
import type { PropertyDefinition } from "../../../domain/properties/tree-properties";
import {
  inferDefinitions,
  normalizeProperties,
  projectProperties,
  validateDefinitions,
} from "../../../domain/properties/tree-properties";
type Snapshot = { nodes: Node[]; propertyDefinitions: PropertyDefinition[] };
const snapshot = (tree: Tree): Snapshot =>
  structuredClone({
    nodes: tree.nodes,
    propertyDefinitions:
      tree.propertyDefinitions || inferDefinitions(tree.nodes),
  });
export function useTreeEditor(
  user: User | null,
  setError: (error: string) => void,
) {
  const [tree, setTree] = useState<Tree | null>(null),
    [dirty, setDirty] = useState(false),
    [past, setPast] = useState<Snapshot[]>([]),
    [future, setFuture] = useState<Snapshot[]>([]);
  const owned = !!tree && tree.owner === user?.id && !user?.must_change;
  function commit(
    nodes: Node[],
    definitions = tree?.propertyDefinitions ||
      inferDefinitions(tree?.nodes || []),
  ) {
    if (!owned || !tree) return false;
    try {
      const propertyDefinitions = validateDefinitions(definitions),
        clean = normalizeProperties(isMetaTree(tree) ? validateMetaNodes(nodes) : validateNodes(nodes), isMetaTree(tree) ? [] : propertyDefinitions);
      setPast((p) => [
        ...p.slice(
          -Math.max(
            1,
            Math.min(49, Math.floor(15000 / Math.max(1, tree.nodes.length))),
          ),
        ),
        snapshot(tree),
      ]);
      setFuture([]);
      setTree({ ...tree, nodes: clean, propertyDefinitions });
      setDirty(true);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }
  function commitSchema(definitions: PropertyDefinition[]) {
    return commit(
      projectProperties(tree?.nodes || [], definitions),
      definitions,
    );
  }
  function undo() {
    if (!tree || !past.length) return;
    setFuture((f) => [snapshot(tree), ...f]);
    setTree({ ...tree, ...past[past.length - 1] });
    setPast((p) => p.slice(0, -1));
    setDirty(true);
  }
  function redo() {
    if (!tree || !future.length) return;
    setPast((p) => [...p, snapshot(tree)]);
    setTree({ ...tree, ...future[0] });
    setFuture((f) => f.slice(1));
    setDirty(true);
  }
  return {
    tree,
    setTree,
    dirty,
    setDirty,
    past,
    setPast,
    future,
    setFuture,
    owned,
    commit,
    commitSchema,
    undo,
    redo,
  };
}
