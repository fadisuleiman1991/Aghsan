"use client";
import CountLabel from "./ui/CountLabel";
import ActionButton from "./ui/ActionButton";
import { DatabaseBackup, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api";
import { useWorkspace } from "../context";
type Backup = {
  id: string;
  created: number;
  trees: { id: string; name: string; nodes: number }[];
  media: number;
  users: number;
};
export default function BackupsDialog() {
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
      setError(e instanceof Error ? e.message : "Backup failed");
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
          "النسخ خاصة بالأدمن وتشمل البيانات والصور. الاستعادة تنشئ شجرة خاصة جديدة ولا تستبدل الأشجار الحالية.",
        )}
      </p>
      <p className="service-note">
        {$tr(
          "نحتفظ بـ 14 نسخة على الأقل، وبكل النسخ الأحدث من 14 يومًا. تُنظّف أجزاء الحفظ غير المستخدمة بعد 24 ساعة فقط.",
        )}
      </p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <div className="backup-actions">
        <ActionButton
          className="button primary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await api("/api/backups", { action: "create" });
              await load();
              setNotice(
                $tr(
                  "تم إنشاء النسخة والتحقق منها وتنظيف الإصدارات القديمة بأمان.",
                ),
              );
            })
          }
        >
          <DatabaseBackup size={17} />
          {$tr("نسخ احتياطي الآن")}
        </ActionButton>
        <ActionButton
          className="button"
          disabled={busy}
          onClick={() => run(load)}
        >
          <RefreshCw size={17} />
          {$tr("تحديث القائمة")}
        </ActionButton>
      </div>
      <label>
        {$tr("نقطة الاستعادة")}
        <select
          disabled={busy}
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value);
            setTreeId("");
            setPreview(null);
          }}
        >
          <option value="">{$tr("اختر نسخة احتياطية")}</option>
          {backups.map((b) => (
            <option key={b.id} value={b.id}>
              {new Date(b.created).toLocaleString(language)} · {b.trees.length}{" "}
              {$tr("شجرة")} · {b.media} {$tr("صورة")}
            </option>
          ))}
        </select>
      </label>
      {!busy && !backups.length && <p>{$tr("لا توجد نسخ مكتملة بعد.")}</p>}
      {backup && (
        <>
          <label>
            {$tr("الشجرة المراد استعادتها")}
            <select
              disabled={busy}
              value={treeId}
              onChange={(e) => {
                setTreeId(e.target.value);
                setPreview(null);
              }}
            >
              <option value="">{$tr("اختر شجرة")}</option>
              {backup.trees.map((t) => (
                <option key={t.id} value={t.id}>
                  <bdi>{t.name}</bdi> ·{" "}
                  <CountLabel count={t.nodes} label={$tr("عقدة")} />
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
            {$tr("فحص ومعاينة الاستعادة")}
          </button>
        </>
      )}
      {preview && (
        <div className="plan-preview">
          <h3>
            <bdi>{preview.name}</bdi>
          </h3>
          <p>
            <CountLabel count={preview.nodes} label={$tr("عقدة")} />
          </p>
          <button
            className="button primary full"
            disabled={busy}
            onClick={() => {
              if (dirty) {
                setError($tr("احفظ تغييراتك الحالية قبل الاستعادة."));
                return;
              }
              if (
                !confirm(
                  $tr(
                    "إنشاء نسخة خاصة جديدة من هذه الشجرة؟ لن تُستبدل البيانات الحالية.",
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
                setNotice($tr("تمت استعادة الشجرة كنسخة خاصة جديدة."));
              });
            }}
          >
            {$tr("استعادة كنسخة خاصة")}
          </button>
        </div>
      )}
    </div>
  );
}
