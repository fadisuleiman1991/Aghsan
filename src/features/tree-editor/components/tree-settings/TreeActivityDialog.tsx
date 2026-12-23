"use client";
import { Eraser, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  activityChangeKinds, activityRanges,
  type ActivityRange, type TreeActivityEntry,
} from "../../../../domain/trees/activity";
import { auditActorName } from "../../../../domain/trees/node-audit-columns";
import { api } from "../../../../infrastructure/browser/workspace-api";
import { messages as m } from "../../../../shared/i18n/translations";
import { useAppPrompts } from "../../../../shared/ui/AppPrompts";
import ActionButton from "../../../../shared/ui/ActionButton";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { useWorkspace } from "../../../../workspace/context";
import "./tree-activity.css";

const rangeLabels = {
  today: m.treeActivityToday, week: m.treeActivityWeek, month: m.treeActivityMonth,
};
const kindLabels = {
  save: m.treeActivitySaved, permission: m.treeActivityPermission, sharing: m.treeActivitySharing,
};
const changeLabels = {
  added: m.treeActivityAdded, edited: m.treeActivityEdited,
  moved: m.treeActivityMoved, removed: m.treeActivityRemoved,
};
type Page = { entries: TreeActivityEntry[]; next: string | null };

export default function TreeActivityDialog() {
  const { tree, language, $tr } = useWorkspace();
  const { confirmAction } = useAppPrompts();
  const id = tree?.id ?? "";
  const names = useMemo(() => new Map(tree?.nodes.map((n) => [n.id, n.name])), [tree?.nodes]);
  const [range, setRange] = useState<ActivityRange>("week");
  const [page, setPage] = useState<Page>({ entries: [], next: null });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState<string>();
  const request = useRef(0);
  const scrollRegion = useRef<HTMLDivElement>(null);

  async function load(selected: ActivityRange, cursor?: string) {
    const current = ++request.current;
    setBusy(true);
    setError("");
    setDeleteError("");
    if (!cursor) {
      if (scrollRegion.current) scrollRegion.current.scrollTop = 0;
      setPage({ entries: [], next: null });
    }
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const params = new URLSearchParams({ treeId: id, range: selected, midnight: String(+midnight) });
    if (cursor) params.set("cursor", cursor);
    try {
      const result: Page = await api("/api/tree-activity?" + params);
      if (request.current === current)
        setPage((old) => ({
          entries: cursor ? [...old.entries, ...result.entries] : result.entries,
          next: result.next,
        }));
    } catch (e) {
      if (request.current === current)
        setError(e instanceof Error ? e.message : m.couldNotCompleteTheOperation);
    } finally {
      if (request.current === current) setBusy(false);
    }
  }

  async function remove(scope: { activityId: string } | { action: "clear" }) {
    if (busy || deleting) return;
    const clear = "action" in scope;
    if (!(await confirmAction($tr(clear ? m.treeActivityClearConfirm : m.treeActivityDeleteConfirm), true, {
      submitLabel: $tr(clear ? m.treeActivityClear : m.treeActivityDelete),
    }))) return;
    setDeleting(clear ? "all" : scope.activityId);
    setDeleteError("");
    try {
      await api("/api/tree-activity", { treeId: id, ...scope }, "DELETE");
      if (clear) setPage({ entries: [], next: null });
      else {
        scrollRegion.current?.focus({ preventScroll: true });
        setPage((current) => ({ ...current, entries: current.entries.filter((entry) => entry.id !== scope.activityId) }));
      }
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : m.couldNotCompleteTheOperation);
    } finally {
      setDeleting(undefined);
    }
  }

  useEffect(() => {
    void load("week");
    return () => { request.current++; };
    // This dialog remounts for a different tree.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const date = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
  const number = new Intl.NumberFormat(language);
  return (
    <div className="tree-activity ui-viewport-column">
      <label className="ui-fixed-region">
        {$tr(m.treeActivityPeriod)}
        <FieldMenu disabled={!!deleting} value={range} onValueChange={(value) => {
          if (!activityRanges.includes(value as ActivityRange) || range === value) return;
          setRange(value as ActivityRange);
          void load(value as ActivityRange);
        }}>
          {activityRanges.map((value) => <option key={value} value={value}>{$tr(rangeLabels[value])}</option>)}
        </FieldMenu>
      </label>
      <div
        ref={scrollRegion}
        className="tree-activity-scroll ui-scroll-region"
        role="region"
        aria-label={$tr(m.treeActivity)}
        aria-busy={busy}
        tabIndex={page.entries.length ? 0 : undefined}
      >
        {error && <p role="alert" className="form-error">{$tr(error)}</p>}
        {!busy && !error && !page.entries.length && <p role="status">{$tr(m.treeActivityEmpty)}</p>}
        {!!page.entries.length && (
          <ul className="tree-activity-entries">
            {page.entries.map((entry) => {
              const summary = entry.summary;
              const removedNames = new Map(summary?.removedNames?.map(({id, name}) => [id, name]));
              const changes = activityChangeKinds.filter((kind) => !!summary?.counts[kind]);
              const heading = (
                <>
                  <span>{changes.length
                    ? changes.map((kind) => $tr(changeLabels[kind], number.format(summary!.counts[kind]))).join(" · ")
                    : $tr(kindLabels[entry.kind])}</span>
                  <span className="tree-activity-meta">
                    {entry.actor && <bdi>{auditActorName(entry.actor, language)}</bdi>}
                    <time dateTime={new Date(entry.at).toISOString()}>{date.format(entry.at)}</time>
                  </span>
                </>
              );
              return (
                <li key={entry.id}>
                  {summary && changes.length ? (
                    <details>
                      <summary>{heading}</summary>
                      <dl>
                        {changes.map((kind) => {
                          const ids = summary.ids[kind] ?? [];
                          return (
                            <div key={kind}>
                              <dt>{$tr(changeLabels[kind], number.format(summary.counts[kind]))}</dt>
                              <dd>
                                <ul>{ids.map((nodeId) => <li key={nodeId}><bdi>{(kind === "removed" ? removedNames.get(nodeId) : names.get(nodeId)) || nodeId}</bdi></li>)}</ul>
                                {summary.counts[kind] > ids.length && <small>{$tr(m.treeActivityMoreNodes, number.format(summary.counts[kind] - ids.length))}</small>}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    </details>
                  ) : <div>{heading}</div>}
                  <ActionButton
                    className="icon-button tree-activity-delete"
                    disabled={busy || !!deleting}
                    onClick={() => void remove({ activityId: entry.id })}
                    aria-label={$tr(m.treeActivityDelete)}
                    title={$tr(m.treeActivityDelete)}
                  >
                    <Trash2 size={16} aria-hidden />
                  </ActionButton>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <footer className="tree-activity-footer ui-fixed-region">
          {busy && <span role="status">{$tr(m.preparingYourWorkspace)}</span>}
          {deleteError && <p role="alert" className="form-error">{$tr(deleteError)}</p>}
          {error && <ActionButton onClick={() => void load(range, page.next || undefined)}>{$tr(m.treeActivityRetry)}</ActionButton>}
          {page.next && !error && (
            <ActionButton disabled={busy || !!deleting} onClick={() => { if (page.next) void load(range, page.next); }}>
              {$tr(m.showMore)}
            </ActionButton>
          )}
          <ActionButton
            className="button danger tree-activity-clear"
            disabled={busy || !!deleting}
            onClick={() => void remove({ action: "clear" })}
          >
            <Eraser size={16} aria-hidden />
            {$tr(m.treeActivityClear)}
          </ActionButton>
        </footer>
    </div>
  );
}
