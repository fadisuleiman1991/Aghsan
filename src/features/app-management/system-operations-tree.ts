import { messages as m } from "../../shared/i18n/translations";
import type { SystemTreeBuilder } from "./system-tree-builder";
import { settings } from "./system-tree-builder";
import { operationSources as logic } from "./system-tree-catalog";

export function buildOperationsTree({ category, item, operation, setting }: SystemTreeBuilder) {
  const root = category(
    "system-actions",
    null,
    m.systemSettingsOperations,
    m.systemLockedStructure,
    "Settings",
    "src/workspace/controller.tsx",
  );
  const edit = category(
    "operation-edit",
    root,
    m.systemNodeChangesGroup,
    m.systemOpEdit,
    "Pencil",
    logic.history,
  );
  for (const id of ["add", "duplicate"] as const) operation(edit, id);
  item(
    "operation-update-node",
    edit,
    m.editNode,
    m.systemOpEdit,
    "Pencil",
    "src/features/tree-editor/components/node-actions/NodeDialog.tsx",
    "F2",
  );
  item(
    "operation-delete-node",
    edit,
    m.deleteBranch,
    m.systemOpDelete,
    "Trash2",
    "src/domain/trees/bulk-branches.ts",
    "Delete",
  );
  item(
    "operation-properties",
    edit,
    m.treeProperties,
    m.systemSchemaDescription,
    "ListTree",
    "src/domain/properties/tree-properties.ts",
  );
  const history = category(
    "operation-history",
    root,
    m.systemHistoryGroup,
    m.systemOpUndo,
    "Undo2",
    logic.history,
  );
  for (const id of ["save", "undo", "redo"] as const) operation(history, id);
  item(
    "operation-draft",
    history,
    m.draftsOnThisDevice,
    m.systemOpSave,
    "Save",
    "src/features/drafts/useDraftWorkflow.ts",
  );
  item("operation-activity", history, m.treeActivity, m.systemOpSave, "ListChecks",
    "src/domain/trees/activity.ts");
  item("operation-direct-entry", edit, m.directEntry, m.systemOpEdit, "Pencil",
    "src/features/tree-editor/components/DirectEntry.tsx");
  item("operation-node-levels", edit, m.nodeLevels, m.systemNodeFieldsDescription, "ListTree",
    "src/features/tree-editor/components/tree-settings/NodeLevelsDialog.tsx");
  item("operation-relations", edit, m.relationTypes, m.systemNodeFieldsDescription, "ListTree",
    "src/features/tree-editor/components/tree-settings/NodeRelationsDialog.tsx");
  item("operation-tree-rich-expressions", edit, m.treeRichExpressions, m.systemCardFacesDescription, "Braces",
    "src/features/tree-editor/components/cards/CardExpressionManager.tsx");
  item("operation-general-rich-expressions", edit, m.generalRichExpressions, m.systemCardFacesDescription, "Braces",
    "src/features/tree-editor/components/cards/CardExpressionManager.tsx");
  const organize = category(
    "operation-organize",
    root,
    m.systemOrganizeGroup,
    m.systemOpMove,
    "FolderTree",
    logic.move,
  );
  for (const id of ["copy", "cut", "paste"] as const) operation(organize, id);
  item(
    "operation-move-node",
    organize,
    m.indentAndOutdent,
    m.systemOpMove,
    "ArrowLeftRight",
    logic.move,
  );
  item(
    "operation-library-movement",
    organize,
    m.mainLibrary,
    m.systemDescriptionAdvanced,
    "FolderTree",
    "src/features/library/useLibraryMovement.ts",
  );
  item(
    "operation-library-archive-items",
    organize,
    m.systemArchiveItems,
    m.systemArchiveItemsDescription,
    "Archive",
    "src/features/library/components/FolderOpsDialog.tsx",
  );
  const find = category(
    "operation-find",
    root,
    m.systemFindGroup,
    m.systemOpSearch,
    "Search",
    logic.presentation,
  );
  operation(find, "selectAll");
  operation(find, "search");
  operation(find, "nodeMenu");
  item(
    "operation-favorites",
    find,
    m.favoriteNodes,
    m.systemOpFavorite,
    "Star",
    "src/features/tree-editor/hooks/useNodeFavorites.ts",
  );
  const preferences = category(
    "operation-prefs",
    root,
    m.systemPresentationGroup,
    m.systemDescriptionLocale,
    "Palette",
    "src/features/preferences/preferences.tsx",
  );
  settings.forEach((row) => setting(preferences, row));
  item(
    "operation-show-archived",
    preferences,
    m.libraryShowArchived,
    m.systemArchivedVisibilityDescription,
    "Archive",
    "src/features/library/components/ArchivedTreesDialog.tsx",
  );
  item(
    "operation-keyboard-settings",
    preferences,
    m.manageShortcuts,
    m.manageShortcutNote,
    "Keyboard",
    "src/features/app-management/SystemNodeEditor.tsx",
  );
  item(
    "operation-saved-views",
    preferences,
    m.savedViews,
    m.systemOpViews,
    "Bookmark",
    "src/features/tree-editor/components/toolbar/SavedViews.tsx",
  );
  item(
    "operation-translation",
    preferences,
    m.dataTranslationReview,
    m.systemOpTranslation,
    "Languages",
    "src/domain/trees/manual-data-translations.ts",
  );
  item("operation-view-format", preferences, m.desktopViewFormat, m.systemDescriptionDisplay,
    "SlidersHorizontal", "src/features/tree-editor/components/toolbar/ViewFormatControl.tsx");
  item("operation-card-faces", preferences, m.slideAndGridCardFaces, m.systemCardFacesDescription,
    "LayoutGrid", "src/domain/trees/card-faces.ts");
  item("operation-shortcut-display", find, m.nodeShortcutDisplay, m.systemDescriptionDisplay,
    "ListTree", "src/domain/trees/node-shortcuts.ts");
  item("operation-logic-filter", find, m.logicFilterTitle, m.logicFilterHelp,
    "Search", "src/features/tree-editor/components/toolbar/LogicFilterEditor.tsx");
  const results = category(
    "operation-results",
    root,
    m.systemProcessingGroup,
    m.systemOpResults,
    "ChartNoAxesColumn",
    "src/features/tree-editor/components/toolbar/TreeProgress.tsx",
  );
  item(
    "operation-progress",
    results,
    m.taskProgress,
    m.systemOpResults,
    "ListChecks",
    "src/features/tree-editor/components/tasks/TaskBoard.tsx",
  );
  item(
    "operation-quiz",
    results,
    m.quizResult,
    m.systemOpResults,
    "ChartNoAxesColumn",
    "src/features/tree-editor/components/toolbar/TreeProgress.tsx",
  );
  item("operation-quiz-exam", results, m.quizExam, m.systemOpResults,
    "ListChecks", "src/domain/trees/quiz-exam.ts");
  item("operation-quiz-exam-plan", results, m.quizExamApplyPlan, m.systemOpResults,
    "Settings", "src/domain/trees/quiz-exam-plan.ts");
  item("operation-node-counts", results, m.nodeDescendantCount, m.systemOpResults,
    "ListTree", "src/features/tree-editor/components/TreeNodeCounts.tsx");
  const transfer = category(
    "operation-transfer",
    root,
    m.systemDataTransfer,
    m.systemOpTransfer,
    "ArrowLeftRight",
    "src/domain/library/library-archive.ts",
  );
  item(
    "operation-import",
    transfer,
    m.import,
    m.systemOpTransfer,
    "Upload",
    "src/features/import/useImportWorkflow.ts",
  );
  item(
    "operation-export",
    transfer,
    m.export,
    m.systemOpTransfer,
    "Download",
    "src/features/export/useExportWorkflow.ts",
  );
  item(
    "operation-archive",
    transfer,
    m.exportAllTrees,
    m.systemOpTransfer,
    "FolderTree",
    "src/application/library-archive-service.ts",
  );
  item(
    "operation-backups",
    transfer,
    m.backupAndRestore,
    m.systemBackupDialogDescription,
    "Save",
    "src/features/backups/components/BackupsDialog.tsx",
  );
  const access = category(
    "operation-access",
    root,
    m.systemAccessGroup,
    m.systemDescriptionAccount,
    "User",
    "src/application/http/auth.ts",
  );
  item(
    "operation-account",
    access,
    m.accountSettings,
    m.systemDescriptionAccount,
    "User",
    "src/application/http/auth.ts",
  );
  item(
    "operation-profile-photo",
    access,
    m.systemProfilePhoto,
    m.systemProfilePhotoDescription,
    "Image",
    "src/features/accounts/components/AccountProfile.tsx",
  );
  item(
    "operation-profile-discovery",
    access,
    m.systemProfileDiscovery,
    m.systemProfileDiscoveryDescription,
    "User",
    "src/features/accounts/components/AccountProfile.tsx",
  );
  item(
    "operation-find-people",
    access,
    m.systemFindPeople,
    m.systemFindPeopleDescription,
    "Search",
    "src/features/accounts/components/CommunityDirectory.tsx",
  );
  item(
    "operation-contact-people",
    access,
    m.systemContactPeople,
    m.systemContactPeopleDescription,
    "MessageSquare",
    "src/features/accounts/components/CommunityDirectory.tsx",
  );
  item(
    "operation-recovery",
    access,
    m.passwordRecovery,
    m.systemRecoveryDialogDescription,
    "User",
    "src/features/accounts/components/ForgotDialog.tsx",
  );
  item(
    "operation-users",
    access,
    m.adminManageUsers,
    m.systemUsersDialogDescription,
    "User",
    "src/features/accounts/components/AdminUsersDialog.tsx",
  );
}
