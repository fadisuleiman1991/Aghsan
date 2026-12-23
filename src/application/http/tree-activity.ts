import {
  activityCursor, activityPageSize, activityRanges, activityStart, isActivityId,
  type ActivityRange, type TreeActivityEntry,
} from "../../domain/trees/activity";
import { canWrite, db, fail, reply, safe, user } from "../../infrastructure/cloudflare/server";
import { messages } from "../../shared/i18n/translations";
import { validCollaborationId } from "../tree-collaboration-service";

export async function GET(request: Request) {
  try {
    const u = await user(request);
    if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
    const params = new URL(request.url).searchParams;
    const id = params.get("treeId");
    const range = params.get("range") as ActivityRange;
    const cursorValue = params.get("cursor");
    const cursor = cursorValue === null ? null : activityCursor(cursorValue);
    if (!validCollaborationId(id) || !activityRanges.includes(range) || (cursorValue !== null && !cursor))
      return fail(messages.couldNotCompleteTheOperation);
    const d = db();
    if (!(await d.prepare("SELECT id FROM trees WHERE id=? AND owner=?").bind(id, u!.id).first()))
      return fail(messages.notFound, 404);
    // A row's insertion order resolves a timestamp tie; the UUID is not chronological.
    const sequence = cursor && ("sequence" in cursor ? cursor.sequence :
      (await d.prepare("SELECT rowid AS seq FROM tree_activity WHERE tree_id=? AND id=? AND at=?")
        .bind(id, cursor.oldId, cursor.at).first<{ seq: number }>())?.seq);
    if (cursor && !sequence) return fail(messages.couldNotCompleteTheOperation, 409);
    const now = Date.now();
    const start = activityStart(range, now, Number(params.get("midnight")));
    const rows = await d.prepare(`SELECT a.id,a.at,a.kind,a.actor,a.summary,a.rowid AS seq
      FROM tree_activity a JOIN trees t ON t.id=a.tree_id
      WHERE a.tree_id=? AND t.owner=? AND a.at>=?
      ${cursor ? "AND (a.at,a.rowid)<(?,?)" : ""}
      ORDER BY a.at DESC,a.rowid DESC LIMIT ?`)
      .bind(id, u!.id, start, ...(cursor ? [cursor.at, sequence ?? null] : []), activityPageSize + 1)
      .all<{ id: string; at: number; kind: TreeActivityEntry["kind"]; actor: string | null; summary: string | null; seq: number }>();
    const entries: TreeActivityEntry[] = rows.results.slice(0, activityPageSize).map(({seq: _seq, ...row}) => ({
      ...row,
      actor: row.actor ? JSON.parse(row.actor) : undefined,
      summary: row.summary ? JSON.parse(row.summary) : undefined,
    }));
    const last = rows.results[entries.length - 1];
    return reply({ entries, next: rows.results.length > activityPageSize && last ? `${last.at}:${last.seq}` : null });
  } catch {
    return fail(messages.couldNotCompleteTheOperation, 500);
  }
}

export async function DELETE(request: Request) {
  try {
    safe(request);
    const u = await user(request);
    if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
    const body = await request.json() as { treeId?: unknown; activityId?: unknown; action?: unknown } | null;
    if (!validCollaborationId(body?.treeId)) return fail(messages.couldNotCompleteTheOperation);
    const clear = body.action === "clear" && body.activityId === undefined;
    const activityId = body.activityId;
    if (!clear && (!isActivityId(activityId) || body.action !== undefined))
      return fail(messages.couldNotCompleteTheOperation);
    const d = db();
    if (clear && !(await d.prepare("SELECT id FROM trees WHERE id=? AND owner=?")
      .bind(body.treeId, u!.id).first())) return fail(messages.notFound, 404);
    const result = await d.prepare(`DELETE FROM tree_activity WHERE tree_id=?
      ${clear ? "" : "AND id=?"}
      AND EXISTS (SELECT 1 FROM trees WHERE id=? AND owner=?)`)
      .bind(body.treeId, ...(clear ? [] : [activityId as string]), body.treeId, u!.id).run();
    return clear || result.meta.changes ? reply({ ok: true }) : fail(messages.notFound, 404);
  } catch {
    return fail(messages.couldNotCompleteTheOperation);
  }
}
