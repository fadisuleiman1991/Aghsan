"use client";
import {CompactField} from "../../../../shared/ui/CompactField";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Bell, UserRound } from "lucide-react";
import { useWorkspace } from "../../../../workspace/context";
import { api } from "../../../../infrastructure/browser/workspace-api";
import { messages as m } from "../../../../shared/i18n/translations";
import { usePreferences } from "../../../preferences/preferences";
import LabelTranslations from "../../../../shared/ui/LabelTranslations";
import {
  libraryName,
  type LocalizedLibraryName,
} from "../../../../domain/library/localized-library-name";
import Dialog, { DialogAdvanced, DialogAdvancedToggle } from "../../../../shared/ui/Dialog";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import type { User } from "../../../../shared/accounts/user";
import { isAssignableTask } from "../../../../domain/trees/tasks";
import type { Node, Tree } from "../../../../domain/trees/model";

type Kind = { id: string; name: string; color: string; localizedName?: LocalizedLibraryName };
type Entry = {
  nodeId: string;
  typeId: string | null;
  assigneeId: string | null;
  hasUnavailableAssignee?: boolean;
};
type Data = {
  types: Kind[];
  entries: Entry[];
  candidates: { id: string; name: string }[];
  canAssign: boolean;
  canEditType: boolean;
  canManageTypes: boolean;
};

const endpoint = "/api/task-collaboration";

export function useTaskCollaboration(
  tree: Tree | null,
  user: Pick<User, "id" | "must_change"> | null,
  isTaskTree: boolean,
) {
  const treeId =
    user && !user.must_change && isTaskTree && tree && !isMetaTree(tree) ? tree.id : undefined;
  const key = treeId && user?.id + ":" + treeId;
  const [snapshot, setSnapshot] = useState<{ key: string; data: Data }>();
  const [refresh, setRefresh] = useState(0);
  const [target, setTarget] = useState("");
  useEffect(() => {
    setTarget("");
  }, [key]);
  useEffect(() => {
    if (!key || !treeId) return;
    let cancelled = false;
    api(endpoint + "?treeId=" + encodeURIComponent(treeId))
      .then((data) => {
        if (
          !cancelled &&
          Array.isArray(data.entries) &&
          Array.isArray(data.types) &&
          Array.isArray(data.candidates)
        )
          setSnapshot({ key, data });
      })
      .catch(() => {
        if (!cancelled) setSnapshot(undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [key, treeId, tree?.version, refresh]);
  const data = key && snapshot?.key === key ? snapshot.data : null;
  const rows = useMemo(() => new Map(data?.entries.map((row) => [row.nodeId, row])), [data]);
  const names = useMemo(
    () => new Map(data?.candidates.map((person) => [person.id, person.name])),
    [data],
  );
  const node = data && tree?.nodes.find((node) => node.id === target);
  const assignee = useMemo(
    () =>
      data
        ? (task: Node, t: (s: string) => string) => {
            if (!isAssignableTask(task)) return "";
            const entry = rows.get(task.id);
            if (entry?.hasUnavailableAssignee) return t(m.collabAssigneeUnavailable);
            if (!entry?.assigneeId || !names.has(entry.assigneeId)) return "";
            return names.get(entry.assigneeId) || t(m.collabTaskUnnamed);
          }
        : undefined,
    [data, rows, names],
  );
  return {
    data,
    rows,
    assignee,
    edit: setTarget,
    node,
    close: () => setTarget(""),
    change: async (body: Record<string, unknown>) => {
      if (!treeId || !node) return;
      await api(endpoint, { ...body, treeId, nodeId: node.id });
      setRefresh((n) => n + 1);
    },
  };
}

export function TaskCollaborationLayer({ children }: { children: ReactNode }) {
  const {
    taskCollaboration: { data, rows, node, close, change },
    tree,
    $tr,
  } = useWorkspace();
  return (
    <>
      {children}
      {data && node && tree && (
        <TaskEditor
          key={tree.id + ":" + node.id}
          data={data}
          row={rows.get(node.id)}
          title={node.name}
          close={close}
          change={change}
          t={$tr}
        />
      )}
    </>
  );
}

export function TaskCollaborationFields({ node }: { node: Node }) {
  const { $tr, taskCollaboration } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const state = taskCollaboration;
  if (!state?.data || !isAssignableTask(node)) return null;
  const entry = state.rows.get(node.id);
  const type = state.data.types.find((item) => item.id === entry?.typeId);
  const name = entry?.assigneeId ? state.assignee?.(node, $tr) : "";
  if (!type && !name && !state.data.canAssign && !state.data.canEditType) return null;
  return (
    <div className="task-collab-summary">
      {type && (
        <span>
          <span style={{ color: type.color }} aria-hidden="true">
            ●{" "}
          </span>
          <bdi>{libraryName(type, activeLanguage)}</bdi>
        </span>
      )}
      {name && <bdi>{name}</bdi>}
      {(state.data.canAssign || state.data.canEditType) && (
        <button
          className="icon-button"
          type="button"
          aria-label={$tr(m.collabTaskFields)}
          title={$tr(m.collabTaskFields)}
          aria-haspopup="dialog"
          onDoubleClick={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            state.edit(node.id);
          }}
        >
          <UserRound size={15} />
        </button>
      )}
    </div>
  );
}
function TaskEditor({
  data,
  row,
  title,
  t,
  close,
  change,
}: {
  data: Data;
  row?: Entry;
  title: string;
  t(s: string): string;
  close(): void;
  change(action: Record<string, unknown>): Promise<void>;
}) {
  const { activeLanguage } = usePreferences();
  const [localizedName, setLocalizedName] = useState<LocalizedLibraryName>();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#226D55");
  const [kind, setKind] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function mutate(action: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await change(action);
    } catch (e) {
      setError(e instanceof Error ? e.message : m.couldNotCompleteTheOperation);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      expandable={data.canManageTypes}
      title={
        <>
          {t(m.collabTaskFields)} · <bdi>{title}</bdi>
        </>
      }
      onCloseRequest={close}
      busy={busy}
      className="modal task-collab-dialog"
    >
      {data.canManageTypes && (
        <LabelTranslations
          rows={[{ id: kind, name, localizedName }]}
          label={m.collabTaskType}
          limit={80}
          disabled={busy}
          onChange={(apply) => setLocalizedName((local) => apply(kind, name, local))}
        />
      )}
      {error && <p role="alert">{t(error)}</p>}
      {data.canAssign && (
        <CompactField label={t(m.collabTaskAssignee)}>
              <FieldMenu
            disabled={busy}
            value={row?.assigneeId ?? (row?.hasUnavailableAssignee ? "unavailable" : "")}
            onValueChange={(id) =>
              void mutate({
                action: "assign",
                assigneeId: id || null,
                expectedAssigneeId: row?.assigneeId ?? null,
              })
            }
          >
            <option value="">{t(m.collabTaskNone)}</option>
            {row?.hasUnavailableAssignee && (
              <option value="unavailable" disabled>
                {t(m.collabAssigneeUnavailable)}
              </option>
            )}
            {data.candidates.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name || t(m.collabTaskUnnamed)}
              </option>
            ))}
          </FieldMenu>
        </CompactField>
      )}
      {data.canEditType && (
        <CompactField label={t(m.collabTaskType)}>
              <FieldMenu
            disabled={busy}
            value={row?.typeId ?? ""}
            onValueChange={(id) => void mutate({ action: "setType", typeId: id || null })}
          >
            <option value="">{t(m.collabTaskNone)}</option>
            {data.types.map((item) => (
              <option value={item.id} key={item.id}>
                {libraryName(item, activeLanguage)}
              </option>
            ))}
          </FieldMenu>
        </CompactField>
      )}
      {data.canManageTypes && <DialogAdvancedToggle />}
      {data.canManageTypes && (
        <DialogAdvanced revealWhen={!!error}>
          <form
            className="task-collab-controls"
            onSubmit={(event) => {
              event.preventDefault();
              void mutate({
                action: "saveType",
                id: kind || undefined,
                name,
                color,
                localizedName: localizedName?.source === name.trim() ? localizedName : null,
              });
            }}
          >
            <FieldMenu
              value={kind}
              onValueChange={(id) => {
                const type = data.types.find((item) => item.id === id);
                setKind(id);
                setName(type?.name || "");
                setLocalizedName(type?.localizedName);
                setColor(type?.color || "#226D55");
              }}
            >
              <option value="">{t(m.collabTaskAddType)}</option>
              {data.types.map((item) => (
                <option key={item.id} value={item.id}>
                  {libraryName(item, activeLanguage)}
                </option>
              ))}
            </FieldMenu>
            <input
              placeholder={t(m.collabTaskType)}
              aria-label={t(m.collabTaskType)}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
            />
            <input
              type="color"
              aria-label={t(m.color)}
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
            <button type="submit" className="primary" disabled={busy || !name.trim()}>
              {t(m.save)}
            </button>
          </form>
        </DialogAdvanced>
      )}
    </Dialog>
  );
}

type Notice = { id: number; kind: "assigned" | "removed"; taskName: string; readAt: number | null };
export function TaskAssignmentNotices() {
  const { user, $tr } = useWorkspace();
  const id = user && !user.must_change ? user.id : "";
  const [inbox, setInbox] = useState<{ id: string; data: Notice[] }>();
  const [open, setOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const load = () =>
      api(endpoint + "?notices=1")
        .then((result) => {
          if (!cancelled)
            setInbox({ id, data: Array.isArray(result.notices) ? result.notices : [] });
        })
        .catch(() => undefined);
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [id, refresh]);
  const data = inbox?.id === id ? inbox.data : [];
  if (!data.length) return null;
  const unread = data.filter((n) => !n.readAt).length;
  return (
    <>
      <button
        className="icon-button task-notices-toggle"
        type="button"
        title={$tr(m.collabTaskNotices)}
        aria-label={$tr(m.collabTaskNotices) + " " + unread}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          setRefresh((n) => n + 1);
        }}
      >
        <Bell size={17} />
        {!!unread && <span className="task-notices-dot" />}
      </button>
      {open && (
        <Dialog
          open
          title={$tr(m.collabTaskNotices)}
          onCloseRequest={() => setOpen(false)}
          className="modal"
        >
          {data.map((notice) => (
            <div key={notice.id} className="task-collab-summary">
              <span>
                {$tr(notice.kind === "assigned" ? m.collabTaskAssigned : m.collabTaskRemoved)}:{" "}
                <bdi>{notice.taskName}</bdi>
              </span>
              {!notice.readAt && (
                <button
                  type="button"
                  onClick={() => {
                    void api(endpoint, { action: "readNotice", id: notice.id })
                      .then(() => setRefresh((n) => n + 1))
                      .catch(() => undefined);
                  }}
                >
                  {$tr(m.collabTaskRead)}
                </button>
              )}
            </div>
          ))}
        </Dialog>
      )}
    </>
  );
}
