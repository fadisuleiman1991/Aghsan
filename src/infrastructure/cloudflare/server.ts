import { normalizeExamPlan, type ExamPlan } from "../../domain/trees/quiz-exam-plan";
import type { User } from "../../shared/accounts/user";
import { readTaskStages } from "../../domain/trees/task-stages";
import { accountAvailableSql, suspensionKey } from "./account-access";
import {
  attachNodeAudit,
  separateNodeAudit,
  type NodeAuditIndex,
  type StoredNode,
} from "../../domain/trees/node-audit";
import { messages } from "../../shared/i18n/translations";
import { resolveProperties } from "../../domain/properties/tree-properties";
import { env } from "cloudflare:workers";
export const db = () => env.DB!;
export const config = () => env as any;
export const fail = (message: string, status = 400) =>
  Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
export const reply = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
export function safe(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 18000000)
    throw Error(messages.requestTooLarge);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    throw Error(messages.requestOriginForbidden);
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw Error(messages.jsonRequestRequired);
}
export const hex = (v: ArrayBuffer) =>
  Array.from(new Uint8Array(v), (b) => b.toString(16).padStart(2, "0")).join("");
export const random = () => hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
export async function hashPassword(password: string, salt: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 100000, hash: "SHA-256" },
      key,
      256,
    ),
  );
}
export async function digest(token: string) {
  return hex(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token + config().AUTH_PEPPER)),
  );
}
export async function ensureAdmin() {
  const e = config();
  if (!e.ADMIN_EMAIL || !e.ADMIN_PASSWORD_HASH) throw Error(messages.adminSetupIncomplete);
  await db()
    .prepare(
      "INSERT OR IGNORE INTO users (id,email,salt,hash,role,must_change,created) VALUES (?,?,?,?, 'admin',1,?)",
    )
    .bind(
      "administrator",
      e.ADMIN_EMAIL.toLowerCase(),
      e.ADMIN_PASSWORD_SALT,
      e.ADMIN_PASSWORD_HASH,
      Date.now(),
    )
    .run();
}
export type { User } from "../../shared/accounts/user";
export async function user(request: Request): Promise<User | null> {
  const token = request.headers.get("cookie")?.match(/(?:^|; )tree_session=([a-f0-9]{64})/)?.[1];
  if (!token) return null;
  return db()
    .prepare(
      "SELECT u.id,u.email,u.role,u.must_change,u.email_verified FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>? AND " +
        accountAvailableSql,
    )
    .bind(await digest(token), Date.now(), suspensionKey)
    .first<User>();
}
export async function session(uid: string) {
  const token = random();
  const inserted = await db()
    .prepare(
      "INSERT INTO sessions(token,user_id,expires) SELECT ?,u.id,? FROM users AS u WHERE u.id=? AND " +
        accountAvailableSql,
    )
    .bind(await digest(token), Date.now() + 7 * 86400000, uid, suspensionKey)
    .run();
  if (!inserted.meta.changes) throw Error(messages.adminAccountUnavailable);
  return `tree_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`;
}
export function canWrite(u: User | null) {
  return !!u && !u.must_change;
}
export async function readTree(id: string, u: User | null) {
  const t = await db().prepare("SELECT * FROM trees WHERE id=?").bind(id).first<any>();
  if (!t || !(t.visibility === "public" || t.owner === u?.id || (u?.role === "admin" && t.pending)))
    return null;
  return t;
}
import { normalizeRelationTypes, type RelationType } from "../../domain/trees/node-relations";
import { normalizeNodeLevels, type NodeLevel } from "../../domain/trees/node-levels";
export async function readNodeLevels(t: { id: string; data: string }) {
  if (!t.data.startsWith("@chunks:")) return undefined;
  const data = await readChunkText(t.id, "levels:" + t.data.slice(8));
  return data ? normalizeNodeLevels(JSON.parse(data)) : undefined;
}
async function readChunkText(treeId: string, revision: string) {
  const rows = await db()
    .prepare("SELECT content FROM tree_chunks WHERE tree_id=? AND revision=? ORDER BY position")
    .bind(treeId, revision)
    .all<{ content: string }>();
  return rows.results.map((chunk) => chunk.content).join("");
}
export async function readNodes(t: { id: string; data: string }): Promise<StoredNode[]> {
  if (!t.data.startsWith("@chunks:")) return JSON.parse(t.data);
  const data = await readChunkText(t.id, t.data.slice(8));
  if (!data) throw Error(messages.treeContentUnavailable);
  return JSON.parse(data);
}
export async function readTreeNodeAudit(t: { id: string; data: string }): Promise<NodeAuditIndex> {
  if (!t.data.startsWith("@chunks:")) return {};
  const data = await readChunkText(t.id, "audit:" + t.data.slice(8));
  return data ? JSON.parse(data) : {};
}
export async function readAuditedNodes(t: { id: string; data: string }) {
  const [raw, history] = await Promise.all([readNodes(t), readTreeNodeAudit(t)]);
  const { nodes, nodeAudit } = separateNodeAudit(raw);
  return attachNodeAudit(nodes, { ...nodeAudit, ...history });
}
type TreeWriteGuard = { sql: string; binds: string[] };
function chunkStatements(
  treeId: string,
  revision: string,
  bytes: Uint8Array,
  guard?: TreeWriteGuard,
) {
  const statements = [];
  const now = Date.now();
  for (let start = 0, position = 0; start < bytes.length; position++) {
    let end = Math.min(start + 350000, bytes.length);
    while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end--;
    const content = new TextDecoder().decode(bytes.subarray(start, end));
    const values = guard ? "SELECT ?,?,?,?,?,? WHERE " + guard.sql : "VALUES (?,?,?,?,?,?)";
    statements.push(
      db()
        .prepare("INSERT INTO tree_chunks(id,tree_id,revision,position,content,created) " + values)
        .bind(
          revision + ":" + position,
          treeId,
          revision,
          position,
          content,
          now,
          ...(guard?.binds ?? []),
        ),
    );
    start = end;
  }
  return statements;
}
export async function readExamPlan(t: { id: string; data: string }) {
  if (!t.data.startsWith("@chunks:")) return undefined;
  const data = await readChunkText(t.id, "exam:" + t.data.slice(8));
  return data ? normalizeExamPlan(JSON.parse(data)) : undefined;
}
export async function readRelationTypes(t: { id: string; data: string }) {
  if (!t.data.startsWith("@chunks:")) return undefined;
  const data = await readChunkText(t.id, "relations:" + t.data.slice(8));
  return data ? normalizeRelationTypes(JSON.parse(data)) : undefined;
}
export function prepareStoredNodes(
  treeId: string,
  content: StoredNode[],
  nodeLevels?: NodeLevel[],
  relationTypes?: RelationType[],
  guard?: TreeWriteGuard,
  examPlan?: ExamPlan,
) {
  const { nodes, nodeAudit } = separateNodeAudit(content);
  const encoder = new TextEncoder();
  const bytes = encoder.encode(JSON.stringify(nodes));
  if (bytes.byteLength > 12000000) throw Error(messages.thisTreeExceeds12MbSplitIt);
  const revision = crypto.randomUUID();
  const statements = chunkStatements(treeId, revision, bytes, guard);
  // Private provenance has its own revision. Older builds and public reads
  // access only the content revision, including after a site rollback.
  if (Object.keys(nodeAudit).length)
    statements.push(
      ...chunkStatements(
        treeId,
        "audit:" + revision,
        encoder.encode(JSON.stringify(nodeAudit)),
        guard,
      ),
    );
  if (nodeLevels)
    statements.push(
      ...chunkStatements(
        treeId,
        "levels:" + revision,
        encoder.encode(JSON.stringify(nodeLevels)),
        guard,
      ),
    );
  if (relationTypes?.length)
    statements.push(
      ...chunkStatements(
        treeId,
        "relations:" + revision,
        encoder.encode(JSON.stringify(relationTypes)),
        guard,
      ),
    );
  if (examPlan)
    statements.push(...chunkStatements(treeId, "exam:" + revision, encoder.encode(JSON.stringify(examPlan)), guard));
  const mediaRefs = JSON.stringify([
    ...new Set(
      nodes.map((n) => n.image?.match(/^\/api\/media\?id=([a-f0-9-]+)$/)?.[1]).filter(Boolean),
    ),
  ]);
  return { data: "@chunks:" + revision, mediaRefs, statements };
}
export async function storeNodes(
  treeId: string,
  content: StoredNode[],
  nodeLevels?: NodeLevel[],
  relationTypes?: RelationType[],
  examPlan?: ExamPlan,
) {
  const { statements, ...stored } = prepareStoredNodes(treeId, content, nodeLevels, relationTypes, undefined, examPlan);
  await db().batch(statements);
  return stored;
}
export async function treeJson(t: any, includeAudit = false) {
  const [raw, nodeLevels, relationTypes, examPlan] = await Promise.all([
    includeAudit ? readAuditedNodes(t) : readNodes(t),
    readNodeLevels(t),
    readRelationTypes(t),
    readExamPlan(t),
  ]);
  const { nodes, nodeAudit } = separateNodeAudit(raw);
  return {
    ...t,
    archived: includeAudit ? t.archived : undefined,
    ...resolveProperties(t, nodes),
    ...(includeAudit ? { nodeAudit } : {}),
    nodeLevels,
    relationTypes,
    taskStages: readTaskStages(t.task_stages),
    examPlan,
    data: undefined,
    media_refs: undefined,
    property_schema: undefined,
    task_stages: undefined,
  };
}
export async function ownerTree(id: string, u: User | null) {
  if (!canWrite(u)) return null;
  const t = await db()
    .prepare("SELECT * FROM trees WHERE id=? AND owner=?")
    .bind(id, u!.id)
    .first<any>();
  return t;
}
