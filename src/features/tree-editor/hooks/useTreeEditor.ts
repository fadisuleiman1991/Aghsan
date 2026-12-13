"use client";
import { validatePropertyLevels, validateRequiredPropertyChanges } from "../../../domain/properties/property-applicability";
import { restoreRemovedTaskStages, validateTaskStages, type TaskStages } from "../../../domain/trees/task-stages";
import { normalizeRelationTypes, validateNodeRelations, type RelationType } from "../../../domain/trees/node-relations";
import { normalizeNodeLevels, validateRankedTree, type NodeLevel } from "../../../domain/trees/node-levels";
import { useState } from "react";
import { draftAuditChanges, type AuditActor } from "../../../domain/trees/node-audit";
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
type TreeSnapshot = Pick<Tree, "nodes" | "draftNodeAudit" | "taskStages" | "nodeLevels" | "relationTypes"> & { propertyDefinitions: PropertyDefinition[] };
type ViewSnapshot = { restoreView: () => void; redoView: () => void };
type Snapshot = TreeSnapshot | ViewSnapshot;
const snapshot = (tree: Tree): TreeSnapshot =>
  structuredClone({
    nodes: tree.nodes,
    taskStages: tree.taskStages,
    nodeLevels: tree.nodeLevels,
    relationTypes: tree.relationTypes,
    draftNodeAudit: tree.draftNodeAudit,
    propertyDefinitions:
      tree.propertyDefinitions || inferDefinitions(tree.nodes),
  });
export function useTreeEditor(
  user: User | null,
  setError: (error: string) => void,
  actor?: AuditActor,
  initialTree?: () => Tree,
) {
  const [tree, setTree] = useState<Tree | null>(() => initialTree?.() ?? null),
    [dirty, setDirty] = useState(false),
    [past, setPast] = useState<Snapshot[]>([]),
    [future, setFuture] = useState<Snapshot[]>([]);
  const owned = !!tree && tree.owner === user?.id && !user?.must_change;
  function commit(
    nodes: Node[],
    definitions = tree?.propertyDefinitions ||
      inferDefinitions(tree?.nodes || []),
    relationTypes = tree?.relationTypes,
  ) {
    if (!owned || !tree) return false;
    try {
      const propertyDefinitions = validateDefinitions(definitions),
        clean = normalizeProperties(isMetaTree(tree) ? validateMetaNodes(nodes) : validateNodes(nodes), isMetaTree(tree) ? [] : propertyDefinitions);
      if (!isMetaTree(tree)) {
        validateRankedTree(clean, tree.nodeLevels);
        validateNodeRelations(clean, relationTypes);
        validatePropertyLevels(propertyDefinitions, tree.nodeLevels);
        validateRequiredPropertyChanges(clean, tree.nodes, propertyDefinitions);
      }
      pushHistory(snapshot(tree));
      const draftNodeAudit = isMetaTree(tree) ? undefined
        : draftAuditChanges(clean, tree.nodes, tree.nodeAudit, tree.draftNodeAudit, Date.now(), actor);
      setTree({ ...tree, nodes: clean, propertyDefinitions, relationTypes, draftNodeAudit });
      setDirty(true);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }
  function commitTaskStages(input: TaskStages) {
    if (!owned || !tree || isMetaTree(tree)) return false;
    try {
      const taskStages = validateTaskStages(input);
      if (JSON.stringify(taskStages) === JSON.stringify(tree.taskStages)) return true;
      pushHistory(snapshot(tree));
      const nodes = restoreRemovedTaskStages(tree.nodes, tree.taskStages, taskStages);
      const draftNodeAudit = nodes.some((node, i) => tree.nodes[i] !== node)
        ? draftAuditChanges(nodes, tree.nodes, tree.nodeAudit, tree.draftNodeAudit, Date.now(), actor)
        : tree.draftNodeAudit;
      setTree({ ...tree, nodes, taskStages, draftNodeAudit });
      setDirty(true);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }
  function commitNodeLevels(input: NodeLevel[]) {
    if (!owned || !tree || isMetaTree(tree)) return false;
    try {
      const nodeLevels = normalizeNodeLevels(input);
      validateRankedTree(tree.nodes, nodeLevels);
      validatePropertyLevels(tree.propertyDefinitions ?? [], nodeLevels);
      if (JSON.stringify(nodeLevels) === JSON.stringify(tree.nodeLevels)) return true;
      pushHistory(snapshot(tree));
      setTree({ ...tree, nodeLevels });
      setDirty(true);
      return true;
    } catch (error) {
      setError((error as Error).message);
      return false;
    }
  }
  function commitRelationTypes(input: RelationType[]) {
    if (!owned || !tree || isMetaTree(tree)) return false;
    try {
      const relationTypes = normalizeRelationTypes(input);
      validateNodeRelations(tree.nodes, relationTypes);
      if (JSON.stringify(relationTypes) === JSON.stringify(tree.relationTypes)) return true;
      pushHistory(snapshot(tree));
      setTree({ ...tree, relationTypes });
      setDirty(true);
      return true;
    } catch (error) {
      setError((error as Error).message);
      return false;
    }
  }
  function commitSchema(definitions: PropertyDefinition[]) {
    return commit(
      projectProperties(tree?.nodes || [], definitions),
      definitions,
    );
  }
  function pushHistory(entry: Snapshot) {
    if (!tree) return;
    setPast((p) => [
      ...p.slice(-Math.max(1, Math.min(49, Math.floor(15000 / Math.max(1, tree.nodes.length))))),
      entry,
    ]);
    setFuture([]);
  }
  function recordViewChange(restoreView: () => void, redoView: () => void) {
    if (!tree || !owned) return;
    redoView();
    pushHistory({ restoreView, redoView });
  }
  function undo() {
    if (!tree || !past.length) return;
    const entry = past[past.length - 1];
    if ("restoreView" in entry) {
      entry.restoreView();
      setFuture((f) => [entry, ...f]);
    } else {
      setFuture((f) => [snapshot(tree), ...f]);
      setTree({ ...tree, ...entry });
      setDirty(true);
    }
    setPast((p) => p.slice(0, -1));
  }
  function redo() {
    if (!tree || !future.length) return;
    const entry = future[0];
    if ("redoView" in entry) {
      entry.redoView();
      setPast((p) => [...p, entry]);
    } else {
      setPast((p) => [...p, snapshot(tree)]);
      setTree({ ...tree, ...entry });
      setDirty(true);
    }
    setFuture((f) => f.slice(1));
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
    commitTaskStages,
    commitNodeLevels,
    commitRelationTypes,
    recordViewChange,
    undo,
    redo,
  };
}
