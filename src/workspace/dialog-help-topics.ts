import { messages as m } from "../shared/i18n/translations";

/** Each article describes the actual controls and consequences of one dialog. */
export const dialogHelpTopics = {
  newTree: { title: m.newTree, lines: [m.dialogHelpNewTreeSteps, m.dialogHelpNewTreeNote] },
  newNode: { title: m.newNode, lines: [m.dialogHelpNewNodeSteps, m.dialogHelpNewNodeNote] },
  editNode: { title: m.editNode, lines: [m.dialogHelpEditNodeSteps, m.dialogHelpEditNodeNote] },
  propertyNode: { title: m.treeProperties, lines: [m.dialogHelpPropertyNodeSteps, m.dialogHelpPropertyNodeNote] },
  properties: { title: m.treeProperties, lines: [m.dialogHelpPropertiesSteps, m.dialogHelpPropertiesNote] },
  levels: { title: m.nodeLevels, lines: [m.dialogHelpLevelsSteps, m.dialogHelpLevelsNote] },
  relations: { title: m.relationTypes, lines: [m.dialogHelpRelationsSteps, m.dialogHelpRelationsNote] },
  types: { title: m.treeTypes, lines: [m.dialogHelpTypesSteps, m.dialogHelpTypesNote] },
  typeDetails: { title: m.treeTypeProperties, lines: [m.dialogHelpTypeDetailsSteps, m.dialogHelpTypeDetailsNote] },
  directViewExport: {title:m.export,lines:[m.directViewExportHelp]},
  exportTree: { title: m.export, lines: [m.dialogHelpExportTreeSteps, m.dialogHelpExportTreeNote, m.exportCurrentViewHelp] },
  exportLibrary: { title: m.export, lines: [m.dialogHelpExportLibrarySteps, m.dialogHelpExportLibraryNote] },
  exportScope: { title: m.export, lines: [m.dialogHelpExportScopeSteps, m.dialogHelpExportScopeNote] },
  importData: { title: m.import, lines: [m.dialogHelpImportDataSteps, m.dialogHelpImportDataNote] },
  importPreview: { title: m.previewImportedData, lines: [m.dialogHelpImportPreviewSteps, m.dialogHelpImportPreviewNote] },
  importArchive: { title: m.previewImportedData, lines: [m.dialogHelpImportArchiveSteps, m.dialogHelpImportArchiveNote] },
  treePermissions: { title: m.collaborationPermissions, lines: [m.dialogHelpTreePermissionsSteps, m.dialogHelpTreePermissionsNote] },
  myPermissions: { title: m.permissionGroupsTree, lines: [m.dialogHelpMyPermissionsSteps, m.dialogHelpMyPermissionsNote] },
  settings: { title: m.workspaceSettings, lines: [m.dialogHelpSettingsSteps, m.dialogHelpSettingsNote] },
  interfaceModes: { title: m.interfaceMode, lines: [m.dialogHelpInterfaceModesSteps, m.dialogHelpInterfaceModesNote] },
  appSettings: { title: m.applicationSettings, lines: [m.dialogHelpAppSettingsSteps, m.dialogHelpAppSettingsNote] },
  appSettingsImport: { title: m.applicationSettingsImport, lines: [m.dialogHelpAppSettingsImportSteps, m.dialogHelpAppSettingsImportNote] },
  pickTree: { title: m.openTree, lines: [m.dialogHelpPickTreeSteps, m.dialogHelpPickTreeNote] },
  archived: { title: m.libraryArchivedTrees, lines: [m.dialogHelpArchivedSteps, m.dialogHelpArchivedNote] },
  originTrees: { title: m.advancedManagementTrees, lines: [m.dialogHelpOriginTreesSteps, m.dialogHelpOriginTreesNote] },
  backups: { title: m.backupAndRestore, lines: [m.dialogHelpBackupsSteps, m.dialogHelpBackupsNote] },
  adminUsers: { title: m.adminManageUsers, lines: [m.dialogHelpAdminUsersSteps, m.dialogHelpAdminUsersNote] },
  activity: { title: m.treeActivity, lines: [m.dialogHelpActivitySteps, m.dialogHelpActivityNote] },
  treeOps: { title: m.treeOperations, lines: [m.dialogHelpTreeOpsSteps, m.dialogHelpTreeOpsNote,m.exportCurrentViewHelp] },
  folder: { title: m.newFolder, lines: [m.dialogHelpFolderSteps, m.dialogHelpFolderNote] },
  libraryTreeMovement:{title:m.libraryTreeMovement,lines:[m.libraryTreeMovementHelp]},
  folderOps: { title: m.folderOperations, lines: [m.dialogHelpFolderOpsSteps, m.dialogHelpFolderOpsNote] },
  approvals: { title: m.treePublicationRequests, lines: [m.dialogHelpApprovalsSteps, m.dialogHelpApprovalsNote] },
  drafts: { title: m.draftsOnThisDevice, lines: [m.dialogHelpDraftsSteps, m.dialogHelpDraftsNote] },
  account: { title: m.accountSettings, lines: [m.dialogHelpAccountSteps, m.dialogHelpAccountNote] },
  community: { title: m.communityTitle, lines: [m.dialogHelpCommunitySteps, m.dialogHelpCommunityNote] },
  chat: { title: m.dataManagementAssistant, lines: [m.dialogHelpChatSteps, m.dialogHelpChatNote] },
  login: { title: m.welcomeBack, lines: [m.dialogHelpLoginSteps, m.dialogHelpLoginNote] },
  register: { title: m.newAccount, lines: [m.dialogHelpRegisterSteps, m.dialogHelpRegisterNote] },
  password: { title: m.changePassword, lines: [m.dialogHelpPasswordSteps, m.dialogHelpPasswordNote] },
  forgot: { title: m.passwordRecovery, lines: [m.dialogHelpForgotSteps, m.dialogHelpForgotNote] },
  reset: { title: m.setANewPassword, lines: [m.dialogHelpResetSteps, m.dialogHelpResetNote] },
  googleSources: { title: m.googleSources, lines: [m.dialogHelpGoogleSourcesSteps, m.dialogHelpGoogleSourcesNote] },
  outlineFormat: { title: m.formatOutlineView, lines: [m.dialogHelpOutlineFormatSteps, m.dialogHelpOutlineFormatNote] },
  tableMenu: { title: m.tableSettingsMenu, lines: [m.dialogHelpTableMenuSteps, m.dialogHelpTableMenuNote] },
  tableSize: { title: m.tableColumnFormatOptions, lines: [m.dialogHelpTableSizeSteps, m.dialogHelpTableSizeNote] },
  tableVisibility: { title: m.tableColumnVisibilityOptions, lines: [m.dialogHelpTableVisibilitySteps, m.dialogHelpTableVisibilityNote] },
  tableOrder: { title: m.tableColumnOrderOptions, lines: [m.dialogHelpTableOrderSteps, m.dialogHelpTableOrderNote] },
  tableFilter: { title: m.tableColumnFilterSortOptions, lines: [m.dialogHelpTableFilterSteps, m.dialogHelpTableFilterNote] },
  gridGeneral: { title: m.formatGridView, lines: [m.dialogHelpGridGeneralSteps, m.dialogHelpGridGeneralNote] },
  slidesGeneral: { title: m.formatSlideView, lines: [m.dialogHelpSlidesGeneralSteps, m.dialogHelpSlidesGeneralNote] },
  cardStyle: { title: m.cardFormatStyle, lines: [m.dialogHelpCardStyleSteps, m.dialogHelpCardStyleNote] },
  cardVisibility: { title: m.cardFormatVisibility, lines: [m.dialogHelpCardVisibilitySteps, m.dialogHelpCardVisibilityNote] },
  cardOrder: { title: m.cardFormatOrder, lines: [m.dialogHelpCardOrderSteps, m.dialogHelpCardOrderNote] },
  cardExpressions: { title: m.cardFormatExpression, lines: [m.dialogHelpCardExpressionsSteps, m.dialogHelpCardExpressionsNote] },
  taskStages: { title: m.taskStageFormat, lines: [m.dialogHelpTaskStagesSteps, m.dialogHelpTaskStagesNote] },
  savedViews: { title: m.savedViews, lines: [m.dialogHelpSavedViewsSteps, m.dialogHelpSavedViewsNote] },
  languagePacks: { title: m.languageSettings, lines: [m.dialogHelpLanguagePacksSteps, m.dialogHelpLanguagePacksNote] },
  permissionMatrix: { title: m.collaborationPermissions, lines: [m.dialogHelpPermissionMatrixSteps, m.dialogHelpPermissionMatrixNote] },
  permissionAsset: { title: m.permissionGroupsTree, lines: [m.dialogHelpPermissionAssetSteps, m.dialogHelpPermissionAssetNote] },
  bulkEdit: { title: m.editSelected, lines: [m.dialogHelpBulkEditSteps, m.dialogHelpBulkEditNote] },
  bulkAdd: { title: m.addNode, lines: [m.dialogHelpBulkAddSteps, m.dialogHelpBulkAddNote] },
  globalSearch: { title: m.search, lines: [m.dialogHelpColumnFilterSteps, m.dialogHelpSmartSearch] },
  columnFilter: { title: m.filterOptions, lines: [m.dialogHelpColumnFilterSteps, m.dialogHelpColumnFilterNote] },
  choiceFilter: { title: m.filterSearchValues, lines: [m.dialogHelpChoiceFilterSteps, m.dialogHelpChoiceFilterNote] },
  sortPriority: { title: m.sortColumnBy, lines: [m.dialogHelpSortPrioritySteps, m.dialogHelpSortPriorityNote] },
  importLanguages: { title: m.languageSettings, lines: [m.dialogHelpImportLanguagesSteps, m.dialogHelpImportLanguagesNote] },
  quizSetup: { title: m.quizExam, lines: [m.dialogHelpQuizSetupSteps, m.dialogHelpQuizSetupNote] },
  cardExpressionEdit: { title: m.cardFormatExpression, lines: [m.dialogHelpCardExpressionEditSteps, m.dialogHelpCardExpressionEditNote] },
  permissionMembers: { title: m.permissionGroupUsers, lines: [m.dialogHelpPermissionMembersSteps, m.dialogHelpPermissionMembersNote] },
  layoutPositions: { title: m.systemEditPositions, lines: [m.dialogHelpLayoutPositionsSteps, m.dialogHelpLayoutPositionsNote] },
} as const;
export type DialogHelpTopic = keyof typeof dialogHelpTopics;

export const dialogHelpInformation: Partial<Record<DialogHelpTopic, readonly string[]>> = {
  newNode: [m.definePropertiesInTreeSettingsEnterOnly],
  editNode: [m.definePropertiesInTreeSettingsEnterOnly],
  propertyNode: [m.childSumExplanation, m.editableValuesAreFilledInitiallyAndKeep],
  properties: [m.childSumExplanation, m.editableValuesAreFilledInitiallyAndKeep],
  levels: [m.nodeLevelsHelp],
  interfaceModes: [m.interfaceModeHint],
  backups: [m.backupsArePrivateToTheAdminAnd, m.atLeast14BackupsAreRetainedPlus],
  bulkEdit: [m.enableFieldsToApplyToAllSelected],
  languagePacks: [m.languagePackPrivate],
  importLanguages: [m.importFileLanguagesHint],
  savedViews: [m.cardExpressionSavedViewHint],
  chat: [m.exampleAddCategoryProgrammingOrAddItem],
  layoutPositions: [m.systemLayoutHint],
};


/** Confirmations, information-only dialogs and simple single-field renames
 * intentionally do not get a second explanatory action. */
export function workspaceDialogHelpTopic(context: {
  modal?: string | null; authMode?: string; editId?: string | null; propertySource?: unknown; user?: { must_change?: number|boolean } | null;
}): DialogHelpTopic | undefined {
  switch (context.modal) {
    case "settings": return "settings";
    case "archivedTrees": return "archived";
    case "openTreePicker": return "pickTree";
    case "appManagement": return "originTrees";
    case "properties": return "properties";
    case "nodeLevels": return "levels";
    case "relationTypes": return "relations";
    case "interfaceModes": return "interfaceModes";
    case "treeRichExpressions": case "generalRichExpressions": return "cardExpressions";
    case "applicationSettings": return "appSettings";
    case "applicationSettingsImport": return "appSettingsImport";
    case "exportScope": return "exportScope";
    case "backups": return "backups";
    case "adminUsers": return "adminUsers";
    case "auth": return context.authMode === "register" ? "register" : "login";
    case "password": return context.user?.must_change ? undefined : "password";
    case "tree": return "newTree";
    case "node": return context.propertySource ? "propertyNode" : context.editId ? "editNode" : "newNode";
    case "treeActivity": return "activity";
    case "treePermissions": return "treePermissions";
    case "myTreePermissions": return "myPermissions";
    case "treeOps": return "treeOps";
    case "export": return "exportTree";
    case "exportLibrarySelected": case "exportLibraryAll": return "exportLibrary";
    case "types": return "types";
    case "typeDetails": return "typeDetails";
    case "folder": case "folderFromTree": case "folderParent": return "folder";
    case "folderOps": return "folderOps";
    case "libraryTreeMovement": return "libraryTreeMovement";
    case "approvals": return "approvals";
    case "drafts": return "drafts";
    case "account": return "account";
    case "googleSources": return "googleSources";
    case "community": return "community";
    case "chat": return "chat";
    case "import": return "importData";
    case "importPreview": return "importPreview";
    case "importArchivePreview": return "importArchive";
    case "forgot": return "forgot";
    case "reset": return "reset";
    case "languageSettings": return "languagePacks";
    default: return undefined;
  }
}

export function viewFormatHelpTopic(mode: string, section?: string, faceMode?: string): DialogHelpTopic {
  if (mode === "table") {
    if (section === "size") return "tableSize";
    if (section === "categories") return "tableVisibility";
    if (section === "order") return "tableOrder";
    if (section === "filter") return "tableFilter";
    return "tableMenu";
  }
  if (mode === "tree") return "outlineFormat";
  if (faceMode === "expression") return "cardExpressions";
  if (faceMode === "visibility") return "cardVisibility";
  if (faceMode === "order") return "cardOrder";
  if (faceMode === "format" || section === "front" || section === "back") return "cardStyle";
  return mode === "slides" ? "slidesGeneral" : "gridGeneral";
}
