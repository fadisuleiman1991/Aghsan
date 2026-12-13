import { readTaskStages } from "../../domain/trees/task-stages";
import { attachNodeAudit, separateNodeAudit, stampNodeAudit } from "../../domain/trees/node-audit";
import { readAuditActor } from "../../infrastructure/cloudflare/audit-actor";
import { resolveProperties } from "../../domain/properties/tree-properties";
import { config, db, hex, readAuditedNodes, readNodeLevels, readRelationTypes, storeNodes } from "../../infrastructure/cloudflare/server";
import { normalizeRelationTypes, validateNodeRelations } from "../../domain/trees/node-relations";
import { normalizeNodeLevels, validateRankedTree } from "../../domain/trees/node-levels";
import { validateNodes } from "../../domain/trees/model";

const DAY = 86400000;
const PREFIX = "backups/v1/";
const bucket = () => config().BUCKET as R2Bucket;
const key = (id: string) => {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw Error("Invalid backup ID");
  return PREFIX + id + "/";
};
const checksum = async (text: string | ArrayBuffer) =>
  hex(
    await crypto.subtle.digest(
      "SHA-256",
      typeof text === "string" ? new TextEncoder().encode(text) : text,
    ),
  );
type Entry = {
  id: string;
  name: string;
  owner: string;
  nodes: number;
  file: string;
  sha256: string;
};
type MediaEntry = {
  filename?: string;
  id: string;
  mime: string;
  owner: string;
  file: string;
  sha256: string;
};
export type Manifest = {
  format: "aghsan-backup";
  version: 1;
  id: string;
  created: number;
  trees: Entry[];
  media: MediaEntry[];
  metadata: {
    users: any[];
    folders: any[];
    types: any[];
    sharedPlacements?: any[];
    preferences?: any[];
  };
};

async function lock() {
  const token = crypto.randomUUID(),
    now = Date.now();
  const result = await db()
    .prepare(
      "INSERT INTO maintenance_locks(id,token,expires) VALUES ('backups',?,?) ON CONFLICT(id) DO UPDATE SET token=excluded.token,expires=excluded.expires WHERE maintenance_locks.expires<?",
    )
    .bind(token, now + 15 * 60000, now)
    .run();
  if (!result.meta.changes)
    throw Error("Backup maintenance is already running");
  return token;
}
async function renew(token: string) {
  const now = Date.now();
  const result = await db()
    .prepare(
      "UPDATE maintenance_locks SET expires=? WHERE id='backups' AND token=? AND expires>?",
    )
    .bind(now + 15 * 60000, token, now)
    .run();
  if (!result.meta.changes)
    throw Error("Backup lease expired; retry maintenance");
}
async function release(token: string) {
  await db()
    .prepare("DELETE FROM maintenance_locks WHERE id='backups' AND token=?")
    .bind(token)
    .run();
}
async function jsonFile(path: string, value: unknown) {
  const text = JSON.stringify(value),
    hash = await checksum(text);
  await bucket().put(path, text, {
    httpMetadata: { contentType: "application/json" },
  });
  const saved = await bucket().get(path);
  if (!saved || (await checksum(await saved.text())) !== hash)
    throw Error("Backup verification failed");
  return hash;
}
export async function listBackups() {
  const manifests: Manifest[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket().list({ prefix: PREFIX, cursor });
    for (const o of page.objects) {
      if (o.key.endsWith("/manifest.json")) {
        const f = await bucket().get(o.key);
        if (f) {
          const m = await f.json<Manifest>();
          if (m.format === "aghsan-backup" && m.version === 1)
            manifests.push(m);
        }
      }
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return manifests.sort((a, b) => b.created - a.created);
}
export async function getBackup(id: string) {
  const f = await bucket().get(key(id) + "manifest.json");
  if (!f) throw Error("Backup not found");
  const m = await f.json<Manifest>();
  if (m.format !== "aghsan-backup" || m.version !== 1 || m.id !== id)
    throw Error("Unsupported backup");
  return m;
}
export const backupSummary = (m: Manifest) => ({
  id: m.id,
  created: m.created,
  trees: m.trees.map(({ id, name, nodes }) => ({ id, name, nodes })),
  media: m.media.length,
  users: m.metadata.users.length,
});
async function createUnlocked(token: string) {
  const id = crypto.randomUUID(),
    created = Date.now(),
    prefix = key(id);
  // One transactional D1 batch fixes metadata and all active immutable revision pointers.
  const rows = await db().batch<any>(
    [
      "users",
      "folders",
      "tree_types",
      "trees",
      "media",
      "shared_tree_placements",
      "user_preferences",
    ].map((table) => db().prepare("SELECT * FROM " + table)),
  );
  const [users, folders, types, trees, media, sharedPlacements, preferences] =
    rows.map((r) => r.results);
  const manifest: Manifest = {
    format: "aghsan-backup",
    version: 1,
    id,
    created,
    trees: [],
    media: [],
    metadata: { users, folders, types, sharedPlacements, preferences },
  };
  for (const t of trees) {
    await renew(token);
    const { nodes: content, nodeAudit } = separateNodeAudit(await readAuditedNodes(t));
    const nodes = validateNodes(content);
    const file = prefix + "trees/" + t.id + ".json";
    const sha256 = await jsonFile(file, { ...t, nodes: attachNodeAudit(nodes, nodeAudit), nodeLevels: await readNodeLevels(t), relationTypes: await readRelationTypes(t), data: undefined });
    manifest.trees.push({
      id: t.id,
      name: t.name,
      owner: t.owner,
      nodes: nodes.length,
      file,
      sha256,
    });
  }
  for (const m of media) {
    await renew(token);
    const source = await bucket().get(m.id);
    if (!source)
      throw Error("A source image is missing; backup was not completed");
    const bytes = await source.arrayBuffer(),
      sha256 = await checksum(bytes),
      file = prefix + "media/" + m.id;
    await bucket().put(file, bytes, { httpMetadata: { contentType: m.mime } });
    const copy = await bucket().get(file);
    if (!copy || (await checksum(await copy.arrayBuffer())) !== sha256)
      throw Error("Image backup verification failed");
    manifest.media.push({ ...m, file, sha256, filename: source.customMetadata?.filename });
  }
  await renew(token);
  // Manifest is the commit marker. Incomplete runs never appear in the restore list.
  await jsonFile(prefix + "manifest.json", manifest);
  return manifest;
}
export async function createBackup() {
  const token = await lock();
  try {
    return await createUnlocked(token);
  } finally {
    await release(token);
  }
}
export async function maintenance() {
  const token = await lock();
  try {
    const backup = await createUnlocked(token);
    // The NOT EXISTS check is evaluated with deletion; an active pointer is never removed.
    await renew(token);
    const result = await db()
      .prepare(
        "DELETE FROM tree_chunks WHERE created<? AND NOT EXISTS (SELECT 1 FROM trees WHERE trees.id=tree_chunks.tree_id AND (trees.data='@chunks:'||tree_chunks.revision OR (tree_chunks.revision IN ('audit:'||substr(trees.data,9), 'levels:'||substr(trees.data,9), 'relations:'||substr(trees.data,9)) AND trees.data LIKE '@chunks:%')))",
      )
      .bind(backup.created - DAY)
      .run();
    const backups = await listBackups();
    let removed = 0;
    // Keep at least fourteen complete recovery points AND every point younger than fourteen days.
    for (const old of backups.slice(14)) {
      if (old.created >= backup.created - 14 * DAY) continue;
      await renew(token);
      const prefix = key(old.id);
      await bucket().delete(prefix + "manifest.json");
      let cursor: string | undefined;
      do {
        const page = await bucket().list({ prefix, cursor });
        const files = page.objects
          .map((o) => o.key)
          .filter((k) => !k.endsWith("/manifest.json"));
        if (files.length) await bucket().delete(files);
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
      await bucket().delete(prefix + "manifest.json");
      removed++;
    }
    return {
      backup: backupSummary(backup),
      removedChunks: result.meta.changes,
      removedBackups: removed,
    };
  } finally {
    await release(token);
  }
}

export async function inspectTreeBackup(backupId: string, treeId: string) {
  const m = await getBackup(backupId),
    entry = m.trees.find((t) => t.id === treeId);
  if (!entry) throw Error("Tree not found in backup");
  if (entry.file !== key(backupId) + "trees/" + treeId + ".json")
    throw Error("Invalid backup path");
  const f = await bucket().get(entry.file);
  if (!f) throw Error("Backup content missing");
  const text = await f.text();
  if ((await checksum(text)) !== entry.sha256)
    throw Error("Backup checksum mismatch");
  const tree = JSON.parse(text);
  Object.assign(tree, resolveProperties(tree, validateNodes(tree.nodes)));
  validateRankedTree(tree.nodes, normalizeNodeLevels(tree.nodeLevels));
  validateNodeRelations(tree.nodes, normalizeRelationTypes(tree.relationTypes));
  return { manifest: m, tree };
}
// Restore is additive: never overwrite current trees, users, passwords or permissions.
export async function restoreTree(
  backupId: string,
  treeId: string,
  owner: string,
) {
  const token = await lock();
  try {
    const { manifest, tree } = await inspectTreeBackup(backupId, treeId);
    const ids = new Map<string, string>();
    for (const n of tree.nodes) {
      const old = n.image?.match(/^\/api\/media\?id=([a-f0-9-]{36})$/)?.[1];
      if (!old || ids.has(old)) continue;
      const m = manifest.media.find((x) => x.id === old);
      if (!m || m.file !== key(backupId) + "media/" + old)
        throw Error("Backup image missing");
      const f = await bucket().get(m.file);
      if (!f) throw Error("Backup image missing");
      const bytes = await f.arrayBuffer();
      if ((await checksum(bytes)) !== m.sha256)
        throw Error("Image checksum mismatch");
      const id = crypto.randomUUID();
      await bucket().put(id, bytes, {
        httpMetadata: { contentType: m.mime },
        ...(m.filename ? { customMetadata: { filename: m.filename } } : {}),
      });
      await db()
        .prepare("INSERT INTO media(id,owner,mime) VALUES (?,?,?)")
        .bind(id, owner, m.mime)
        .run();
      ids.set(old, id);
    }
    const nodes = tree.nodes.map((n: any) => ({
      ...n,
      image: ids.has(n.image?.slice(14))
        ? "/api/media?id=" + ids.get(n.image.slice(14))
        : n.image,
    }));
    const id = crypto.randomUUID(),
      stored = await storeNodes(id, stampNodeAudit(nodes, [], {}, Date.now(), await readAuditActor(owner)), normalizeNodeLevels(tree.nodeLevels), normalizeRelationTypes(tree.relationTypes));
    // Missing custom types fall back to content; never mutate somebody else's type or folder.
    const custom = await db()
      .prepare("SELECT id FROM tree_types WHERE id=? AND owner=?")
      .bind(tree.type, owner)
      .first();
    const type =
      ["tasks", "content", "properties", "knowledge", "quiz"].includes(tree.type) ||
      custom
        ? tree.type
        : "content";
    await db()
      .prepare(
        "INSERT INTO trees(id,owner,folder,name,type,color,visibility,pending,data,version,last_op,media_refs,property_schema,task_stages,archived,updated) VALUES (?,?,NULL,?,?,?,'private',0,?,1,NULL,?,?,?,?,?)",
      )
      .bind(
        id,
        owner,
        tree.name + " (restored)",
        type,
        /^#[0-9a-f]{6}$/i.test(tree.color || "") ? tree.color : null,
        stored.data,
        stored.mediaRefs,
        JSON.stringify(tree.propertyDefinitions),
        JSON.stringify(readTaskStages(tree.task_stages) ?? null),
        tree.archived === 1 ? 1 : 0,
        Date.now(),
      )
      .run();
    return { id, name: tree.name, nodes: nodes.length };
  } finally {
    await release(token);
  }
}
