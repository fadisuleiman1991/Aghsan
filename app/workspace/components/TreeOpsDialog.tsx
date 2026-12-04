"use client";
import ActionButton from "./ui/ActionButton";
import {
  PanelsTopLeft,
  RotateCcw,
  ClipboardPaste,
  Copy,
  FileDown,
  Globe,
  ListTree,
  MessageSquare,
  Lock,
  Pencil,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../api";
import { useWorkspace } from "../context";

export default function TreeOpsDialog() {
  const {
    activeType,
    resetTreePreferences,
    trees,
    moveLibraryItem,
    busy,
    modal,
    startImport,
    setChatPlan,
    tree,
    setModal,
    openChildModal,
    saveAs,
    $tr,
    owned,
    setTree,
    setDirty,
    folders,
    clipboard,
    paste,
    scope,
    user,
    visibility,
    run,
    workspace,
  } = useWorkspace();
  return (
    modal === "treeOps" &&
    tree && (
      <div className="operation-menu embedded tree-operations-menu">
        <div
          className="operation-group"
          role="group"
          aria-label={$tr("تعديل البيانات")}
        >
          <ActionButton onClick={() => openChildModal("properties")}>
            <ListTree size={18} />
            {$tr("خصائص الشجرة")}
          </ActionButton>
          {owned && (
            <ActionButton
              onClick={() => {
                const name = prompt($tr("اسم الشجرة"), tree.name);
                if (name?.trim()) {
                  setTree({ ...tree, name: name.trim() });
                  setDirty(true);
                  setModal(null);
                }
              }}
            >
              <Pencil />
              {$tr("إعادة تسمية")}
            </ActionButton>
          )}
          {owned && (
            <ActionButton
              onClick={() => {
                setChatPlan(null);
                openChildModal("chat");
              }}
            >
              <MessageSquare size={18} />
              {$tr("مساعد البيانات")}
            </ActionButton>
          )}
        </div>
        <div
          className="operation-group"
          role="group"
          aria-label={$tr("نسخ ونقل")}
        >
          {owned && clipboard && (
            <ActionButton
              onClick={() => {
                paste(scope);
                setModal(null);
              }}
            >
              <ClipboardPaste />
              {$tr("لصق في المستوى الحالي")}
            </ActionButton>
          )}
          <ActionButton
            onClick={() => {
              saveAs();
            }}
          >
            <Copy />
            {$tr("حفظ باسم / نسخة خاصة")}
          </ActionButton>
          <ActionButton
            onClick={() => {
              saveAs(true);
            }}
          >
            <Save />
            {$tr("حفظ نسخة بفلتر العرض الحالي")}
          </ActionButton>
          <ActionButton onClick={() => openChildModal("export")}>
            <FileDown />
            {$tr("تصدير")}
          </ActionButton>
          <ActionButton disabled={!owned} onClick={() => startImport(true)}>
            <Upload />
            {$tr("استيراد")}
          </ActionButton>
        </div>
        <div
          className="operation-group"
          role="group"
          aria-label={$tr("إعدادات العرض")}
        >
          <ActionButton onClick={() => openChildModal("cardFaces")}>
            <PanelsTopLeft />
            {$tr("إعدادات وجهي الشرائح والشبكات")}
          </ActionButton>
          {owned && (
            <label>
              {$tr("لون الشجرة")}
              <input
                type="color"
                aria-label={$tr("لون الشجرة")}
                disabled={busy}
                value={tree.color || activeType.color}
                onChange={(e) => {
                  setTree({ ...tree, color: e.target.value });
                  setDirty(true);
                }}
              />
              <small>{$tr("يُحفظ اللون مع حفظ التغييرات.")}</small>
            </label>
          )}
          {owned && (
            <label>
              {$tr("مجلد الشجرة")}
              <select
                value={tree.folder || ""}
                onChange={(e) => {
                  setTree({ ...tree, folder: e.target.value || null });
                  setDirty(true);
                }}
              >
                <option value="">{$tr("المكتبة الرئيسية")}</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    <bdi>{f.name}</bdi>
                  </option>
                ))}
              </select>
            </label>
          )}
          {!owned &&
            tree.visibility === "public" &&
            user &&
            !user.must_change && (
              <label>
                {$tr("مجلد الشجرة")}
                <select
                  disabled={busy}
                  value={trees.find((t) => t.id === tree.id)?.folder || ""}
                  onChange={(e) =>
                    void moveLibraryItem(
                      { kind: "tree", id: tree.id },
                      e.target.value || null,
                    )
                  }
                >
                  <option value="">{$tr("المكتبة الرئيسية")}</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
        </div>
        <div
          className="operation-group"
          role="group"
          aria-label={$tr("الرؤية")}
        >
          {owned &&
            (tree.visibility === "private" ? (
              user?.role === "admin" ? (
                <ActionButton onClick={() => visibility("approve")}>
                  <Globe />
                  {$tr("نشر للعامة")}
                </ActionButton>
              ) : (
                <ActionButton
                  disabled={!!tree.pending}
                  onClick={() => visibility("requestPublic")}
                >
                  <Globe />{" "}
                  {tree.pending
                    ? $tr("بانتظار موافقة الأدمن")
                    : $tr("طلب النشر للعامة")}
                </ActionButton>
              )
            ) : (
              <ActionButton onClick={() => visibility("private")}>
                <Lock />
                {$tr("تحويل إلى خاصة")}
              </ActionButton>
            ))}
        </div>
        <div
          className="operation-group"
          role="group"
          aria-label={$tr("إجراءات متقدمة")}
        >
          <ActionButton disabled={busy} onClick={resetTreePreferences}>
            <RotateCcw />
            {$tr("استعادة إعدادات هذه الشجرة الافتراضية")}
          </ActionButton>
          {owned && (
            <ActionButton
              className="danger"
              onClick={() => {
                if (
                  confirm(
                    $tr("حذف الشجرة وكل عقدها نهائيًا من قاعدة البيانات؟"),
                  )
                )
                  run(async () => {
                    await api("/api/trees", { id: tree.id }, "DELETE");
                    setTree(null);
                    setDirty(false);
                    setModal(null);
                    await workspace();
                  });
              }}
            >
              <Trash2 />
              {$tr("حذف الشجرة")}
            </ActionButton>
          )}
        </div>
      </div>
    )
  );
}
