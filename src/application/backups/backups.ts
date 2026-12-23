import { normalizeExamPlan } from "../../domain/trees/quiz-exam-plan";
import { readTaskStages } from "../../domain/trees/task-stages";
import { attachNodeAudit, separateNodeAudit, stampNodeAudit } from "../../domain/trees/node-audit";
import { readAuditActor } from "../../infrastructure/cloudflare/audit-actor";
import { resolveProperties } from "../../domain/properties/tree-properties";
import {
  config,
  db,
  hex,
  readAuditedNodes,
  readNodeLevels,
  readRelationTypes,
  readExamPlan,
  storeNodes,
} from "../../infrastructure/cloudflare/server";
import { normalizeRelationTypes, validateNodeRelations } from "../../domain/trees/node-relations";
import { normalizeNodeLevels, validateRankedTree } from "../../domain/trees/node-levels";
import { validateNodes } from "../../domain/trees/model";

const DAY = 86400000;
const PREFIX = "backups/v1/";
// Only internal media URLs usable by the restore path are copied.
const backupMediaId = (url?: string) => url?.match(/^\/api\/media\?id=([a-f0-9-]{36})$/)?.[1];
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
  nodes: number;
  file: string;
  sha256: string;
};
type MediaEntry = {
  filename?: string;
  id: string;
  mime: string;
  file: string;
  sha256: string;
};
type SnapshotTreeRow = {
  id: string;
  name: string;
  type: string;
  data: string;
  color: string | null;
  property_schema: string | null;
  task_stages: string | null;
  archived: number;
};
type SnapshotMediaRow = Pick<MediaEntry, "id" | "mime">;
export type Manifest = {
  format: "aghsan-backup";
  version: 1 | 2;
  id: string;
  created: number;
  trees: Entry[];
  media: MediaEntry[];
};

// v1 manifests include legacy account metadata. Keep it on disk for existing
// retention, but never pass it to the application, not even during v1 restores.
function readManifest(value: unknown): Manifest | undefined {
  const m = value as Manifest | null;
  if (
    !m ||
    m.format !== "aghsan-backup" ||
    (m.version !== 1 && m.version !== 2) ||
    typeof m.id !== "string" ||
    !/^[a-f0-9-]{36}$/.test(m.id) ||
    !Number.isFinite(m.created) ||
    !Array.isArray(m.trees) ||
    !Array.isArray(m.media)
  )
    return;
  return {
    format: m.format,
    version: m.version,
    id: m.id,
    created: m.created,
    trees: m.trees.map(({ id, name, nodes, file, sha256 }) => ({ id, name, nodes, file, sha256 })),
    media: m.media.map(({ id, mime, filename, file, sha256 }) => ({
      id,
      mime,
      filename,
      file,
      sha256,
    })),
  };
}

async function lock() {
  const token = crypto.randomUUID(),
    now = Date.now();
  const result = await db()
    .prepare(
      "INSERT INTO maintenance_locks(id,token,expires) VALUES ('backups',?,?) ON CONFLICT(id) DO UPDATE SET token=excluded.token,expires=excluded.expires WHERE maintenance_locks.expires<?",
    )
    .bind(token, now + 15 * 60000, now)
    .run();
  if (!result.meta.changes) throw Error("Backup maintenance is already running");
  return token;
}
async function renew(token: string) {
  const now = Date.now();
  const result = await db()
    .prepare("UPDATE maintenance_locks SET expires=? WHERE id='backups' AND token=? AND expires>?")
    .bind(now + 15 * 60000, token, now)
    .run();
  if (!result.meta.changes) throw Error("Backup lease expired; retry maintenance");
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
          const m = readManifest(await f.json());
          if (m && o.key === key(m.id) + "manifest.json") manifests.push(m);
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
  const m = readManifest(await f.json());
  if (!m || m.id !== id) throw Error("Unsupported backup");
  return m;
}
export const backupSummary = (m: Manifest) => ({
  id: m.id,
  created: m.created,
  trees: m.trees.map(({ id, name, nodes }) => ({ id, name, nodes })),
  media: m.media.length,
});
async function createUnlocked(token: string) {
  const id = crypto.randomUUID(),
    created = Date.now(),
    prefix = key(id);
  // Snapshot only the immutable tree revision pointers and the allowlisted
  // fields required by tree restore. Never read accounts or preferences.
  const [treeRows, mediaRows] = await db().batch<SnapshotTreeRow | SnapshotMediaRow>([
    db().prepare("SELECT id,name,type,data,color,property_schema,task_stages,archived FROM trees"),
    db().prepare("SELECT id,mime FROM media"),
  ]);
  const trees = treeRows.results as SnapshotTreeRow[];
  const media = new Map(
    (mediaRows.results as SnapshotMediaRow[]).map((entry) => [entry.id, entry]),
  );
  const referencedMedia = new Set<string>();
  const manifest: Manifest = {
    format: "aghsan-backup",
    version: 2,
    id,
    created,
    trees: [],
    media: [],
  };
  for (const t of trees) {
    await renew(token);
    const { nodes: content, nodeAudit } = separateNodeAudit(await readAuditedNodes(t));
    const nodes = validateNodes(content);
    for (const node of nodes) {
      const mediaId = backupMediaId(node.image);
      if (mediaId) referencedMedia.add(mediaId);
    }
    const file = prefix + "trees/" + t.id + ".json";
    const sha256 = await jsonFile(file, {
      id: t.id,
      name: t.name,
      type: t.type,
      color: t.color,
      property_schema: t.property_schema,
      task_stages: t.task_stages,
      archived: t.archived,
      nodes: attachNodeAudit(nodes, nodeAudit),
      nodeLevels: await readNodeLevels(t),
      relationTypes: await readRelationTypes(t),
      examPlan: await readExamPlan(t),
    });
    manifest.trees.push({ id: t.id, name: t.name, nodes: nodes.length, file, sha256 });
  }
  for (const mediaId of referencedMedia) {
    const m = media.get(mediaId);
    if (!m) throw Error("A referenced image is missing; backup was not completed");
    await renew(token);
    const source = await bucket().get(m.id);
    if (!source) throw Error("A source image is missing; backup was not completed");
    const bytes = await source.arrayBuffer(),
      sha256 = await checksum(bytes),
      file = prefix + "media/" + m.id;
    await bucket().put(file, bytes, { httpMetadata: { contentType: m.mime } });
    const copy = await bucket().get(file);
    if (!copy || (await checksum(await copy.arrayBuffer())) !== sha256)
      throw Error("Image backup verification failed");
    manifest.media.push({
      id: m.id,
      mime: m.mime,
      file,
      sha256,
      filename: source.customMetadata?.filename,
    });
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
        "DELETE FROM tree_chunks WHERE created<? AND NOT EXISTS (SELECT 1 FROM trees WHERE trees.id=tree_chunks.tree_id AND (trees.data='@chunks:'||tree_chunks.revision OR (tree_chunks.revision IN ('audit:'||substr(trees.data,9), 'levels:'||substr(trees.data,9), 'relations:'||substr(trees.data,9), 'exam:'||substr(trees.data,9)) AND trees.data LIKE '@chunks:%')))",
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
        const files = page.objects.map((o) => o.key).filter((k) => !k.endsWith("/manifest.json"));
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
  if ((await checksum(text)) !== entry.sha256) throw Error("Backup checksum mismatch");
  const legacy = JSON.parse(text);
  const tree = {
    id: legacy.id,
    name: legacy.name,
    type: legacy.type,
    color: legacy.color,
    property_schema: legacy.property_schema,
    task_stages: legacy.task_stages,
    archived: legacy.archived,
    nodeLevels: legacy.nodeLevels,
    relationTypes: legacy.relationTypes,
    examPlan: normalizeExamPlan(legacy.examPlan),
    ...resolveProperties(legacy, validateNodes(legacy.nodes)),
  };
  validateRankedTree(tree.nodes, normalizeNodeLevels(tree.nodeLevels));
  validateNodeRelations(tree.nodes, normalizeRelationTypes(tree.relationTypes));
  return { manifest: m, tree };
}
// Restore is additive: never overwrite current trees, users, passwords or permissions.
export async function restoreTree(backupId: string, treeId: string, owner: string) {
  const token = await lock();
  try {
    const { manifest, tree } = await inspectTreeBackup(backupId, treeId);
    const ids = new Map<string, string>();
    for (const n of tree.nodes) {
      const old = backupMediaId(n.image);
      if (!old || ids.has(old)) continue;
      const m = manifest.media.find((x) => x.id === old);
      if (!m || m.file !== key(backupId) + "media/" + old) throw Error("Backup image missing");
      const f = await bucket().get(m.file);
      if (!f) throw Error("Backup image missing");
      const bytes = await f.arrayBuffer();
      if ((await checksum(bytes)) !== m.sha256) throw Error("Image checksum mismatch");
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
      image: ids.has(n.image?.slice(14)) ? "/api/media?id=" + ids.get(n.image.slice(14)) : n.image,
    }));
    const id = crypto.randomUUID(),
      stored = await storeNodes(
        id,
        stampNodeAudit(nodes, [], {}, Date.now(), await readAuditActor(owner)),
        normalizeNodeLevels(tree.nodeLevels),
        normalizeRelationTypes(tree.relationTypes),
        tree.examPlan,
      );
    // Missing custom types fall back to content; never mutate somebody else's type or folder.
    const custom = await db()
      .prepare("SELECT id FROM tree_types WHERE id=? AND owner=?")
      .bind(tree.type, owner)
      .first();
    const type =
      ["tasks", "content", "properties", "knowledge", "quiz"].includes(tree.type) || custom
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
