"use client";
import { messages } from "../../../shared/i18n/translations";
import CountLabel from "../../../shared/ui/CountLabel";
import ActionButton from "../../../shared/ui/ActionButton";
import { DatabaseBackup, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../../infrastructure/browser/workspace-api";
import { useBackupsState } from "../../../workspace/context";
type Backup = {
  id: string;
  created: number;
  trees: { id: string; name: string; nodes: number }[];
  media: number;
  users: number;
};
export default function BackupsDialog() {
  const { $tr, language, workspace, openTree, dirty } = useBackupsState();
  const [backups, setBackups] = useState<Backup[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [selected, setSelected] = useState(""),
    [treeId, setTreeId] = useState(""),
    [preview, setPreview] = useState<{ name: string; nodes: number } | null>(
      null,
    );
  async function load() {
    const result = await api("/api/backups");
    setBackups(result.backups);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.couldNotCompleteTheOperation);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void run(load);
  }, []);
  const backup = backups.find((b) => b.id === selected);
  return (
    <div className="backups-panel">
      <p>
        {$tr(
          messages.backupsArePrivateToTheAdminAnd,
        )}
      </p>
      <p className="service-note">
        {$tr(
          messages.atLeast14BackupsAreRetainedPlus,
        )}
      </p>
      {error && (
        <p role="alert" className="form-error">
          {$tr(error)}
        </p>
      )}
      {notice && <p role="status">{$tr(notice)}</p>}
      <div className="backup-actions">
        <ActionButton
          className="button primary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await api("/api/backups", { action: "create" });
              await load();
              setNotice(
                messages.backupCreatedAndVerifiedOldRevisionsSafely,
              );
            })
          }
        >
          <DatabaseBackup size={17} />
          {$tr(messages.backUpNow)}
        </ActionButton>
        <ActionButton
          className="button"
          disabled={busy}
          onClick={() => run(load)}
        >
          <RefreshCw size={17} />
          {$tr(messages.refreshList)}
        </ActionButton>
      </div>
      <label>
        {$tr(messages.recoveryPoint)}
        <select
          disabled={busy}
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value);
            setTreeId("");
            setPreview(null);
          }}
        >
          <option value="">{$tr(messages.chooseABackup)}</option>
          {backups.map((b) => (
            <option key={b.id} value={b.id}>
              {new Date(b.created).toLocaleString(language)} · {b.trees.length}{" "}
              {$tr(messages.tree2)} · {b.media} {$tr(messages.image2)}
            </option>
          ))}
        </select>
      </label>
      {!busy && !backups.length && <p>{$tr(messages.noCompletedBackupsYet)}</p>}
      {backup && (
        <>
          <label>
            {$tr(messages.treeToRestore)}
            <select
              disabled={busy}
              value={treeId}
              onChange={(e) => {
                setTreeId(e.target.value);
                setPreview(null);
              }}
            >
              <option value="">{$tr(messages.chooseATree)}</option>
              {backup.trees.map((t) => (
                <option key={t.id} value={t.id}>
                  <bdi>{t.name}</bdi> ·{" "}
                  <CountLabel count={t.nodes} label={$tr(messages.nodes)} />
                </option>
              ))}
            </select>
          </label>
          <button
            className="button full"
            disabled={busy || !treeId}
            onClick={() =>
              run(async () =>
                setPreview(
                  await api("/api/backups", {
                    action: "preview",
                    backupId: selected,
                    treeId,
                  }),
                ),
              )
            }
          >
            {$tr(messages.verifyAndPreviewRestore)}
          </button>
        </>
      )}
      {preview && (
        <div className="plan-preview">
          <h3>
            <bdi>{preview.name}</bdi>
          </h3>
          <p>
            <CountLabel count={preview.nodes} label={$tr(messages.nodes)} />
          </p>
          <button
            className="button primary full"
            disabled={busy}
            onClick={() => {
              if (dirty) {
                setError(messages.saveYourCurrentChangesBeforeRestoring);
                return;
              }
              if (
                !confirm(
                  $tr(
                    messages.createANewPrivateCopyOfThis,
                  ),
                )
              )
                return;
              void run(async () => {
                const result = await api("/api/backups", {
                  action: "restore",
                  backupId: selected,
                  treeId,
                  confirm: "RESTORE PRIVATE COPY",
                });
                setPreview(null);
                await workspace();
                await openTree(result.id);
                setNotice(messages.treeRestoredAsANewPrivateCopy);
              });
            }}
          >
            {$tr(messages.restoreAsAPrivateCopy)}
          </button>
        </div>
      )}
    </div>
  );
}
