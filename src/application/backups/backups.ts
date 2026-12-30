import { canonicalListName } from "../../domain/trees/unique-list-name";
import { ownedTreeNameKeys,reserveTreeCopyName } from "../../infrastructure/cloudflare/owner-tree-name";
import {treeMediaIds,remapTreeMedia,propertyFileMediaId} from "../../domain/properties/typed-property-values";
import { normalizeExamPlan } from "../../domain/trees/quiz-exam-plan";
import { readTaskStages, validateTaskStages } from "../../domain/trees/task-stages";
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
import { validateNodes, type Property } from "../../domain/trees/model";

const DAY = 86400000;
const PREFIX = "backups/v1/";
// Only internal media URLs usable by the restore path are copied.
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
// Serializes primary erasure against backup creation and restoration. An
// existing maintenance lease must finish before the account is removed.
export async function withErasureBackupLock<T>(work:()=>Promise<T>):Promise<T>{
 const token=await lock();try{return await work();}finally{await release(token);}
}
async function erasedMediaIds(ids:readonly string[]){
 const result=new Set<string>();
 for(let offset=0;offset<ids.length;offset+=60){
  const chunk=ids.slice(offset,offset+60);
  const {results}=await db().prepare(`SELECT object_id AS id FROM account_erasure_objects WHERE kind='media' AND object_id IN (${chunk.map(()=>'?').join(',')})`).bind(...chunk).all<{id:string}>();
  for(const row of results)result.add(row.id);
 }
 return result;
}
function withoutErasedMedia<T extends {image:string;props?:Property[]}>(node:T,erased:Set<string>):T{
 if(!erased.size)return node;
 const remove=(v:string)=>{const id=propertyFileMediaId(v);return id&&erased.has(id)?'':v;};
 function props(values:Property[]):Property[]{return values.map(p=>({...p,value:remove(p.value),...(p.values!==undefined?{values:p.values.map(remove).filter(Boolean)}:{}),children:props(p.children)}));}
 return {...node,image:remove(node.image),...(node.props?{props:props(node.props)}:{})};
}
/** Remove only exact objects associated with an already-erased account. This
 * operation can be safely retried after any interruption; tombstones make
 * old manifests non-restorable before physical cleanup finishes. */
export async function completeAccountObjectErasure(userId:string){
 const token=await lock();
 try{
  const records=(await db().prepare('SELECT kind,object_id AS id FROM account_erasure_objects WHERE user_id=?').bind(userId).all<{kind:string;id:string}>()).results;
  const trees=new Set(records.filter(r=>r.kind==='tree').map(r=>r.id)), media=new Set(records.filter(r=>r.kind==='media').map(r=>r.id));
  for(const id of trees)if(!/^[A-Za-z0-9._:-]{1,100}$/.test(id))throw Error('Invalid erasure object');
  for(const id of media)if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid erasure object');
  // Refuse to delete an object if an independent live record exists.
  for(const id of media)if(await db().prepare('SELECT id FROM media WHERE id=?').bind(id).first())throw Error('Erasure media still referenced by live metadata');
  for(const id of trees)if(await db().prepare('SELECT id FROM trees WHERE id=?').bind(id).first())throw Error('Erasure tree still exists');
  const deleteKeys=async(keys:string[])=>{for(let i=0;i<keys.length;i+=100){await renew(token);await bucket().delete(keys.slice(i,i+100));}};
  await deleteKeys([...media]);
  for(const m of await listBackups()){
   await renew(token);
   const prefix=key(m.id);
   const updated:Manifest={...m,version:2,trees:m.trees.filter(e=>!trees.has(e.id)),media:m.media.filter(e=>!media.has(e.id))};
   if(updated.trees.length!==m.trees.length||updated.media.length!==m.media.length||m.version===1){
    // Rewrite the validated allowlist so old v1 account metadata is removed,
    // leaving other users' recovery points and their checksums intact.
    await jsonFile(prefix+'manifest.json',updated);
   }
  }
  // Include unfinished staging directories and retries after a manifest write.
  // Only canonical backup object names whose IDs occur in the tombstones match.
  let cursor:string|undefined;
  do{
   await renew(token);const page=await bucket().list({prefix:PREFIX,cursor});
   const matching=page.objects.filter(o=>{
    const m=/^backups\/v1\/([a-f0-9-]{36})\/(trees|media)\/([^/]+)$/.exec(o.key);
    if(!m)return false;
    return m[2]==='trees'?m[3].endsWith('.json')&&trees.has(m[3].slice(0,-5)):media.has(m[3]);
   }).map(o=>o.key);
   await deleteKeys(matching);cursor=page.truncated?page.cursor:undefined;
  }while(cursor);
 }finally{await release(token);}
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
    const erased=await erasedMediaIds(treeMediaIds(content));
    const nodes = validateNodes(content.map(n=>withoutErasedMedia(n,erased)));
    for(const id of treeMediaIds(nodes)) referencedMedia.add(id);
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
        "DELETE FROM tree_chunks WHERE created<? AND NOT EXISTS (SELECT 1 FROM trees WHERE trees.id=tree_chunks.tree_id AND (trees.data='@chunks:'||tree_chunks.revision OR (tree_chunks.revision IN ('audit:'||substr(trees.data,9), 'levels:'||substr(trees.data,9), 'relations:'||substr(trees.data,9), 'exam:'||substr(trees.data,9), 'count:'||substr(trees.data,9), 'summary:'||substr(trees.data,9)) AND trees.data LIKE '@chunks:%')))",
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
  if(await db().prepare("SELECT object_id FROM account_erasure_objects WHERE kind='tree' AND object_id=?").bind(treeId).first())throw Error("Tree erased");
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
  const original=validateNodes(legacy.nodes);const erased=await erasedMediaIds(treeMediaIds(original));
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
    ...resolveProperties(legacy, original.map(n=>withoutErasedMedia(n,erased))),
  };
  validateRankedTree(tree.nodes, normalizeNodeLevels(tree.nodeLevels));
  validateNodeRelations(tree.nodes, normalizeRelationTypes(tree.relationTypes));
  validateTaskStages(readTaskStages(tree.task_stages));
  return { manifest: m, tree };
}
// Restore is additive: never overwrite current trees, users, passwords or permissions.
export async function restoreTree(backupId: string, treeId: string, owner: string) {
  const token = await lock();
  try {
    const { manifest, tree } = await inspectTreeBackup(backupId, treeId);
    const name=reserveTreeCopyName(await ownedTreeNameKeys(owner),tree.name + " (restored)");
    const nameKey=canonicalListName(name);
    const ids = new Map<string, string>();
    for(const old of treeMediaIds(tree.nodes)) {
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
    const nodes = tree.nodes.map((n:any)=>remapTreeMedia(n,ids));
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
        "INSERT INTO trees(id,owner,folder,name,name_key,type,color,visibility,pending,data,version,last_op,media_refs,property_schema,task_stages,archived,updated) VALUES (?,?,NULL,?,?,?,?,'private',0,?,1,NULL,?,?,?,?,?)",
      )
      .bind(
        id,
        owner,
        name,
        nameKey,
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
