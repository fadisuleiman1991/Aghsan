import type { Node } from "./model";
import type { AuditActor } from "./node-audit";

export const activityDay = 86_400_000;
export const activityRetention = 30 * activityDay;
export const activityPageSize = 20;
export const activityRanges = ["today", "week", "month"] as const;
export type ActivityRange = (typeof activityRanges)[number];
export type ActivityKind = "save" | "sharing" | "permission";
export const activityChangeKinds = ["added", "edited", "moved", "removed"] as const;
export type ActivityChange = (typeof activityChangeKinds)[number];
export type ActivitySummary = {
  counts: Record<ActivityChange, number>;
  ids: Partial<Record<ActivityChange, string[]>>;
  /** Snapshots only for removed nodes, matching the bounded list of IDs. */
  removedNames?: { id: string; name: string }[];
};
export type TreeActivityEntry = {
  id: string;
  at: number;
  kind: ActivityKind;
  actor?: AuditActor;
  summary?: ActivitySummary;
};

export function activityStart(range: ActivityRange, now: number, midnight: number) {
  if (range === "week") return now - 7 * activityDay;
  if (range === "month") return now - activityRetention;
  // Browser-local midnight; allow a 25-hour day during the DST transition.
  return Number.isSafeInteger(midnight) && midnight <= now && midnight >= now - 26 * 3_600_000
    ? midnight
    : now - activityDay;
}
export const isActivityId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id);

export function activityCursor(value: string) {
  const match = /^(\d{1,15}):([a-f0-9-]{1,36})$/.exec(value);
  if (!match) return null;
  const [, stamp, position] = match;
  const at = Number(stamp);
  if (isActivityId(position)) return { at, oldId: position } as const;
  const sequence = Number(position);
  return /^\d+$/.test(position) && Number.isSafeInteger(sequence) && sequence > 0
    ? { at, sequence } as const : null;
}

function relativePositions(nodes: Node[], other: Map<string, Node>) {
  const buckets = new Map<string | null, Node[]>();
  for (const n of nodes) {
    if (other.get(n.id)?.parentId !== n.parentId) continue;
    const siblings = buckets.get(n.parentId);
    if (siblings) siblings.push(n);
    else buckets.set(n.parentId, [n]);
  }
  const positions = new Map<string, number>();
  for (const siblings of buckets.values())
    siblings.sort((a, b) => a.order - b.order).forEach((n, i) => positions.set(n.id, i));
  return positions;
}
function content({ parentId: _parent, order: _order, ...node }: Node) {
  return JSON.stringify(node);
}

export function summarizeTreeActivity(before: Node[], after: Node[]): ActivitySummary {
  const old = new Map(before.map((n) => [n.id, n]));
  const next = new Map(after.map((n) => [n.id, n]));
  const oldPositions = relativePositions(before, next);
  const nextPositions = relativePositions(after, old);
  const counts = { added: 0, edited: 0, moved: 0, removed: 0 };
  const ids: ActivitySummary["ids"] = {};
  function record(change: ActivityChange, id: string) {
    counts[change]++;
    const list = (ids[change] ??= []);
    if (list.length < 20) list.push(id);
  }
  const removedNames: NonNullable<ActivitySummary["removedNames"]> = [];
  for (const n of before) {
    if (next.has(n.id)) continue;
    record("removed", n.id);
    if (removedNames.length < (ids.removed?.length ?? 0)) removedNames.push({ id: n.id, name: n.name });
  }
  for (const n of after) {
    const prev = old.get(n.id);
    if (!prev) {
      record("added", n.id);
      continue;
    }
    if (prev.parentId !== n.parentId || oldPositions.get(n.id) !== nextPositions.get(n.id))
      record("moved", n.id);
    if (content(prev) !== content(n)) record("edited", n.id);
  }
  return { counts, ids, ...(removedNames.length ? { removedNames } : {}) };
}
