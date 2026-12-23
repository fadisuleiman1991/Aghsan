import { activityRetention } from "../../domain/trees/activity";
import type { ActivityKind, ActivitySummary } from "../../domain/trees/activity";
import type { AuditActor } from "../../domain/trees/node-audit";
import { db } from "./server";

type Guard = { sql: string; args: (string | number | null)[] };
export const activityRevisionGuard = (treeId: string, marker: string): Guard => ({
  sql: "EXISTS (SELECT 1 FROM trees WHERE id=? AND last_op=?)",
  args: [treeId, marker],
});

export function activityStatements({
  treeId, at, kind, actor, summary, guard,
}: {
  treeId: string; at: number; kind: ActivityKind; actor?: AuditActor;
  summary?: ActivitySummary; guard: Guard;
}) {
  const d = db();
  return [
    d.prepare(`INSERT INTO tree_activity(id,tree_id,at,kind,actor,summary)
      SELECT ?,?,?,?,?,? WHERE ${guard.sql}`)
      .bind(crypto.randomUUID(), treeId, at, kind, actor ? JSON.stringify(actor) : null,
        summary ? JSON.stringify(summary) : null, ...guard.args),
    // Indexed, bounded cleanup on writes; expired entries are never served.
    d.prepare(`DELETE FROM tree_activity WHERE id IN
      (SELECT id FROM tree_activity WHERE at<? ORDER BY at LIMIT 50)`)
      .bind(at - activityRetention),
  ];
}
