"use client";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { messages } from "../../../shared/i18n/translations";
import RequiredMark from "../../../shared/ui/RequiredMark";
import CountLabel from "../../../shared/ui/CountLabel";
import ActionButton from "../../../shared/ui/ActionButton";
import { DatabaseBackup, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../../infrastructure/browser/workspace-api";
import { useWorkspace } from "../../../workspace/context";
type Backup = {
  id: string;
  created: number;
  trees: { id: string; name: string; nodes: number }[];
  media: number;
  users: number;
};
export default function BackupsDialog() {
  const { confirmAction } = useAppPrompts();
  const { $tr, language, workspace, openTree, dirty } = useWorkspace();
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
        <span>{$tr(messages.recoveryPoint)}<RequiredMark /></span>
        <FieldMenu
          disabled={busy}
          aria-required="true"
          value={selected}
          onValueChange={fieldValue => {
            setSelected(fieldValue);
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
        </FieldMenu>
      </label>
      {!busy && !backups.length && <p>{$tr(messages.noCompletedBackupsYet)}</p>}
      {backup && (
        <>
          <label>
            <span>{$tr(messages.treeToRestore)}<RequiredMark /></span>
            <FieldMenu
              disabled={busy}
              aria-required="true"
              value={treeId}
              onValueChange={fieldValue => {
                setTreeId(fieldValue);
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
            </FieldMenu>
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
            onClick={async () => {
              if (dirty) {
                setError(messages.saveYourCurrentChangesBeforeRestoring);
                return;
              }
              if (
                !(await confirmAction(
                  $tr(messages.createANewPrivateCopyOfThis), false,
                  { submitLabel: $tr(messages.restoreAsAPrivateCopy) },
                ))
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
