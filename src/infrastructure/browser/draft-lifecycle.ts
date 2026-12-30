"use client";
import { draftLifecycleLimit, draftSource, type DraftLifecycle } from "../../domain/drafts/lifecycle";
import type { Draft } from "./drafts";
import { api } from "./workspace-api";

const states = new Set<DraftLifecycle>(["active", "archived", "deleted", "unavailable"]);
type StatusRequest = { action: "draftLifecycle"; treeIds: string[]; typeIds: string[] };
type RequestStatuses = (request: StatusRequest) => Promise<unknown>;
const statusKey = (kind: string, id: string) => kind + ":" + id;
export function unknownDraftStatuses(owner: string, drafts: readonly Draft[]) {
  return new Map<string, DraftLifecycle>(drafts.filter(d => d.owner === owner).map(d =>
    [d.treeId, draftSource(d.treeId, owner).kind === "virtual" ? "active" : "unavailable"]));
}
/** An inaccessible/missing/malformed response is never proof of deletion. No
 * writes occur here. The caller must recheck the account and request generation
 * before consuming the exact, owner-scoped results. */
export async function readDraftStatuses(owner: string, drafts: readonly Draft[], request: RequestStatuses = body => api("/api/workspace", body)) {
  const local = drafts.filter(d => d.owner === owner);
  const sources = [...new Map(local.map(d => {
    const source = draftSource(d.treeId, owner);
    return [statusKey(source.kind, source.id), source];
  })).values()].filter(source => source.kind !== "virtual");
  const resolved = new Map<string, DraftLifecycle>();
  for (let offset = 0; offset < sources.length; offset += draftLifecycleLimit) {
    const page = sources.slice(offset, offset + draftLifecycleLimit);
    const treeIds = page.filter(source => source.kind === "tree").map(source => source.id);
    const typeIds = page.filter(source => source.kind === "type").map(source => source.id);
    const result = await request({ action: "draftLifecycle", treeIds, typeIds });
    if (!result || typeof result !== "object" || !("owner" in result) || result.owner !== owner)
      throw Error("Draft lifecycle owner mismatch");
    for (const [kind, ids, entries] of [["tree", treeIds, "trees"], ["type", typeIds, "types"]] as const) {
      const rows = (result as Record<string, unknown>)[entries];
      if (!Array.isArray(rows) || rows.length !== ids.length) throw Error("Incomplete draft lifecycle response");
      const remaining = new Set(ids);
      for (const row of rows) {
        if (!row || typeof row.id !== "string" || !remaining.delete(row.id) || !states.has(row.state) ||
            (kind === "type" && row.state !== "active" && row.state !== "unavailable"))
          throw Error("Invalid draft lifecycle response");
        resolved.set(statusKey(kind, row.id), row.state);
      }
      if (remaining.size) throw Error("Incomplete draft lifecycle response");
    }
  }
  return new Map<string, DraftLifecycle>(local.map(d => {
    const source = draftSource(d.treeId, owner);
    return [d.treeId, source.kind === "virtual" ? "active" : resolved.get(statusKey(source.kind, source.id)) ?? "unavailable"];
  }));
}
