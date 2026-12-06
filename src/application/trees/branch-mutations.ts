import { messages } from "../../shared/i18n/translations";
import { validateNodes, descendants } from "../../domain/trees/model";
import {
  resolveProperties,
  mergePropertySchemas,
} from "../../domain/properties/tree-properties";
import {
  db,
  fail,
  reply,
  ownerTree,
  readNodes,
  storeNodes,
} from "../../infrastructure/cloudflare/server";
import type { User } from "../../infrastructure/cloudflare/server";

type BranchTree = {
  id: string;
  version: number;
  data: string;
  property_schema?: string | null;
};

type DetachCommand = { version: number; nodeId: string };
type TransferCommand = DetachCommand & {
  sourceId: string;
  sourceVersion: number;
  parentId?: string | null;
};

// Both operations leave the other tree untouched when its revision no longer matches.
export async function transferBranch(
  target: BranchTree,
  actor: User,
  b: TransferCommand,
) {
  const source = await ownerTree(b.sourceId, actor);
  if (!source || source.id === target.id)
    return fail(messages.invalidSource, 403);
  if (target.version !== b.version || source.version !== b.sourceVersion)
    return fail(messages.saveAndReloadBothTrees, 409);
  const sourceState = resolveProperties(
      source,
      validateNodes(await readNodes(source)),
    ),
    destState = resolveProperties(
      target,
      validateNodes(await readNodes(target)),
    );
  const sourceNodes = sourceState.nodes,
    destNodes = destState.nodes;
  const root = sourceNodes.find((n) => n.id === b.nodeId);
  if (!root) return fail(messages.branchNotFound);
  const branchIds = descendants(sourceNodes, root.id);
  const ids = new Map(
    sourceNodes
      .filter((n) => branchIds.has(n.id))
      .map((n) => [n.id, crypto.randomUUID()]),
  );
  const branch = sourceNodes
    .filter((n) => branchIds.has(n.id))
    .map((n) => ({
      ...n,
      id: ids.get(n.id)!,
      parentId:
        n.id === root.id ? b.parentId || null : ids.get(n.parentId!)!,
      order: n.id === root.id ? destNodes.length : n.order,
    }));
  const merged = mergePropertySchemas(
    destState.propertyDefinitions,
    sourceState.propertyDefinitions,
    branch,
  );
  const next = validateNodes([...destNodes, ...merged.nodes]);
  const destStored = await storeNodes(target.id, next);
  const sourceStored = await storeNodes(
    source.id,
    sourceNodes.filter((n) => !branchIds.has(n.id)),
  );
  const marker = crypto.randomUUID();
  const now = Date.now();
  const result = await db().batch([
    db()
      .prepare(
        "UPDATE trees SET data=?,media_refs=?,property_schema=?,version=version+1,last_op=?,updated=? WHERE id=? AND version=? AND EXISTS (SELECT id FROM trees WHERE id=? AND version=? AND owner=?)",
      )
      .bind(
        destStored.data,
        destStored.mediaRefs,
        JSON.stringify(merged.propertyDefinitions),
        marker,
        now,
        target.id,
        b.version,
        source.id,
        b.sourceVersion,
        actor.id,
      ),
    db()
      .prepare(
        "UPDATE trees SET data=?,media_refs=?,property_schema=?,version=version+1,updated=? WHERE id=? AND version=? AND EXISTS (SELECT id FROM trees WHERE id=? AND last_op=?)",
      )
      .bind(
        sourceStored.data,
        sourceStored.mediaRefs,
        JSON.stringify(sourceState.propertyDefinitions),
        now,
        source.id,
        b.sourceVersion,
        target.id,
        marker,
      ),
  ]);
  if (!result[0].meta.changes) return fail(messages.saveConflict, 409);
  return reply({ id: ids.get(root.id) });
}

export async function detachBranch(target: BranchTree, b: DetachCommand) {
  if (target.version !== b.version)
    return fail(messages.treeChangedBeforeMove, 409);
  const resolved = resolveProperties(
    target,
    validateNodes(await readNodes(target)),
  );
  const nodes = resolved.nodes;
  const root = nodes.find((n) => n.id === b.nodeId);
  if (!root) return fail(messages.nodeNotFound);
  const set = descendants(nodes, root.id);
  const branch = nodes
    .filter((n) => set.has(n.id))
    .map((n) => (n.id === root.id ? { ...n, parentId: null } : n));
  const id = crypto.randomUUID();
  const now = Date.now();
  const destStored = await storeNodes(id, branch);
  const sourceStored = await storeNodes(
    target.id,
    nodes.filter((n) => !set.has(n.id)),
  );
  // The INSERT is conditional on the same revision as the source update, within one atomic batch.
  const result = await db().batch([
    db()
      .prepare(
        "INSERT INTO trees(id,owner,folder,name,type,color,visibility,pending,data,media_refs,property_schema,version,updated) SELECT ?,owner,folder,?,type,color,'private',0,?,?,?,1,? FROM trees WHERE id=? AND version=?",
      )
      .bind(
        id,
        root.name,
        destStored.data,
        destStored.mediaRefs,
        JSON.stringify(resolved.propertyDefinitions),
        now,
        target.id,
        b.version,
      ),
    db()
      .prepare(
        "UPDATE trees SET data=?,media_refs=?,property_schema=?,version=version+1,updated=? WHERE id=? AND version=?",
      )
      .bind(
        sourceStored.data,
        sourceStored.mediaRefs,
        JSON.stringify(resolved.propertyDefinitions),
        now,
        target.id,
        b.version,
      ),
  ]);
  if (!result[0].meta.changes) return fail(messages.saveConflict, 409);
  return reply({ id });
}
