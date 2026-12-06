"use client";
import { messages } from "../../../shared/i18n/translations";
import { useDeviceState } from "../../preferences/settings-store";
import ActionButton from "../../../shared/ui/ActionButton";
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
import { api } from "../../../infrastructure/browser/workspace-api";
import { useLibraryState } from "../../../workspace/context";
import LibraryCatalog from "./LibraryCatalog";
import { useLibraryView } from "../hooks/useLibraryView";
import type { LibraryView } from "../library-view";

export default function LibrarySidebar() {
  const {
    goHome,
    openMetaTree,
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
  } = useLibraryState();
  const [collapsed, setCollapsed] = useDeviceState("libraryCollapsed", false);
  const { libraryView, setLibraryView } = useLibraryView(user?.id || "guest");
  return (
    <>
      {sidebar && (
        <button
          className="sidebar-backdrop"
          aria-label={$tr(messages.closeLibrary)}
          onClick={() => setSidebar(false)}
        />
      )}
      <aside className={"sidebar " + (sidebar ? "mobile-open " : "") + (collapsed ? "sidebar-collapsed" : "")}>
        <button
          type="button"
          className="icon-button sidebar-collapse-toggle"
          aria-label={$tr(collapsed ? messages.expandLibrary : messages.collapseLibrary)}
          title={$tr(collapsed ? messages.expandLibrary : messages.collapseLibrary)}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((value) => !value)}
        ><ChevronLeft size={18} /></button>
        <div className="sidebar-top ui-fixed-region">
          <div className="brand">
            <button
              type="button"
              className="brand-mark"
              aria-label={$tr(messages.home)}
              title={$tr(messages.home)}
              onClick={goHome}
            >
              <GitBranch size={26} />
            </button>
            <div>
              <strong>{$tr(messages.aghsan)}</strong>
              <span>{$tr(messages.treeDataRepresentation)}</span>
            </div>
            <button
              className="mobile-only icon-button sidebar-close"
              aria-label={$tr(messages.closeLibrary)}
              onClick={() => setSidebar(false)}
            >
              <X />
            </button>
          </div>
          <div className="library-tools">
            <button
              className="new-tree primary"
              aria-label={$tr(messages.newTree)}
              title={$tr(messages.newTree)}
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
                aria-label={$tr(messages.searchLibrary)}
                placeholder={$tr(messages.searchTheLibrary)}
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
              />
            </div>
          </div>
          <label className="library-view-select">
            {$tr(messages.groupTreesBy)}
            <select
              aria-label={$tr(messages.groupTreesBy)}
              value={libraryView}
              onChange={(e) => setLibraryView(e.target.value as LibraryView)}
            >
              <option value="visibility">{$tr(messages.visibility)}</option>
              <option value="type">{$tr(messages.type)}</option>
              <option value="folders">{$tr(messages.folders)}</option>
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
                {$tr(messages.mainLibrary)}
              </span>
              <button
                className="icon-button library-add"
                aria-label={$tr(messages.addFolder)}
                title={$tr(messages.addFolder)}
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
          <ActionButton aria-label={$tr(messages.import)} title={$tr(messages.import)}
            onClick={() => {
              startImport(false);
            }}
          >
            <Upload size={17} />
            <span className="sidebar-action-label">{$tr(messages.import)}</span>
          </ActionButton>
          <ActionButton aria-label={$tr(messages.manageTypes)} title={$tr(messages.manageTypes)}
            onClick={() => {
              if (protect()) setModal("types");
            }}
          >
            <Settings2 size={17} />
            <span className="sidebar-action-label">{$tr(messages.manageTypes)}</span>
          </ActionButton>
          {user && (
            <ActionButton aria-label={$tr(messages.advancedManagement)} title={$tr(messages.advancedManagement)} onClick={openMetaTree}>
              <GitBranch size={17} />
              <span className="sidebar-action-label">{$tr(messages.advancedManagement)}</span>
            </ActionButton>
          )}
          {user?.role === "admin" && (
            <ActionButton aria-label={$tr(messages.publicationRequests)} title={$tr(messages.publicationRequests)} onClick={() => setModal("approvals")}>
              <Shield size={17} />
              <span className="sidebar-action-label">{$tr(messages.publicationRequests)}</span>
              <span className="badge">
                {trees.filter((t) => t.pending).length}
              </span>
            </ActionButton>
          )}
          {user?.role === "admin" && (
            <ActionButton aria-label={$tr(messages.backupAndRestore)} title={$tr(messages.backupAndRestore)} onClick={() => setModal("backups")}>
              <Save size={17} />
              <span className="sidebar-action-label">{$tr(messages.backupAndRestore)}</span>
            </ActionButton>
          )}
          {user && (
            <ActionButton aria-label={$tr(messages.accountSettings)} title={$tr(messages.accountSettings)} onClick={() => setModal("account")}>
              <Mail size={16} />
              <span className="sidebar-action-label">{$tr(messages.accountSettings)}</span>
            </ActionButton>
          )}
          <div className="account">
            <span className="avatar">
              {user?.email[0].toUpperCase() || $tr(messages.g)}
            </span>
            <div>
              <strong>
                {user
                  ? user.role === "admin"
                    ? $tr(messages.workspaceAdministrator)
                    : $tr(messages.personalAccount)
                  : $tr(messages.guest)}
              </strong>
              <span
                className={user ? "account-email" : undefined}
                dir={user ? "ltr" : undefined}
                title={user?.email}
              >
                <bdi>{user?.email || $tr(messages.explorePublicTrees)}</bdi>
              </span>
            </div>
            {user ? (
              <button
                className="icon-button"
                title={$tr(messages.logOut)}
                onClick={logout}
              >
                <LogOut size={17} />
              </button>
            ) : (
              <button
                className="icon-button"
                title={$tr(messages.logIn)}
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
