"use client";
import {
  validatePropertyLevels,
} from "../../../domain/properties/property-applicability";
import {
  restoreRemovedTaskStages,
  validateTaskStages,
  type TaskStages,
} from "../../../domain/trees/task-stages";
import {
  normalizeRelationTypes,
  validateNodeRelations,
  type RelationType,
} from "../../../domain/trees/node-relations";
import {
  normalizeNodeLevels,
  validateRankedTree,
  type NodeLevel,
} from "../../../domain/trees/node-levels";
import { useState } from "react";
import { messages } from "../../../shared/i18n/translations";
import { collaboratorRole } from "../../collaboration/collaboration-ui-model";
import { draftAuditChanges, type AuditActor } from "../../../domain/trees/node-audit";
import type { Node, Tree } from "../../../domain/trees/model";
import { isMetaTree, validateMetaNodes, validateMetaProperties } from "../../../domain/meta/meta-tree";
import { validateTreeCandidate } from "../../../domain/trees/validate-tree-candidate";
import type { User } from "../../../shared/accounts/user";
import type { PropertyDefinition } from "../../../domain/properties/tree-properties";
import {
  inferDefinitions,
  projectProperties,
} from "../../../domain/properties/tree-properties";
type TreeSnapshot = Pick<
  Tree,
  "nodes" | "draftNodeAudit" | "taskStages" | "nodeLevels" | "relationTypes"
> & { propertyDefinitions: PropertyDefinition[] };
type ViewSnapshot = { restoreView: () => void; redoView: () => void };
type Snapshot = TreeSnapshot | ViewSnapshot;
const snapshot = (tree: Tree): TreeSnapshot =>
  structuredClone({
    nodes: tree.nodes,
    taskStages: tree.taskStages,
    nodeLevels: tree.nodeLevels,
    relationTypes: tree.relationTypes,
    draftNodeAudit: tree.draftNodeAudit,
    propertyDefinitions: tree.propertyDefinitions || inferDefinitions(tree.nodes),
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
  const role = user && !user.must_change && !isMetaTree(tree) ? collaboratorRole(tree) : null;
  const canEdit = owned || role === "edit" || role === "propose";
  const proposesEdits = !owned && role === "propose";
  function commit(
    nodes: Node[],
    definitions = tree?.propertyDefinitions || inferDefinitions(tree?.nodes || []),
    relationTypes = tree?.relationTypes,
    nodeLevels = tree?.nodeLevels,
  ) {
    if (!canEdit || !tree) return false;
    try {
      const {propertyDefinitions, nodes: clean} = isMetaTree(tree)
        ? validateMetaProperties(validateMetaNodes(nodes),definitions,tree.nodes,tree.propertyDefinitions)
        : validateTreeCandidate({nodes, definitions, nodeLevels, relationTypes, baseline: tree.nodes, priorDefinitions: tree.propertyDefinitions, priorNodeLevels:tree.nodeLevels, priorRelationTypes:tree.relationTypes});
      if (isMetaTree(tree)) {
        const former = new Map(tree.nodes.map((n) => [n.id, n]));
        const current = new Map(nodes.map((n) => [n.id, n]));
        const signature = (node: Node) =>
          JSON.stringify([
            node.parentId,
            node.name,
            node.kind,
            node.color,
            node.metaType,
            node.metaVisibility,
            node.description,
            node.descriptionRichText,
            node.dataTranslations,
            node.image,
            node.props,
          ]);
        for (const n of tree.nodes)
          if (n.id.startsWith("shared:")) {
            const next = current.get(n.id);
            if (!next || signature(next) !== signature(n))
              throw Error(messages.collabSharedLibraryRow);
          }
        for (const n of clean) {
          if (
            n.metaSource?.startsWith("shared:") ||
            (n.id.startsWith("shared:") && !former.has(n.id))
          )
            throw Error(messages.collabSharedLibraryRow);
          // Counts come from the server projection, not editable fields.
          // Copy operations use the existing source's real content count.
          if(n.kind==="item"){
            const source=former.get(n.id)??(n.metaSource?former.get(n.metaSource):undefined);
            n.metaNodeCount=source?source.metaNodeCount:0;
            if(former.has(n.id)) n.metaSummary=source?.metaSummary;
            else if(source?.metaSummary){
              const {metaTreeId,metaUpdated,metaVersion,metaOwnerName,...summary}=source.metaSummary;
              n.metaSummary=summary;
            }else n.metaSummary=undefined;
          }
          n.metaPermissionGiven = former.get(n.id)?.metaPermissionGiven;
          n.metaPermissionReceived = former.get(n.id)?.metaPermissionReceived;
        }
      }
      pushHistory(snapshot(tree));
      const draftNodeAudit = isMetaTree(tree)
        ? undefined
        : draftAuditChanges(
            clean,
            tree.nodes,
            tree.nodeAudit,
            tree.draftNodeAudit,
            Date.now(),
            actor,
          );
      setTree({ ...tree, nodes: clean, propertyDefinitions, relationTypes, nodeLevels, draftNodeAudit });
      setDirty(true);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }
  function commitTaskStages(input: TaskStages) {
    if (!canEdit || !tree || isMetaTree(tree)) return false;
    try {
      const taskStages = validateTaskStages(input,tree.taskStages);
      if (JSON.stringify(taskStages) === JSON.stringify(tree.taskStages)) return true;
      pushHistory(snapshot(tree));
      const nodes = restoreRemovedTaskStages(tree.nodes, tree.taskStages, taskStages);
      const draftNodeAudit = nodes.some((node, i) => tree.nodes[i] !== node)
        ? draftAuditChanges(
            nodes,
            tree.nodes,
            tree.nodeAudit,
            tree.draftNodeAudit,
            Date.now(),
            actor,
          )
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
    if (!canEdit || !tree || isMetaTree(tree)) return false;
    try {
      const nodeLevels = normalizeNodeLevels(input,tree.nodeLevels);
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
    if (!canEdit || !tree || isMetaTree(tree)) return false;
    try {
      const relationTypes = normalizeRelationTypes(input,tree.relationTypes);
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
    return commit(projectProperties(tree?.nodes || [], definitions), definitions);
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
    if (!tree || !canEdit) return;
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
    canEdit,
    proposesEdits,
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
