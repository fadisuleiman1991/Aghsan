"use client";
import AccountAvatarPhoto from "../../accounts/components/AccountAvatarPhoto";
import { useId, useRef, useState, type CSSProperties } from "react";
import ActionButton from "../../../shared/ui/ActionButton";
import DropFeedback from "../../../shared/ui/DropFeedback";
import LibraryResizeHandle from "./LibraryResizeHandle";
import { messages } from "../../../shared/i18n/translations";
import { useSettings, useDeviceState } from "../../preferences/settings-store";
import { Bell, ChevronLeft, LogIn, LogOut, Plus, Settings, X, UserRound, RefreshCw } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import AghsanMark from "../../../shared/ui/AghsanMark";
import CompactLibrary from "./CompactLibrary";
import LibraryCatalog from "./LibraryCatalog";
import LibraryRootToggle from "./LibraryRootToggle";
import LibrarySearch from "./LibrarySearch";
import { TaskAssignmentNotices } from "../../tree-editor/components/tasks/TaskCollaboration";
import { displayAccountName, displayProfileKey } from "../../../shared/accounts/display-profile";
import { usePreferences } from "../../preferences/preferences";
import { useInterfaceProfile } from "../../preferences/hooks/useInterfaceProfile";
import type { SystemTreeDestination } from "../../app-management/system-tree-options";
import { useLibraryView } from "../hooks/useLibraryView";

export default function LibrarySidebar({
  desktop = false,
  recoveryRequests = 0,
  onCreateTree,
  onOpenSystemTree,
  activeSystemTree,
}: {
  desktop?: boolean;
  recoveryRequests?: number;
  onCreateTree?: (action: () => void) => void;
  onOpenSystemTree?: (destination: SystemTreeDestination) => void;
  activeSystemTree?: SystemTreeDestination | null;
}) {
  const {
    goHome,
    libraryDropProps,
    libraryDropTarget,
    libraryZone,
    libraryItemDropProps,
    librarySearch,
    setLibrarySearch,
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
    refreshLibraries,
    libraryRefreshing,
    busy,
    loading,
  } = useWorkspace();
  const [width, setWidth] = useDeviceState<number | null>("libraryWidth", null);
  const [collapsed, setCollapsed] = useDeviceState("libraryCollapsed", false);
  const [libraryRootOpen, setLibraryRootOpen] = useState(true);
  const catalogId = useId();
  const surface = useRef<HTMLElement>(null);
  const [previewCompact, setPreviewCompact] = useState<boolean | null>(null);
  const collapsedAppearance = desktop ? (previewCompact ?? collapsed) : collapsed;
  const compact = desktop && collapsedAppearance;
  function createTree() {
    if (!protect()) return;
    setNewTree({ name: "", type: "content", folder: "" });
    setModal("tree");
  }
  function toggleLibraryRoot() {
    setLibraryRootOpen(!libraryRootOpen);
    setFolderExpanded(new Set());
  }
  function expandLibraryRoot() {
    setLibraryRootOpen(true);
    setFolderExpanded(new Set(folders.map((folder) => folder.id)));
  }
  const { libraryView } = useLibraryView(user?.id || "guest");
  const { shows } = useInterfaceProfile();
  const stemNavigation = shows("administration") ? onOpenSystemTree : undefined;
  const { ready, owner, values } = useSettings();
  const { activeLanguage } = usePreferences();
  const name = user
    ? displayAccountName(
        ready && owner === user.id ? values[displayProfileKey] : undefined,
        activeLanguage,
        user.email,
      )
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
        ref={surface}
        id="workspace-library-sidebar"
        data-focus-group="library"
        className={
          "sidebar " +
          (sidebar ? "mobile-open " : "") +
          (collapsedAppearance ? "sidebar-collapsed" : "")
        }
        data-desktop-compact={compact || undefined}
        style={
          desktop && typeof width === "number" && Number.isFinite(width)
            ? ({ "--ui-library-user-width": width + "px" } as CSSProperties)
            : undefined
        }
      >
        <DropFeedback
          surface={surface}
          target="[data-drop-invalid=true]"
          text={libraryZone?.reason ? $tr(libraryZone.reason) : undefined}
        />
        <div className="sidebar-header-actions">
          <button
            type="button"
            className="icon-button library-refresh"
            aria-label={$tr(messages.refreshLibraries)}
            title={$tr(messages.refreshLibraries)}
            disabled={busy || loading || libraryRefreshing}
            aria-busy={!!libraryRefreshing}
            onClick={() => void refreshLibraries()}
          >
            <RefreshCw size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button sidebar-collapse-toggle"
            aria-label={$tr(collapsedAppearance ? messages.expandLibrary : messages.collapseLibrary)}
            title={$tr(collapsedAppearance ? messages.expandLibrary : messages.collapseLibrary)}
            aria-expanded={!collapsedAppearance}
            onClick={() => setCollapsed((value) => !value)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="mobile-only icon-button sidebar-close"
            aria-label={$tr(messages.closeLibrary)}
            title={$tr(messages.closeLibrary)}
            onClick={() => setSidebar(false)}
          >
            <X size={18} />
          </button>
        </div>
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
          </div>
          <div className="library-tools">
            <button
              className="new-tree primary"
              aria-label={$tr(messages.newTree)}
              title={$tr(messages.newTree)}
              onClick={() => (onCreateTree ? onCreateTree(createTree) : createTree())}
            >
              <Plus size={18} />
            </button>
            <LibrarySearch value={librarySearch} onValueChange={setLibrarySearch} t={$tr} />
          </div>
          {(libraryView === "folders" || compact) && (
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
        <nav
          {...libraryItemDropProps?.("")}
          className="library ui-scroll-region"
          id={catalogId}
          hidden={compact || (libraryView === "folders" && !libraryRootOpen)}
        >
          {!compact && <LibraryCatalog view={libraryView} onOpenSystemTree={stemNavigation} activeSystemTree={activeSystemTree} />}
        </nav>
        {compact && <CompactLibrary onOpenSystemTree={stemNavigation} activeSystemTree={activeSystemTree} />}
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
                  {user.must_change ? (
                    Array.from(name)[0]?.toLocaleUpperCase() || <UserRound size={17} />
                  ) : (
                    <AccountAvatarPhoto id={user.id} language={activeLanguage}>
                      {Array.from(name)[0]?.toLocaleUpperCase() || <UserRound size={17} />}
                    </AccountAvatarPhoto>
                  )}
                </span>
                <span className="account-copy">
                  <strong className="account-name">
                    <bdi>{name}</bdi>
                  </strong>
                  {user.role === "admin" && (
                    <span className="account-role">{$tr(messages.workspaceAdministrator)}</span>
                  )}
                </span>
              </button>
            ) : (
              <>
                <span className="avatar" aria-hidden="true">
                  <UserRound size={17} />
                </span>
                <div className="account-placeholder" aria-hidden="true" />
              </>
            )}
            {user?.role === "admin" && !user.must_change && recoveryRequests > 0 && (
              <button
                type="button"
                className="icon-button library-recovery-notice"
                title={$tr(messages.adminRecoveryRequests) + ": " + recoveryRequests}
                aria-label={$tr(messages.adminRecoveryRequests) + ": " + recoveryRequests}
                aria-haspopup="dialog"
                onClick={() => setModal("adminUsers")}
              >
                <Bell size={17} aria-hidden="true" />
              </button>
            )}
            <TaskAssignmentNotices />
            <button
              type="button"
              className="icon-button library-settings-toggle"
              title={$tr(messages.workspaceSettings)}
              aria-label={$tr(messages.workspaceSettings)}
              aria-haspopup="dialog"
              onClick={() => setModal("settings")}
            >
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
        {desktop && (
          <LibraryResizeHandle
            label={$tr(messages.resizeLibrary)}
            onPreview={setPreviewCompact}
            onCommit={(next) => {
              if (next !== null) setWidth(next);
              setCollapsed(next === null);
            }}
            onReset={() => {
              setWidth(null);
              setCollapsed(false);
            }}
          />
        )}
      </aside>
    </>
  );
}
