"use client";
import { messages } from "../../shared/i18n/translations";
import CardFacesEditor from "../../features/tree-editor/components/CardFacesEditor";
import LeaveTreeDialog from "../../features/tree-editor/components/LeaveTreeDialog";
import DraftsDialog from "../../features/drafts/components/DraftsDialog";
import Dialog from "../../shared/ui/Dialog";
import TransferInfo from "../../features/export/components/TransferInfo";
import UpdateNotice from "./UpdateNotice";
import { useMotion } from "../../shared/motion/useMotion";
import { nodePath } from "../../domain/trees/model";
import { X, LoaderCircle } from "lucide-react";
import { useWorkspace } from "../context";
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
import LibrarySidebar from "../../features/library/components/LibrarySidebar";
import NodeDialog from "../../features/tree-editor/components/NodeDialog";
import NodeOperations from "../../features/tree-editor/components/NodeOperations";
import PropertySchemaDialog from "../../features/tree-editor/components/PropertySchemaDialog";
import ResetDialog from "../../features/preferences/components/ResetDialog";
import TreeDialog from "../../features/tree-editor/components/TreeDialog";
import TreeOpsDialog from "../../features/tree-editor/components/TreeOpsDialog";
import TypesDialog from "../../features/meta/components/TypesDialog";
import WorkspaceContent from "./WorkspaceContent";
import WorkspaceHeader from "./WorkspaceHeader";

export default function WorkspaceScreen() {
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
    editId,
    authMode,
    scope,
    view,
    slide,
    dialogDepth,
    fileRef,
    importFormat,
    importFile,
  } = useWorkspace();
  const motionRoot = useMotion();
  return (
    <div
      className="app-shell"
      ref={motionRoot}
      data-motion-tree={tree?.id || ""}
      data-motion-scope={scope || ""}
      data-motion-depth={tree ? nodePath(tree.nodes, scope).length : 0}
      data-motion-view={view}
      data-motion-slide={slide}
      data-motion-modal={modal || ""}
      data-motion-dialog-depth={dialogDepth || 0}
    >
      {busy && (
        <div
          className="motion-busy-status"
          role="status"
          data-motion-key="busy"
        >
          <LoaderCircle size={16} />
          {$tr(messages.operationInProgress)}
        </div>
      )}
      <LibrarySidebar />
      <div className="workspace">
        <WorkspaceHeader />
        <UpdateNotice />
        {(error || notice) && (
          <div
            data-motion-key="toast"
            data-motion-content={error || notice}
            className={"toast " + (error ? "error" : "")}
            role={error ? "alert" : "status"}
          >
            <span>{error || notice}</span>
            <button
              className="icon-button"
              aria-label={$tr(messages.dismissMessage)}
              onClick={() => {
                setError("");
                setNotice("");
              }}
            >
              <X size={16} />
            </button>
          </div>
        )}
        {draftError && <p role="alert">{draftError}</p>}
        {<WorkspaceContent />}
      </div>
      {<NodeOperations />}
      {modal && (
        <Dialog
          open
          title={
            (
              {
                properties: $tr(messages.treeProperties),
                backups: $tr(messages.backupAndRestore),
                auth:
                  authMode === "login" ? $tr(messages.welcomeBack) : $tr(messages.newAccount),
                password: $tr(messages.changePassword),
                tree: $tr(messages.newTree),
                node: editId ? $tr(messages.editNode) : $tr(messages.newNode),
                cardFaces: $tr(messages.slideAndGridCardFaces),
                treeOps: $tr(messages.treeOperations),
                export: $tr(messages.export),
                types: $tr(messages.treeTypes),
                folder: folderForm.id ? $tr(messages.editFolder) : $tr(messages.newFolder),
                folderOps: $tr(messages.folderOperations),
                approvals: $tr(messages.treePublicationRequests),
                drafts: $tr(messages.draftsOnThisDevice),
                account: $tr(messages.accountSettings),
                chat: $tr(messages.dataManagementAssistant),
                importPreview: $tr(messages.previewImportedData),
                reset: $tr(messages.setANewPassword),
                forgot: $tr(messages.passwordRecovery),
                import: $tr(messages.import),
                help: $tr(messages.howToUseAghsan),
              } as any
            )[modal]
          }
          className={
            [
              "node",
              "export",
              "help",
              "chat",
              "import",
              "importPreview",
              "properties",
            ].includes(modal)
              ? "modal wide"
              : "modal"
          }
          busy={busy}
          onCloseRequest={closeModal}
          headingActions={
            ["import", "importPreview", "export"].includes(modal) ? (
              <TransferInfo kind={modal === "export" ? "export" : "import"} />
            ) : undefined
          }
        >
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {modal === "cardFaces" && <CardFacesEditor key={tree?.id} />}
          {modal === "properties" && <PropertySchemaDialog key={tree?.id} />}
          {modal === "backups" && user?.role === "admin" && <BackupsDialog />}
          {<AuthenticationDialog />}
          {modal === "tree" && <TreeDialog />}
          {<NodeDialog />}
          {<TreeOpsDialog />}
          {<ExportDialog />}
          {<TypesDialog />}
          {<FolderDialog />}
          {<FolderOpsDialog />}
          {<ApprovalsDialog />}
          {<ImportDialog />}
          {<ChatDialog />}
          {<ImportPreviewDialog />}
          {<AccountDialog />}
          {modal === "drafts" && <DraftsDialog />}
          {<ForgotDialog />}
          {<ResetDialog />}
          {<HelpDialog />}
        </Dialog>
      )}
      <LeaveTreeDialog />
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        accept={
          importFormat === "auto"
            ? undefined
            : importFormat === "yaml"
              ? ".yaml,.yml"
              : importFormat === "word"
                ? ".docx"
                : importFormat === "excel"
                  ? ".xlsx"
                  : importFormat === "txt"
                    ? ".txt"
                    : importFormat === "pdf"
                      ? ".pdf"
                      : importFormat === "image"
                        ? ".jpg,.jpeg,.png,.webp"
                        : ".json"
        }
        onChange={(e) => {
          if (e.target.files?.[0]) importFile(e.target.files[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
