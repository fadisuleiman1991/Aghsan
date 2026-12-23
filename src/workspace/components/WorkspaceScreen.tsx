"use client";
import { useSpatialFocus, workspaceFocusOrder } from "../../shared/ui/spatial-focus";
import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../../shared/i18n/translations";
import LeaveTreeDialog from "../../features/tree-editor/components/tree-settings/LeaveTreeDialog";
import DraftsDialog from "../../features/drafts/components/DraftsDialog";
import Dialog, { type DialogViewStore } from "../../shared/ui/Dialog";
import ImportFileInput from "../../features/import/components/ImportFileInput";
import TransferInfo from "../../features/export/components/TransferInfo";
import UpdateNotice from "./UpdateNotice";
import { useDesktopWorkspace } from "../hooks/useDesktopWorkspace";
import { useMotion } from "../../shared/motion/useMotion";
import { isMetaTree } from "../../domain/meta/meta-tree";
import { archivedLibraryFolders, treeArchivedInLibrary } from "../../domain/library/archive-state";
import { useShowArchivedLibrary } from "../../features/library/hooks/useShowArchivedLibrary";
import { availableRecentTrees } from "../../features/library/recent-trees";
import { useRecentTrees } from "../../features/library/hooks/useRecentTrees";
import ArchivedTreesDialog from "../../features/library/components/ArchivedTreesDialog";
import OpenTreePicker from "../../features/library/components/OpenTreePicker";
import { nodePath } from "../../domain/trees/model";
import Toast from "../../shared/ui/Toast";
import { LoaderCircle } from "lucide-react";
import { WorkspaceContext, useWorkspace } from "../context";
import { useAdminRecoveryCount } from "../../features/accounts/hooks/useAdminRecoveryCount";
import AdminUsersDialog from "../../features/accounts/components/AdminUsersDialog";
import AccountDialog from "../../features/accounts/components/AccountDialog";
import ApprovalsDialog from "../../features/meta/components/ApprovalsDialog";
import AuthenticationDialog from "../../features/accounts/components/AuthenticationDialog";
import BackupsDialog from "../../features/backups/components/BackupsDialog";
import ChatDialog from "../../features/assistant/components/ChatDialog";
import ExportDialog from "../../features/export/components/ExportDialog";
import FolderDialog from "../../features/library/components/FolderDialog";
import FolderOpsDialog from "../../features/library/components/FolderOpsDialog";
import ForgotDialog from "../../features/accounts/components/ForgotDialog";
import HelpDialog from "./HelpDialog";
import ImportDialog from "../../features/import/components/ImportDialog";
import ImportPreviewDialog from "../../features/import/components/ImportPreviewDialog";
import LibraryTransferScope from "../../features/library/components/LibraryTransferScope";
import { resolveWorkspaceDialog } from "../workspace-dialogs";
import { libraryArchiveMode } from "../../features/library/archive-dialog-mode";
import type { SystemTreeDestination } from "../../features/app-management/system-tree-options";
import type { SystemTreeKind } from "../../features/app-management/system-tree-model";
import { canonicalPropertySource, canonicalPropertySourceId } from "../../domain/properties/property-tree";
import { openSystemTreeDestination } from "../../features/app-management/useSystemTreeNavigation";
import LibrarySettings from "../../features/library/components/LibrarySettings";
import LibrarySidebar from "../../features/library/components/LibrarySidebar";
import InterfaceProfileSettings from "../../features/preferences/components/InterfaceProfileSettings";
import NodeRelationsDialog from "../../features/tree-editor/components/tree-settings/NodeRelationsDialog";
import NodeLevelsDialog from "../../features/tree-editor/components/tree-settings/NodeLevelsDialog";
import NodeDialog from "../../features/tree-editor/components/node-actions/NodeDialog";
import NodeOperations from "../../features/tree-editor/components/node-actions/NodeOperations";
import PropertyNodeDialog from "../../features/tree-editor/property-management/PropertyNodeDialog";
import LanguagePacksDialog from "../../features/preferences/components/LanguagePacksDialog";
import ResetDialog from "../../features/preferences/components/ResetDialog";
import TreeCreationInfo from "../../features/tree-editor/components/tree-settings/TreeCreationInfo";
import TreeDialog from "../../features/tree-editor/components/tree-settings/TreeDialog";
import TreeNameDialog from "../../features/tree-editor/components/tree-settings/TreeNameDialog";
import TreeOpsDialog from "../../features/tree-editor/components/tree-settings/TreeOpsDialog";
import TypesDialog from "../../features/meta/components/TypesDialog";
import WorkspaceActionConfirmation from "./WorkspaceActionConfirmation";
import WorkspaceContent from "./WorkspaceContent";
import { WorkspaceTranslationAuditProvider } from "./WorkspaceTranslationAudit";
import WorkspaceHeader from "./WorkspaceHeader";
import DesktopApplicationMenu, { type DesktopApplicationRoutes } from "./DesktopApplicationMenu";

const SystemTreePicker = lazy(() => import("../../features/app-management/SystemTreePicker"));
const SystemTreeWorkspace = lazy(() => import("../../features/app-management/SystemTreeWorkspace"));
const CommunityDirectory = lazy(
  () => import("../../features/accounts/components/CommunityDirectory"),
);
const TreeActivityDialog = lazy(
  () => import("../../features/tree-editor/components/tree-settings/TreeActivityDialog"),
);
const TreePermissionsDialog = lazy(
  () => import("../../features/collaboration/components/TreePermissionsDialog"),
);
const MyPermissionsDialog = lazy(
  () => import("../../features/collaboration/components/MyPermissionsDialog"),
);
const TrainingWorkspace = lazy(() => import("../../features/training/TrainingWorkspace"));

export default function WorkspaceScreen() {
  const [training, setTraining] = useState(false);
  const [systemTree, setSystemTree] = useState<SystemTreeKind | null>(null);
  const away = training || !!systemTree;
  const systemLeaveGuard = useRef<((action: () => void) => void) | null>(null);
  const workspace = useWorkspace();
  const {
    $tr,
    user,
    busy,
    folderForm,
    tree,
    error,
    draftError,
    setError,
    notice,
    setNotice,
    modal,
    closeModal,
    setModal,
    openMetaTree,
    openTree,
    goHome,
    editId,
    authMode,
    scope,
    view,
    slide,
    slideFormat,
    dialogDepth,
    importFlow,
  } = workspace;
  const archive = libraryArchiveMode(modal);
  const dialog = resolveWorkspaceDialog(modal, { authMode, editId, folderId: folderForm.id, user });
  const motionRoot = useMotion();
  useSpatialFocus(motionRoot, workspaceFocusOrder);
  const desktop = useDesktopWorkspace();
  const { count: recoveryRequests, refresh: refreshRecoveryRequests } = useAdminRecoveryCount(
    user?.role === "admin" && !user.must_change ? user.id : null,
    modal === "settings",
  );
  const recentIds = useRecentTrees(user?.id ?? null, tree && !isMetaTree(tree) ? tree.id : null);
  const { showArchived } = useShowArchivedLibrary();
  const hiddenLibraryFolders = useMemo(
    () => archivedLibraryFolders(workspace.folders),
    [workspace.folders],
  );
  const recentTrees = availableRecentTrees(recentIds, workspace.trees, user?.id).filter(
    (tree) => showArchived || !treeArchivedInLibrary(tree, hiddenLibraryFolders),
  );
  function inLibrary(action: () => void) {
    const run = () => {
      setSystemTree(null);
      action();
    };
    if (systemTree && systemLeaveGuard.current) {
      // Close any app-wide dialog before asking about unsaved layout changes.
      setModal(null);
      systemLeaveGuard.current(run);
    } else run();
  }
  function openSystemTree(kind: SystemTreeDestination) {
    openSystemTreeDestination(
      kind, systemTree, () => workspace.setSidebar(false), () => setModal(null),
      inLibrary, openMetaTree, setSystemTree,
      () => workspace.openAdvancedPropertyTree(
        canonicalPropertySource(),
        systemTree ? () => setSystemTree(systemTree) : undefined,
      ),
    );
  }
  function openFromLibrary(id: string) {
    if (busy) return;
    workspace.setSidebar(false);
    setModal(null);
    inLibrary(() => {
      if (tree?.id !== id) void openTree(id);
    });
  }
  function startTraining() {
    setModal(null);
    inLibrary(() => setTraining(true));
  }
  function openHomeFromSystemTree() {
    setSystemTree(null);
    goHome();
  }
  const applicationMenu: DesktopApplicationRoutes = {
    workspace,
    recentTrees,
    inLibrary,
    onOpenPicker: () => setModal("openTreePicker"),
    onOpenTree: openFromLibrary,
    onSystemTree: openSystemTree,
    onTraining: startTraining,
  };
  const activeSystemTree = systemTree ?? (workspace.propertySource?.id === canonicalPropertySourceId ? "properties" : isMetaTree(tree) ? "library" : null);
  const systemSidebar = systemTree && (
    <WorkspaceContext.Provider
      value={{
        ...workspace,
        tree: null, // The ordinary editor is not the active library selection.
        openTree: async (id) => {
          openFromLibrary(id);
        },
        goHome: () => inLibrary(openHomeFromSystemTree),
      }}
    >
      <LibrarySidebar
        desktop={desktop}
        recoveryRequests={recoveryRequests}
        onCreateTree={inLibrary}
        onOpenSystemTree={openSystemTree}
        activeSystemTree={activeSystemTree}
      />
    </WorkspaceContext.Provider>
  );
  const dialogViews = useRef<DialogViewStore>(new Map());
  const dialogs = (
    <>
      {<NodeOperations />}
      {modal === "languageSettings" && (
        <LanguagePacksDialog
          key={user?.id ?? "guest"}
          onClose={closeModal}
          canManagePacks={!!user && !user.must_change}
        />
      )}
      {modal && modal !== "languageSettings" && (
        <Dialog
          open
          allowChild
          navigationKey={modal + ":" + dialogDepth}
          viewKey={
            workspace.modalInstance === undefined ? undefined : String(workspace.modalInstance)
          }
          viewStore={dialogViews.current}
          keyboardGroups={dialog?.keyboardGroups}
          expandable={dialog?.expandable}
          title={dialog && $tr(dialog.title)}
          className={dialog?.className ?? "modal"}
          busy={busy}
          onCloseRequest={closeModal}
          headingActions={
            modal === "tree" ? (
              <TreeCreationInfo />
            ) : archive || modal === "importArchivePreview" ? (
              <TransferInfo kind={archive?.operation ?? "import"} archive />
            ) : ["import", "importPreview", "export"].includes(modal) ? (
              <TransferInfo
                kind={modal === "export" ? "export" : "import"}
                importWarnings={importFlow.importWarnings}
              />
            ) : undefined
          }
        >
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {(modal === "treePermissions" || modal === "myTreePermissions") && dialog?.canRender && (
            <Suspense fallback={<p role="status">{$tr(messages.preparingYourWorkspace)}</p>}>
              {modal === "treePermissions" ? (
                <TreePermissionsDialog key={tree?.id} />
              ) : (
                <MyPermissionsDialog key={user?.id} />
              )}
            </Suspense>
          )}
          {modal === "treeActivity" && dialog?.canRender && !!tree?.version && tree.owner === user?.id && (
            <Suspense fallback={<p role="status">{$tr(messages.preparingYourWorkspace)}</p>}>
              <TreeActivityDialog key={tree.id} />
            </Suspense>
          )}
          {modal === "archivedTrees" && dialog?.canRender && (
            <ArchivedTreesDialog onOpen={openFromLibrary} />
          )}
          {modal === "openTreePicker" && <OpenTreePicker onOpen={openFromLibrary} />}
          {modal === "interfaceModes" && <InterfaceProfileSettings />}
          {modal === "nodeLevels" && <NodeLevelsDialog key={tree?.id} />}
          {modal === "relationTypes" && <NodeRelationsDialog key={tree?.id} />}
          {modal === "adminUsers" && dialog?.canRender && (
            <AdminUsersDialog desktop={desktop} onRecoveryChange={refreshRecoveryRequests} />
          )}
          {user && !user.must_change && <LibraryTransferScope />}
          {modal === "backups" && dialog?.canRender && <BackupsDialog />}
          {<AuthenticationDialog />}
          {[
            "tree",
            "folderFromTree",
            "folderParent",
            "import",
            "importPreview",
            "importArchivePreview",
          ].includes(modal) && <TreeDialog />}
          {workspace.propertySource ? <PropertyNodeDialog /> : <NodeDialog />}
          {<TreeOpsDialog />}
          {modal === "treeName" && <TreeNameDialog key={tree?.id} />}
          {<ExportDialog />}
          {modal === "types" && <TypesDialog desktop={desktop} />}
          {(modal === "folder" || modal === "folderFromTree" || modal === "folderParent") && (
            <FolderDialog key={folderForm.id ?? "new:" + dialogDepth} />
          )}
          {<FolderOpsDialog />}
          {<ApprovalsDialog />}
          {<ImportDialog />}
          {<ChatDialog />}
          {<ImportPreviewDialog />}
          {modal === "appManagement" && (
            <Suspense fallback={<p role="status">{$tr(messages.preparingYourWorkspace)}</p>}>
              <SystemTreePicker
                onOpen={openSystemTree}
                onLibrary={() => openSystemTree("library")}
              />
            </Suspense>
          )}
          {modal === "settings" && (
            <LibrarySettings recoveryRequests={recoveryRequests} onTraining={startTraining} />
          )}
          <WorkspaceActionConfirmation />
          {<AccountDialog />}
          {modal === "community" && dialog?.canRender && (
            <Suspense fallback={<p role="status">{$tr(messages.preparingYourWorkspace)}</p>}>
              <CommunityDirectory />
            </Suspense>
          )}
          {modal === "drafts" && <DraftsDialog />}
          {<ForgotDialog />}
          {<ResetDialog />}
          {<HelpDialog />}
        </Dialog>
      )}
      <LeaveTreeDialog />
      <ImportFileInput />
    </>
  );
  return (
    <>
      <WorkspaceTranslationAuditProvider>
        <div
          className="app-shell"
          style={
            away
              ? { visibility: "hidden", position: "fixed", inset: 0, pointerEvents: "none" }
              : undefined
          }
          inert={away || undefined}
          ref={motionRoot}
          data-desktop-workspace={desktop || undefined}
          data-motion-tree={tree?.id || ""}
          data-motion-scope={scope || ""}
          data-motion-depth={tree ? nodePath(tree.nodes, scope).length : 0}
          data-motion-view={view}
          data-motion-slide={slide}
          data-motion-slide-transition={slideFormat?.transition === false ? "off" : undefined}
          data-motion-modal={modal || ""}
          data-motion-dialog-depth={dialogDepth || 0}
        >
          {busy && (
            <div className="motion-busy-status" role="status" data-motion-key="busy">
              <LoaderCircle size={16} />
              {$tr(messages.operationInProgress)}
            </div>
          )}
          {!systemTree && <LibrarySidebar desktop={desktop} recoveryRequests={recoveryRequests} onOpenSystemTree={openSystemTree} activeSystemTree={activeSystemTree} />}
          <div className="workspace">
            <WorkspaceHeader />
            {desktop && !away && <DesktopApplicationMenu application={applicationMenu} />}
            <UpdateNotice />
            {(error || notice) && (
              <Toast
                text={error || notice}
                error={!!error}
                className="workspace-normal-toast"
                focusGroup="header"
                onDismiss={() => {
                  setError("");
                  setNotice("");
                }}
              />
            )}
            {draftError && <p role="alert">{draftError}</p>}
            {!away && <WorkspaceContent desktop={desktop} />}
          </div>
          {!systemTree && dialogs}
        </div>
        {systemTree && createPortal(dialogs, document.body)}
      </WorkspaceTranslationAuditProvider>
      {systemTree && (
        <Suspense fallback={<p role="status">{$tr(messages.preparingYourWorkspace)}</p>}>
          <SystemTreeWorkspace
            key={systemTree}
            kind={systemTree}
            onExit={openHomeFromSystemTree}
            application={applicationMenu}
            navigationGuard={systemLeaveGuard}
            librarySidebar={systemSidebar}
            onProperties={(source) => inLibrary(() =>
              workspace.openAdvancedPropertyTree(source, () => setSystemTree(systemTree))
            )}
          />
        </Suspense>
      )}
      {training && (
        <Suspense
          fallback={
            <div className="training-loading" role="status">
              {$tr(messages.preparingYourWorkspace)}
            </div>
          }
        >
          <TrainingWorkspace
            onExit={() => {
              setTraining(false);
              requestAnimationFrame(() =>
                motionRoot.current?.querySelector<HTMLElement>(".library-settings-toggle")?.focus(),
              );
            }}
          />
        </Suspense>
      )}
    </>
  );
}
