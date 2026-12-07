"use client";
import { useId, useState } from "react";
import { messages } from "../../../shared/i18n/translations";
import { useSettings, useDeviceState } from "../../preferences/settings-store";
import {
  ChevronLeft,
  LogIn,
  LogOut,
  Plus,
  Settings,
  X,
  UserRound,
} from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import AghsanMark from "../../../shared/ui/AghsanMark";
import LibraryCatalog from "./LibraryCatalog";
import LibraryRootToggle from "./LibraryRootToggle";
import LibrarySearch from "./LibrarySearch";
import { displayAccountName, displayProfileKey } from "../../accounts/display-profile";
import { usePreferences } from "../../preferences/preferences";
import { useLibraryView } from "../hooks/useLibraryView";

export default function LibrarySidebar() {
  const {
    goHome,
    libraryDropProps,
    libraryDropTarget,
    sidebar,
    $tr,
    setSidebar,
    protect,
    setNewTree,
    setModal,
    user,
    newFolder,
    folders,
    setFolderExpanded,
  } = useWorkspace();
  const [collapsed, setCollapsed] = useDeviceState("libraryCollapsed", false);
  const [libraryRootOpen, setLibraryRootOpen] = useState(true);
  const catalogId = useId();
  function toggleLibraryRoot() {
    setLibraryRootOpen(!libraryRootOpen);
    setFolderExpanded(new Set());
  }
  function expandLibraryRoot() {
    setLibraryRootOpen(true);
    setFolderExpanded(new Set(folders.map((folder) => folder.id)));
  }
  const { libraryView } = useLibraryView(user?.id || "guest");
  const { ready, owner, values } = useSettings();
  const { activeLanguage } = usePreferences();
  const name = user
    ? displayAccountName(ready && owner === user.id ? values[displayProfileKey] : undefined, activeLanguage, user.email)
    : "";
  return (
    <>
      <button
        type="button"
        className="sidebar-backdrop"
        aria-label={$tr(messages.closeLibrary)}
        aria-hidden={!sidebar}
        disabled={!sidebar}
        tabIndex={-1}
        onClick={() => setSidebar(false)}
      />
      <aside
        id="workspace-library-sidebar"
        className={"sidebar " + (sidebar ? "mobile-open " : "") + (collapsed ? "sidebar-collapsed" : "")}
      >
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
              className="brand-home"
              aria-label={$tr(messages.home)}
              title={$tr(messages.home)}
              onClick={goHome}
            >
              <AghsanMark size={26} />
              <span className="brand-copy">
                <strong>{$tr(messages.aghsan)}</strong>
                <span className="brand-subtitle">{$tr(messages.treeDataRepresentation)}</span>
              </span>
            </button>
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
            <LibrarySearch />
          </div>
          {libraryView === "folders" && (
            <div
              className={
                "library-label main-library-label" +
                (libraryDropTarget === null ? " library-drop-active" : "")
              }
              {...libraryDropProps(null)}
            >
              <LibraryRootToggle
                open={libraryRootOpen}
                controls={catalogId}
                onToggle={toggleLibraryRoot}
                onExpandAll={expandLibraryRoot}
              />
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
        <nav className="library ui-scroll-region" id={catalogId} hidden={libraryView === "folders" && !libraryRootOpen}>
          <LibraryCatalog view={libraryView} />
        </nav>
        <div className="sidebar-bottom ui-fixed-region">
          <div className="account">
            {user ? (
              <button
                type="button"
                className="account-identity"
                title={$tr(messages.accountSettings)}
                aria-label={$tr(messages.accountSettings) + ": " + name}
                aria-haspopup="dialog"
                onClick={() => setModal("account")}
              >
                <span className="avatar" aria-hidden="true">
                  {Array.from(name)[0]?.toLocaleUpperCase() || <UserRound size={17} />}
                </span>
                <span className="account-copy">
                  <strong className="account-name"><bdi>{name}</bdi></strong>
                  {user.role === "admin" && <span className="account-role">{$tr(messages.workspaceAdministrator)}</span>}
                </span>
              </button>
            ) : (
              <>
                <span className="avatar" aria-hidden="true"><UserRound size={17} /></span>
                <div className="account-placeholder" aria-hidden="true" />
              </>
            )}
            <button type="button" className="icon-button library-settings-toggle"
              title={$tr(messages.workspaceSettings)} aria-label={$tr(messages.workspaceSettings)}
              aria-haspopup="dialog" onClick={() => setModal("settings")}>
              <Settings size={19} aria-hidden="true" />
            </button>
            {user ? (
              <button
                className="icon-button"
                title={$tr(messages.logOut)}
                aria-label={$tr(messages.logOut)}
                aria-haspopup="dialog"
                onClick={() => setModal("confirmLogout")}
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
