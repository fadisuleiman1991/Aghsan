import { normalizeLocalizedName } from "../../domain/library/localized-library-name";
import { baseTypes } from "../../domain/trees/model";
import {
  canWrite,
  db,
  fail,
  readNodes,
  reply,
  safe,
  user,
} from "../../infrastructure/cloudflare/server";
import { accountAvailableSql, suspensionKey } from "../../infrastructure/cloudflare/account-access";
import { readTreeCollaborators, treeAccess, effectiveRoleSql, activeAccountSql } from "../../infrastructure/cloudflare/tree-access";
import {
  displayProfileKey,
  normalizeDisplayProfile,
} from "../../shared/accounts/display-profile";
import { messages } from "../../shared/i18n/translations";

const validId = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 160;
const nullableId = (v: unknown): v is string | null => v === null || validId(v);
type TreeRow = {
  id: string;
  owner: string;
  type: string;
  visibility: string;
  pending: number;
  data: string;
};
async function context(id: string, account: NonNullable<Awaited<ReturnType<typeof user>>>) {
  const tree = await db().prepare("SELECT * FROM trees WHERE id=?").bind(id).first<TreeRow>();
  if (!tree) return null;
  const [role, list, explicit] = await Promise.all([
    treeAccess(tree, account),
    readTreeCollaborators(id,tree.owner===account.id),
    db().prepare(`SELECT ${effectiveRoleSql("?1","?2")} AS role`).bind(id,account.id).first<{role:string|null}>(),
  ]);
  if(role!=="owner"&&tree.visibility!=="public"&&!explicit?.role)return null;
  const direct=list.some(person=>person.userId===account.id);
  // A member's task picker never reveals the roster of another owner's
  // group. Only the owner sees group assignees; the member can see their own
  // identity and existing direct collaborators.
  const collaborators=[...list];
  if(!direct&&(role==="edit"||role==="propose")&&tree.owner!==account.id)
    collaborators.push({userId:account.id,name:"",role});
  const canAssign=role==="owner"||tree.visibility==="public"||direct||role==="edit";
  const semantics =
    baseTypes.find((type) => type.id === tree.type)?.semantics ??
    (
      await db()
        .prepare("SELECT semantics FROM tree_types WHERE id=? AND owner=?")
        .bind(tree.type, tree.owner)
        .first<{ semantics: string }>()
    )?.semantics;
  return semantics === "tasks"
    ? {
        tree,
        role,
        collaborators,
        canAssign,
        canEditType: role === "owner" || role === "edit",
      }
    : null;
}
const unavailable = () => fail(messages.treeUnavailable, 404);
export async function GET(request: Request) {
  const account = await user(request);
  if (!account || !canWrite(account)) return unavailable();
  const params = new URL(request.url).searchParams;
  if (params.get("notices") === "1") {
    const data = await db()
      .prepare(
        "SELECT id,kind,task_name AS taskName,created,read_at AS readAt FROM task_assignment_notices WHERE recipient=? ORDER BY created DESC,id DESC LIMIT 100",
      )
      .bind(account.id)
      .all();
    return reply({ notices: data.results });
  }
  const treeId = params.get("treeId");
  if (!validId(treeId)) return unavailable();
  const ctx = await context(treeId, account);
  if (!ctx) return unavailable();
  const [types, entries, raw, ownerProfile] = await Promise.all([
    db()
      .prepare(
        "SELECT id,name,color,localized_name AS localizedName FROM task_types WHERE tree_id=? ORDER BY name,id",
      )
      .bind(treeId)
      .all<{ id: string; name: string; color: string; localizedName: string | null }>(),
    db()
      .prepare(
        "SELECT node_id AS nodeId,type_id AS typeId,assignee_id AS assigneeId FROM task_collaboration WHERE tree_id=?",
      )
      .bind(treeId)
      .all<{ nodeId: string; typeId: string | null; assigneeId: string | null }>(),
    readNodes(ctx.tree),
    db()
      .prepare("SELECT value FROM user_preferences WHERE owner=? AND key=?")
      .bind(ctx.tree.owner, displayProfileKey)
      .first<{ value: string }>(),
  ]);
  let ownerName = "";
  try {
    ownerName =
      normalizeDisplayProfile(JSON.parse(ownerProfile?.value ?? "null"))?.primaryName ?? "";
  } catch {
    /* legacy profile */
  }
  const candidates = [
    { id: ctx.tree.owner, name: ownerName },
    ...ctx.collaborators
      .filter((p) => p.role !== "read")
      .map((p) => ({ id: p.userId, name: p.name })),
  ];
  const allowed = new Set(candidates.map((p) => p.id));
  const nodes = new Set(raw.filter((n) => n.kind === "item" && !n.shortcutTo).map((n) => n.id));
  const assignedEntries = entries.results
    .filter((e) => nodes.has(e.nodeId))
    .map((e) => ({
      ...e,
      assigneeId: e.assigneeId && allowed.has(e.assigneeId) ? e.assigneeId : null,
      hasUnavailableAssignee: !!e.assigneeId && !allowed.has(e.assigneeId),
    }));
  const localizedTypes = types.results.map(({ localizedName, ...type }) => {
    try {
      return {
        ...type,
        localizedName: normalizeLocalizedName(JSON.parse(localizedName ?? "null"), type.name, 80),
      };
    } catch {
      return type;
    }
  });
  const latest=await db().prepare("SELECT * FROM trees WHERE id=?").bind(treeId).first<TreeRow>();
  const fresh=await user(request);
  if(!latest||latest.data!==ctx.tree.data||latest.owner!==ctx.tree.owner||!fresh||
     await treeAccess(latest,fresh)!==ctx.role)return unavailable();
  return reply({
    types: localizedTypes,
    entries: assignedEntries,
    candidates,
    canAssign: ctx.canAssign,
    canEditType: ctx.canEditType,
    canManageTypes: ctx.role === "owner",
  });
}

export async function POST(request: Request) {
  const account = await user(request);
  if (!account || !canWrite(account)) return unavailable();
  let input: Record<string, unknown>;
  try {
    safe(request);
    const text = await request.text();
    if (text.length > 32768) return fail(messages.requestTooLarge);
    input = JSON.parse(text);
    if (!input || typeof input !== "object" || Array.isArray(input)) return unavailable();
  } catch {
    return unavailable();
  }
  if (input.action === "readNotice") {
    if (typeof input.id !== "number" || !Number.isSafeInteger(input.id) || input.id < 1)
      return unavailable();
    await db()
      .prepare(
        "UPDATE task_assignment_notices SET read_at=COALESCE(read_at,?) WHERE id=? AND recipient=?",
      )
      .bind(Date.now(), input.id, account.id)
      .run();
    return reply({ ok: true });
  }
  if (!validId(input.treeId)) return unavailable();
  const ctx = await context(input.treeId, account);
  if (!ctx) return unavailable();
  if (input.action === "saveType") {
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (
      ctx.role !== "owner" ||
      !name ||
      name.length > 80 ||
      typeof input.color !== "string" ||
      !/^#[0-9a-f]{6}$/i.test(input.color)
    )
      return unavailable();
    const color = input.color.toUpperCase();
    if (input.id !== undefined && !validId(input.id)) return unavailable();
    const id = input.id ?? crypto.randomUUID();
    let local;
    try {
      local = normalizeLocalizedName(input.localizedName, name, 80);
    } catch {
      return fail(messages.invalidNameTranslations);
    }
    const localizedName = local ? JSON.stringify(local) : null;
    const statement = input.id
      ? db()
          .prepare(
            `UPDATE task_types SET name=?,color=?,localized_name=
      CASE WHEN ? OR name<>? THEN ? ELSE localized_name END WHERE id=? AND tree_id=?`,
          )
          .bind(
            name,
            color,
            Object.hasOwn(input, "localizedName") ? 1 : 0,
            name,
            localizedName,
            id,
            ctx.tree.id,
          )
      : db()
          .prepare(
            "INSERT INTO task_types(id,tree_id,name,color,localized_name) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM task_types WHERE tree_id=?)<50",
          )
          .bind(id, ctx.tree.id, name, color, localizedName, ctx.tree.id);
    const written = await statement.run();
    return written.meta.changes ? reply({ ok: true, id }) : unavailable();
  }
  if (!validId(input.nodeId)) return unavailable();
  const node = (await readNodes(ctx.tree)).find(
    (n) => n.id === input.nodeId && n.kind === "item" && !n.shortcutTo,
  );
  if (!node) return unavailable();
  const now = Date.now();
  if (input.action === "setType") {
    if (!ctx.canEditType || !nullableId(input.typeId)) return unavailable();
    const result = await db()
      .prepare(
        `INSERT INTO task_collaboration(tree_id,node_id,type_id,task_name,updated)
      SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM trees WHERE id=? AND data=?)
      AND (? IS NULL OR EXISTS(SELECT 1 FROM task_types WHERE id=? AND tree_id=?))
      AND EXISTS(SELECT 1 FROM trees t JOIN users u ON u.id=? WHERE t.id=? AND t.data=? AND ${activeAccountSql("u.id")}
       AND (t.owner=u.id OR ${effectiveRoleSql("t.id","u.id")}='edit'))
      ON CONFLICT(tree_id,node_id) DO UPDATE SET type_id=excluded.type_id,task_name=excluded.task_name,updated=excluded.updated`,
      )
      .bind(
        ctx.tree.id,
        node.id,
        input.typeId,
        node.name,
        now,
        ctx.tree.id,
        ctx.tree.data,
        input.typeId,
        input.typeId,
        ctx.tree.id,
        account.id,
        ctx.tree.id,
        ctx.tree.data,
      )
      .run();
    return result.meta.changes ? reply({ ok: true }) : fail(messages.treeUnavailable, 409);
  }
  if (input.action === "assign" && ctx.canAssign && nullableId(input.assigneeId)) {
    const next = input.assigneeId;
    const current = await db()
      .prepare(
        "SELECT assignee_id AS assigneeId FROM task_collaboration WHERE tree_id=? AND node_id=?",
      )
      .bind(ctx.tree.id, node.id)
      .first<{ assigneeId: string | null }>();
    const previous = current?.assigneeId ?? null;
    const eligible = (id: string) =>
      id === ctx.tree.owner || ctx.collaborators.some((p) => p.userId === id && p.role !== "read");
    if (next && !eligible(next)) return unavailable();
    if (
      !nullableId(input.expectedAssigneeId) ||
      (input.expectedAssigneeId !== previous &&
        !(input.expectedAssigneeId === null && previous && !eligible(previous)))
    )
      return fail(messages.treeUnavailable, 409);
    if (next === previous) return reply({ ok: true });
    const write = await db()
      .prepare(
        `INSERT INTO task_collaboration(tree_id,node_id,assignee_id,task_name,updated)
      SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM trees saved JOIN users actor ON actor.id=?
        WHERE saved.id=? AND saved.data=? AND actor.must_change=0
        AND NOT EXISTS(SELECT 1 FROM user_preferences ban WHERE ban.owner=actor.id AND ban.key=?)
        AND (saved.owner=actor.id OR saved.visibility='public' OR EXISTS(
          SELECT 1 FROM effective_tree_grants g WHERE g.tree_id=saved.id AND g.user_id=actor.id) OR EXISTS(
          SELECT 1 FROM effective_broad_tree_grants g WHERE g.tree_id=saved.id AND g.user_id=actor.id AND g.role='edit')))
      AND (? IS NULL OR EXISTS(SELECT 1 FROM users u WHERE u.id=? AND u.must_change=0 AND ${accountAvailableSql}
       AND (u.id=? OR (SELECT role FROM effective_broad_tree_grants WHERE tree_id=? AND user_id=u.id) IN ('edit','propose'))))
      AND (SELECT assignee_id FROM task_collaboration WHERE tree_id=? AND node_id=?) IS ?
      ON CONFLICT(tree_id,node_id) DO UPDATE SET assignee_id=excluded.assignee_id,task_name=excluded.task_name,updated=excluded.updated`,
      )
      .bind(
        ctx.tree.id,
        node.id,
        next,
        node.name,
        now,
        account.id,
        ctx.tree.id,
        ctx.tree.data,
        suspensionKey,
        next,
        next,
        suspensionKey,
        ctx.tree.owner,
        ctx.tree.id,
        ctx.tree.id,
        node.id,
        previous,
      )
      .run();
    return write.meta.changes ? reply({ ok: true }) : fail(messages.treeUnavailable, 409);
  }
  return unavailable();
}
