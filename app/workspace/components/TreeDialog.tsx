"use client";
import { useWorkspace } from "../context";

export default function TreeDialog() {
  const {
    modal,
    createTree,
    $tr,
    newTree,
    setNewTree,
    types,
    typeName,
    folders,
    busy,
  } = useWorkspace();
  return (
    modal === "tree" && (
      <form onSubmit={createTree}>
        <label>
          {$tr("اسم الشجرة")}
          <input
            required
            maxLength={200}
            value={newTree.name}
            onChange={(e) => setNewTree({ ...newTree, name: e.target.value })}
          />
        </label>
        <label>
          {$tr("النوع")}
          <select
            value={newTree.type}
            onChange={(e) => setNewTree({ ...newTree, type: e.target.value })}
          >
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.icon} {typeName(t)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {$tr("المجلد")}
          <select
            value={newTree.folder}
            onChange={(e) => setNewTree({ ...newTree, folder: e.target.value })}
          >
            <option value="">{$tr("المكتبة الرئيسية")}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                <bdi>{f.name}</bdi>
              </option>
            ))}
          </select>
        </label>
        <p className="muted">
          {$tr("تُنشأ الشجرة خاصة بك. النشر للعامة يتطلب موافقة الأدمن.")}
        </p>
        <button className="button primary full" disabled={busy}>
          {$tr("إنشاء الشجرة")}
        </button>
      </form>
    )
  );
}
