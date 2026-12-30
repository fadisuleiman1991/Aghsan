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
  ["reset-preferences-confirm", "operation-application-settings-restore", "dialog-confirmation", m.resetSelectionPrompt, workspace],
  ["reset-preferences-success", "operation-application-settings-restore", "message-success", m.defaultPreferencesRestored, workspace],
  ["application-settings-import-success", "operation-application-settings-apply", "message-success", m.applicationSettingsImported, "src/features/preferences/components/ApplicationSettings.tsx"],
  ["application-settings-invalid-file", "application-settings-import-file", "message-error", m.applicationSettingsInvalidFile, "src/features/preferences/components/ApplicationSettings.tsx"],
  ["delete-type-confirm", "operation-type-delete", "dialog-confirmation", m.deleteTreeTypeConfirm, workspace],
  ["delete-type-in-use", "operation-type-delete", "message-error", m.typeStillInUse, "src/application/http/workspace.ts"],
  ["delete-type-success", "operation-type-delete", "message-success", m.typeDeleted, workspace],
  ["delete-tree-confirm", "tree-actions-delete", "dialog-confirmation", m.permanentlyDeleteThisTreeAndAllIts, treeOps],
  ["delete-folder-confirm", "folder-action-delete", "dialog-confirmation", m.deleteTheFolderAndMoveItsContents, "src/features/library/components/FolderOpsDialog.tsx"],
  ["delete-node-confirm", "menu-edit-delete-node", "dialog-confirmation", m.deleteSelectedWithDescendants, editor + "components/node-actions/BulkOperationPanels.tsx"],
  ["delete-selected-confirm", "menu-edit-delete-node", "dialog-confirmation", m.deleteSelectedCount, editor + "components/node-actions/BulkOperationPanels.tsx"],
  ["delete-draft-confirm", "draft-action-delete", "dialog-confirmation", m.deleteThisDraftFromTheDevice, "src/features/drafts/useDraftWorkflow.ts"],
  ["schema-data-loss-confirm", "operation-schema-apply", "dialog-confirmation", m.deletingADefinitionOrChangingItsType, "src/workspace/controller.tsx"],
  ["schema-multiple-disable-rejected","operation-schema-apply","message-error",m.multiplePropertyCannotDisable,"src/domain/properties/tree-properties.ts"],
  ["node-sibling-duplicate","dialog-node","message-error",m.duplicateSiblingName,"src/domain/trees/unique-node-path.ts"],
  ["node-multiple-duplicate","node-multiple-values","message-error",m.duplicatePropertyValues,"src/features/tree-editor/components/fields/TypedPropertyInput.tsx"],
  ["schema-multiple-computed-conflict","operation-schema-apply","message-error",m.multiplePropertyComputedConflict,"src/domain/properties/tree-properties.ts"],
  ["schema-multiple-reference-conflict","operation-schema-apply","message-error",m.multiplePropertyExpressionReference,"src/domain/properties/property-defaults.ts"],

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
  ["users-updated", "dialog-users", "message-success", m.adminUserUpdated, account + "components/useAdminUsers.ts"],
  ["recovery-sent", "dialog-users-recovery", "message-success", m.adminRecoverySent, account + "components/useAdminUsers.ts"],
  ["permissions-revoke-confirm", "operation-permissions-revoke", "dialog-confirmation", m.collaborationConfirmRevoke, "src/features/collaboration/components/PermissionGroupsPanel.tsx"],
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
  ["native-share-read", "import-field-shared-preview", "message-error", m.sharedFileReadError, transfer + "useImportWorkflow.ts"],
  ["native-share-media-size", "import-field-shared-preview", "message-error", m.sharedFileMediaLimit, transfer + "native-share.ts"],
  ["native-share-batch-names", "import-field-shared-media-name", "message-error", m.sharedMediaNamesInvalid, transfer + "native-share.ts"],
  ["native-share-batch-unsupported", "import-field-shared-media-preview", "message-error", m.sharedMediaUnsupported, transfer + "native-share.ts"],
  ["import-duplicate-id", "import-option-mapping", "message-error", m.duplicateImportedIds, transfer + "import-mapping.ts"],
  ["import-metadata-missing", "import-preview", "message-warning", m.someSourceMetadataIsMissingReviewThe, transfer + "import-source.ts"],
  ["import-structure-word", "import-preview", "message-warning", m.structureIsInferredFromWordHeadingsAnd, transfer + "import-source.ts"],
  ["import-structure-image", "import-preview", "message-warning", m.pdfAndImageImportIsApproximateReview, transfer + "import-source.ts"],
  ["import-parent-converted", "import-preview", "message-warning", m.aParentWasConvertedIntoACategory, transfer + "import-mapping.ts"],
  ["import-safety-block", "import-safety-report", "message-error", m.importSafetyBlock, transfer + "components/ImportSafetyReport.tsx"],
  ["import-safety-repair", "import-safety-report", "message-warning", m.importSafetyRepair, transfer + "components/ImportSafetyReport.tsx"],
  ["import-safety-warning", "import-safety-report", "message-warning", m.importSafetyWarning, transfer + "components/ImportSafetyReport.tsx"],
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
