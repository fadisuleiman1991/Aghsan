"use client";
import { useDeviceState } from "../../settings-store";
import ActionButton from "./ui/ActionButton";
import {
  ChevronLeft,
  GitBranch,
  FolderOpen,
  LogIn,
  LogOut,
  Mail,
  Plus,
  Save,
  Search,
  Settings2,
  Shield,
  Upload,
  X,
} from "lucide-react";
import { api } from "../api";
import { useWorkspace } from "../context";
import LibraryCatalog from "./LibraryCatalog";
import { useLibraryView } from "../hooks/useLibraryView";
import type { LibraryView } from "../../lib/library-view";

export default function LibrarySidebar() {
  const {
    goHome,
    logout,
    libraryDropProps,
    libraryDropTarget,
    startImport,
    sidebar,
    $tr,
    setSidebar,
    protect,
    setNewTree,
    setModal,
    librarySearch,
    setLibrarySearch,
    user,
    newFolder,
    trees,
    tree,
    openTree,
    types,
    owned,
    dirty,
    run,
    setTree,
    setDirty,
    workspace,
  } = useWorkspace();
  const [collapsed, setCollapsed] = useDeviceState("libraryCollapsed", false);
  const { libraryView, setLibraryView } = useLibraryView(user?.id || "guest");
  return (
    <>
      {sidebar && (
        <button
          className="sidebar-backdrop"
          aria-label={$tr("إغلاق المكتبة")}
          onClick={() => setSidebar(false)}
        />
      )}
      <aside className={"sidebar " + (sidebar ? "mobile-open " : "") + (collapsed ? "sidebar-collapsed" : "")}>
        <button
          type="button"
          className="icon-button sidebar-collapse-toggle"
          aria-label={$tr(collapsed ? "توسيع المكتبة" : "طي المكتبة")}
          title={$tr(collapsed ? "توسيع المكتبة" : "طي المكتبة")}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((value) => !value)}
        ><ChevronLeft size={18} /></button>
        <div className="sidebar-top ui-fixed-region">
          <div className="brand">
            <button
              type="button"
              className="brand-mark"
              aria-label={$tr("الصفحة الرئيسية")}
              title={$tr("الصفحة الرئيسية")}
              onClick={goHome}
            >
              <GitBranch size={26} />
            </button>
            <div>
              <strong>{$tr("أغصان")}</strong>
              <span>{$tr("التمثيل الشجري للبيانات")}</span>
            </div>
            <button
              className="mobile-only icon-button sidebar-close"
              aria-label={$tr("إغلاق المكتبة")}
              onClick={() => setSidebar(false)}
            >
              <X />
            </button>
          </div>
          <div className="library-tools">
            <button
              className="new-tree primary"
              aria-label={$tr("شجرة جديدة")}
              title={$tr("شجرة جديدة")}
              onClick={() => {
                if (protect()) {
                  setNewTree({ name: "", type: "content", folder: "" });
                  setModal("tree");
                }
              }}
            >
              <Plus size={18} />
            </button>
            <div className="library-search">
              <Search size={15} />
              <input
                aria-label={$tr("بحث في المكتبة")}
                placeholder={$tr("ابحث في المكتبة\u2026")}
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
              />
            </div>
          </div>
          <label className="library-view-select">
            {$tr("عرض الأشجار حسب")}
            <select
              aria-label={$tr("عرض الأشجار حسب")}
              value={libraryView}
              onChange={(e) => setLibraryView(e.target.value as LibraryView)}
            >
              <option value="visibility">{$tr("الرؤية")}</option>
              <option value="type">{$tr("النوع")}</option>
              <option value="folders">{$tr("المجلدات")}</option>
            </select>
          </label>
          {libraryView === "folders" && (
            <div
              className={
                "library-label main-library-label" +
                (libraryDropTarget === null ? " library-drop-active" : "")
              }
              {...libraryDropProps(null)}
            >
              <span className="library-root-name">
                <FolderOpen size={17} />
                {$tr("المكتبة الرئيسية")}
              </span>
              <button
                className="icon-button library-add"
                aria-label={$tr("إضافة مجلد")}
                title={$tr("إضافة مجلد")}
                onClick={() => newFolder()}
              >
                <Plus size={18} />
              </button>
            </div>
          )}
        </div>
        <nav className="library ui-scroll-region">
          <LibraryCatalog view={libraryView} />
        </nav>
        <div className="sidebar-bottom ui-fixed-region">
          <ActionButton aria-label={$tr("استيراد")} title={$tr("استيراد")}
            onClick={() => {
              startImport(false);
            }}
          >
            <Upload size={17} />
            <span className="sidebar-action-label">{$tr("استيراد")}</span>
          </ActionButton>
          <ActionButton aria-label={$tr("إدارة الأنواع")} title={$tr("إدارة الأنواع")}
            onClick={() => {
              if (protect()) setModal("types");
            }}
          >
            <Settings2 size={17} />
            <span className="sidebar-action-label">{$tr("إدارة الأنواع")}</span>
          </ActionButton>
          {user?.role === "admin" && (
            <ActionButton aria-label={$tr("طلبات النشر")} title={$tr("طلبات النشر")} onClick={() => setModal("approvals")}>
              <Shield size={17} />
              <span className="sidebar-action-label">{$tr("طلبات النشر")}</span>
              <span className="badge">
                {trees.filter((t) => t.pending).length}
              </span>
            </ActionButton>
          )}
          {user?.role === "admin" && (
            <ActionButton aria-label={$tr("النسخ الاحتياطي والاستعادة")} title={$tr("النسخ الاحتياطي والاستعادة")} onClick={() => setModal("backups")}>
              <Save size={17} />
              <span className="sidebar-action-label">{$tr("النسخ الاحتياطي والاستعادة")}</span>
            </ActionButton>
          )}
          {user && (
            <ActionButton aria-label={$tr("إعدادات الحساب")} title={$tr("إعدادات الحساب")} onClick={() => setModal("account")}>
              <Mail size={16} />
              <span className="sidebar-action-label">{$tr("إعدادات الحساب")}</span>
            </ActionButton>
          )}
          <div className="account">
            <span className="avatar">
              {user?.email[0].toUpperCase() || $tr("ز")}
            </span>
            <div>
              <strong>
                {user
                  ? user.role === "admin"
                    ? $tr("مدير المساحة")
                    : $tr("حساب شخصي")
                  : $tr("زائر")}
              </strong>
              <span
                className={user ? "account-email" : undefined}
                dir={user ? "ltr" : undefined}
                title={user?.email}
              >
                <bdi>{user?.email || $tr("استكشف الأشجار العامة")}</bdi>
              </span>
            </div>
            {user ? (
              <button
                className="icon-button"
                title={$tr("تسجيل الخروج")}
                onClick={logout}
              >
                <LogOut size={17} />
              </button>
            ) : (
              <button
                className="icon-button"
                title={$tr("تسجيل الدخول")}
                onClick={() => setModal("auth")}
              >
                <LogIn size={18} />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
