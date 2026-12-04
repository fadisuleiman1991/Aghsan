"use client";
import {
  folderDescendants,
  folderPath,
  folderSiblings,
} from "../../lib/library-folders";
import { useWorkspace } from "../context";
export default function FolderDialog() {
  const {
    modal,
    run,
    folderForm,
    folderRequest,
    setFolderExpanded,
    setModal,
    $tr,
    setFolderForm,
    folders,
    busy,
  } = useWorkspace();
  if (modal !== "folder") return null;
  const excluded = folderForm.id
    ? folderDescendants(folders, folderForm.id)
    : new Set<string>();
  const siblings = folderSiblings(folders, folderForm.parent || null).filter(
    (f) => f.id !== folderForm.id,
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await folderRequest({
            action: folderForm.id ? "updateFolder" : "folder",
            id: folderForm.id,
            name: folderForm.name,
            color: folderForm.color,
            parent: folderForm.parent || null,
            position: folderForm.position,
          });
          if (folderForm.parent)
            setFolderExpanded((s) => new Set([...s, folderForm.parent]));
          setModal(null);
        });
      }}
    >
      <label>
        {$tr("اسم المجلد")}
        <input
          required
          maxLength={200}
          value={folderForm.name}
          onChange={(e) =>
            setFolderForm({ ...folderForm, name: e.target.value })
          }
        />
      </label>
      <div className="form-grid">
        <label>
          {$tr("لون المجلد")}
          <input
            type="color"
            value={folderForm.color}
            onChange={(e) =>
              setFolderForm({ ...folderForm, color: e.target.value })
            }
          />
        </label>
      </div>
      <label>
        {$tr("المجلد الأصل")}
        <select
          value={folderForm.parent}
          onChange={(e) =>
            setFolderForm({
              ...folderForm,
              parent: e.target.value,
              position: folderSiblings(folders, e.target.value || null).filter(
                (f) => f.id !== folderForm.id,
              ).length,
            })
          }
        >
          <option value="">{$tr("المكتبة الرئيسية")}</option>
          {folders
            .filter((f) => !excluded.has(f.id))
            .map((f) => (
              <option key={f.id} value={f.id}>
                {folderPath(folders, f.id)}
              </option>
            ))}
        </select>
      </label>
      <p className="muted">
        {$tr("تغيير المجلد الأصل ينقل المجلد مع جميع مجلداته الفرعية وأشجاره.")}
      </p>
      <button className="button primary full" disabled={busy}>
        {$tr(folderForm.id ? "حفظ المجلد" : "إنشاء المجلد")}
      </button>
    </form>
  );
}
