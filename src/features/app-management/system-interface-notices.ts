import { messages as m } from "../../shared/i18n/translations";
import type { SystemTreeBuilder } from "./system-tree-builder";

type NoticeKind =
  | "message-success"
  | "message-error"
  | "message-warning"
  | "message-info"
  | "dialog-confirmation";
type Notice = readonly [id: string, parent: string, kind: NoticeKind, label: string, path: string];

const editor = "src/features/tree-editor/";
const account = "src/features/accounts/";
const transfer = "src/features/import/";
const activity = editor + "components/tree-settings/TreeActivityDialog.tsx";
const treeOps = editor + "components/tree-settings/TreeOpsDialog.tsx";
const workspace = "src/workspace/controller.tsx";
const quiz = editor + "components/toolbar/QuizExam.tsx";

// Static inventory of actual rendered text or exceptions forwarded to the
// existing error surface. Labels come from the same translation keys as the
// interface. Do not invent variants or duplicate contextual shortcut nodes.
export const interfaceNotices: readonly Notice[] = [
  ["save-success", "toolbar-save", "message-success", m.treeSaved, editor + "lifecycle/useTreeActions.ts"],
  ["save-review", "toolbar-save", "message-success", m.collaborationSubmitted, editor + "lifecycle/useTreeActions.ts"],
  ["reset-tree-success", "tree-actions-restore-defaults", "message-success", m.theTreeSDefaultSettingsHaveBeen, workspace],
  ["reset-preferences-confirm", "menu-settings-restore-defaults", "dialog-confirmation", m.resetPreferencesToDefaultsTreesFoldersAnd, workspace],
  ["reset-preferences-success", "menu-settings-restore-defaults", "message-success", m.defaultPreferencesRestored, workspace],
  ["delete-tree-confirm", "tree-actions-delete", "dialog-confirmation", m.permanentlyDeleteThisTreeAndAllIts, treeOps],
  ["delete-folder-confirm", "folder-action-delete", "dialog-confirmation", m.deleteTheFolderAndMoveItsContents, "src/features/library/components/FolderOpsDialog.tsx"],
  ["delete-node-confirm", "menu-edit-delete-node", "dialog-confirmation", m.deleteSelectedWithDescendants, editor + "components/node-actions/BulkOperationPanels.tsx"],
  ["delete-selected-confirm", "menu-edit-delete-node", "dialog-confirmation", m.deleteSelectedCount, editor + "components/node-actions/BulkOperationPanels.tsx"],
  ["delete-draft-confirm", "draft-action-delete", "dialog-confirmation", m.deleteThisDraftFromTheDevice, "src/features/drafts/useDraftWorkflow.ts"],
  ["schema-data-loss-confirm", "operation-schema-apply", "dialog-confirmation", m.deletingADefinitionOrChangingItsType, "src/workspace/controller.tsx"],
  ["activity-empty", "dialog-activity", "message-info", m.treeActivityEmpty, activity],
  ["activity-load-error", "dialog-activity", "message-error", m.couldNotCompleteTheOperation, activity],
  ["delete-activity-confirm", "activity-field-delete", "dialog-confirmation", m.treeActivityDeleteConfirm, activity],
  ["clear-activity-confirm", "activity-field-clear", "dialog-confirmation", m.treeActivityClearConfirm, activity],
  ["clipboard-copied", "menu-edit-copy", "message-success", m.branchCopied, editor + "clipboard/useBranchClipboard.ts"],
  ["clipboard-cut-destination", "menu-edit-cut", "message-info", m.branchCutChooseADestination, editor + "components/TreeCanvas.tsx"],
  ["backup-success", "backups-field-create", "message-success", m.backupCreatedAndVerifiedOldRevisionsSafely, "src/features/backups/components/BackupsDialog.tsx"],
  ["backup-restore-confirm", "backups-field-restore", "dialog-confirmation", m.createANewPrivateCopyOfThis, "src/features/backups/components/BackupsDialog.tsx"],
  ["backup-restore-success", "backups-field-restore", "message-success", m.treeRestoredAsANewPrivateCopy, "src/features/backups/components/BackupsDialog.tsx"],
  ["profile-saved", "dialog-account", "message-success", m.accountProfileSaved, account + "components/AccountProfile.tsx"],
  ["email-verified", "dialog-account", "message-success", m.yourEmailHasBeenVerified, account + "useWorkspaceAccount.ts"],
  ["password-changed", "dialog-change-password", "message-success", m.passwordChanged, account + "useWorkspaceAccount.ts"],
  ["password-reset", "dialog-reset-password", "message-success", m.passwordResetLogInAgain, "src/features/preferences/components/ResetDialog.tsx"],
  ["users-updated", "dialog-users", "message-success", m.adminUserUpdated, account + "components/AdminUsersDialog.tsx"],
  ["recovery-sent", "dialog-users-recovery", "message-success", m.adminRecoverySent, account + "components/AdminUsersDialog.tsx"],
  ["permissions-revoke-confirm", "operation-permissions-revoke", "dialog-confirmation", m.collaborationConfirmRevoke, "src/features/collaboration/components/TreePermissionsDialog.tsx"],
  ["permissions-approve-confirm", "operation-permissions-approve", "dialog-confirmation", m.collaborationConfirmApprove, "src/features/collaboration/components/TreePermissionsDialog.tsx"],
  ["permissions-reject-confirm", "operation-permissions-reject", "dialog-confirmation", m.collaborationConfirmReject, "src/features/collaboration/components/TreePermissionsDialog.tsx"],
  ["assistant-applied", "dialog-assistant", "message-info", m.theRequestWasAppliedSaveToKeep, "src/features/assistant/useWorkspaceAssistant.ts"],
  ["quiz-reset-confirm", "operation-reset-quiz", "dialog-confirmation", m.quizResetConfirm, editor + "components/toolbar/TreeProgress.tsx"],
  ["exam-paused", "dialog-quiz-exam", "message-info", m.quizExamPaused, quiz],
  ["exam-changed", "dialog-quiz-exam", "message-warning", m.quizExamChanged, quiz],
  ["exam-plan-invalid", "dialog-quiz-exam", "message-error", m.quizExamPlanInvalid, quiz],
  ["import-inserted", "dialog-import", "message-info", m.nodesInsertedSaveToKeepTheChanges, transfer + "useImportWorkflow.ts"],
  ["import-private-copy", "dialog-import", "message-success", m.treeImportedAsAPrivateCopy, transfer + "useImportWorkflow.ts"],
  ["import-library-success", "dialog-import", "message-success", m.libraryArchiveImported, transfer + "useImportWorkflow.ts"],
  ["import-file-size", "import-field-file", "message-error", m.theFileExceeds32Mb, transfer + "import-source.ts"],
  ["import-duplicate-id", "import-option-mapping", "message-error", m.duplicateImportedIds, transfer + "import-mapping.ts"],
  ["import-metadata-missing", "import-preview", "message-warning", m.someSourceMetadataIsMissingReviewThe, transfer + "import-source.ts"],
  ["import-structure-word", "import-preview", "message-warning", m.structureIsInferredFromWordHeadingsAnd, transfer + "import-source.ts"],
  ["import-structure-image", "import-preview", "message-warning", m.pdfAndImageImportIsApproximateReview, transfer + "import-source.ts"],
  ["import-parent-converted", "import-preview", "message-warning", m.aParentWasConvertedIntoACategory, transfer + "import-mapping.ts"],
  ["import-preview-update", "import-preview", "message-info", m.updateThePreviewBeforeCreatingTheTree, transfer + "components/ImportPreviewDialog.tsx"],
  ["export-file-prepared", "dialog-export", "message-success", m.filePrepared, "src/features/export/useExportWorkflow.ts"],
  ["export-empty-selection", "dialog-export", "message-error", m.exportNoScopedNodes, "src/features/export/useExportWorkflow.ts"],
  ["export-save-first", "dialog-export", "message-error", m.libraryArchiveSaveFirst, "src/features/export/useExportWorkflow.ts"],
];

export function addInterfaceNotices(builder: SystemTreeBuilder) {
  for (const [name, parent, kind, label, path] of interfaceNotices) {
    const id = "interface-notice-" + name;
    builder.item(id, parent, label, m.systemFieldDescription,
      kind === "message-success" ? "ListChecks" : "Info", path);
    builder.classify(id, kind);
    builder.attach(parent, id);
  }
}
