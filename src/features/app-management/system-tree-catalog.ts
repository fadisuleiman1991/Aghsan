import { messages as m } from "../../shared/i18n/translations";

const editor = "src/features/tree-editor/";
const editComponents = editor + "components/";
const library = "src/features/library/";
const workspace = "src/workspace/components/";
const accounts = "src/features/accounts/components/";
const preferences = "src/features/preferences/components/";
const files = {
  node: editComponents + "node-actions/NodeDialog.tsx",
  newTree: editComponents + "tree-settings/TreeDialog.tsx",
  folder: library + "components/FolderDialog.tsx",
  schema: "src/features/tree-editor/property-management/PropertyNodeDialog.tsx",
  cardFaces: editComponents + "cards/CardFacesEditor.tsx",
  settings: library + "components/LibrarySettings.tsx",
  accounts: accounts + "AccountDialog.tsx",
  auth: accounts + "AuthenticationDialog.tsx",
  users: accounts + "AdminUsersDialog.tsx",
  recovery: accounts + "ForgotDialog.tsx",
  import: "src/features/import/components/ImportDialog.tsx",
  importOptions: "src/features/import/components/ImportOptions.tsx",
  preview: "src/features/import/components/ImportPreviewDialog.tsx",
  export: "src/features/export/components/ExportDialog.tsx",
  backups: "src/features/backups/components/BackupsDialog.tsx",
  outline: editComponents + "outline/TreeView.tsx",
  table: editComponents + "table/TableView.tsx",
  grid: editComponents + "cards/GridView.tsx",
  slides: editComponents + "cards/SlidesView.tsx",
  tool: workspace + "WorkspaceToolbar.tsx",
  logicFilter: editComponents + "toolbar/LogicFilterEditor.tsx",
} as const;

export const interfaceSources = {
  application: workspace + "WorkspaceScreen.tsx",
  header: workspace + "WorkspaceHeader.tsx",
  sidebar: library + "components/LibrarySidebar.tsx",
  workspace: workspace + "WorkspaceContent.tsx",
  toolbar: files.tool,
  display: editComponents + "TreeCanvas.tsx",
  theme: preferences + "ThemeOptions.tsx",
  language: preferences + "LanguageMenu.tsx",
  grouping: library + "hooks/useLibraryView.ts",
  motion: files.settings,
  account: files.accounts,
  views: { tree: files.outline, table: files.table, grid: files.grid, slides: files.slides },
  utilities: {
    favorites: editComponents + "toolbar/FavoriteNodes.tsx",
    savedViews: editComponents + "toolbar/SavedViews.tsx",
    translation: workspace + "WorkspaceTranslationAudit.tsx",
    results: editComponents + "toolbar/TreeProgress.tsx",
  },
  command: {
    add: editComponents + "toolbar/TreeActions.tsx",
    save: editComponents + "toolbar/TreeActions.tsx",
    undo: editComponents + "toolbar/TreeActions.tsx",
    redo: editComponents + "toolbar/TreeActions.tsx",
    search: editComponents + "toolbar/SearchControl.tsx",
    selectAll: editComponents + "toolbar/CanvasActions.tsx",
    nodeMenu: editComponents + "node-actions/NodeOperations.tsx",
    directEntry: editComponents + "DirectEntry.tsx",
  },
};

export const operationSources = {
  commands: editor + "hooks/useTreeCommandActions.ts",
  history: editor + "hooks/useTreeEditor.ts",
  clipboard: editor + "clipboard/useBranchClipboard.ts",
  presentation: editor + "hooks/useTreePresentation.ts",
  move: editor + "hooks/useCanvasDrag.ts",
  save: editor + "lifecycle/useTreeActions.ts",
};

export type CatalogNode = {
  id: string;
  label: string;
  description: string;
  path: string;
  glyph: string;
  children?: CatalogNode[];
};
function component(
  id: string,
  label: string,
  description: string,
  path: string,
  glyph = "Info",
  children?: CatalogNode[],
): CatalogNode {
  return { id, label, description, path, glyph, children };
}
function fields(prefix: string, path: string, rows: [string, string, string, string?][]) {
  return rows.map(([id, label, description, glyph]) =>
    component(prefix + "-" + id, label, description, path, glyph),
  );
}

// This tree describes what the user sees, independent of how each operation is implemented.
export const interfaceDialogs: CatalogNode = component(
  "interface-dialogs",
  m.systemDialogs,
  m.systemDialogsDescription,
  "src/shared/ui/Dialog.tsx",
  "PanelsTopLeft",
  [
    component(
      "dialog-logic-filter",
      m.logicFilterTitle,
      m.logicFilterHelp,
      files.logicFilter,
      "ListFilter",
      fields("logic-filter", files.logicFilter, [
        ["name", m.logicFilterName, m.logicFilterBadName],
        ["expression", m.logicFilterExpression, m.logicFilterReference],
        ["result", m.quizOutcome, m.logicFilterBoolean],
      ]),
    ),
    component(
      "dialog-tree",
      m.newTree,
      m.systemDialogTreeDescription,
      files.newTree,
      "GitBranch",
      fields("tree-field", files.newTree, [
        ["name", m.treeName, m.treeNameRequired],
        ["type", m.treeType, m.systemTreeTypeFieldDescription],
        ["example", m.systemExampleField, m.systemExampleFieldDescription],
        ["import", m.import, m.systemTreeExampleImport, "FileUp"],
      ]).concat(
        fields("tree-example", editor + "components/tree-settings/TreeExampleFields.tsx", [
          ["nodes", m.sampleNodeCount, m.sampleNodeCount],
          ["depth", m.sampleDepth, m.sampleDepth],
          ["properties", m.samplePropertyCount, m.samplePropertyCount],
          ["relations", m.sampleRelationCount, m.sampleRelationCount],
          ["shortcuts", m.sampleShortcutCount, m.sampleShortcutCount],
          ["values", m.sampleValueType, m.sampleValueType],
        ]),
        fields("tree-destination", library + "components/FolderPickerField.tsx", [
          ["folder", m.folder, m.systemFolderFieldDescription, "Folder"],
        ]),
        fields("tree-language", library + "components/NameTranslationFields.tsx", [
          ["translations", m.languageSettings, m.systemTranslationFieldDescription, "Languages"],
        ]),
      ),
    ),
    component(
      "dialog-folder",
      m.newFolder,
      m.systemDialogFolderDescription,
      files.folder,
      "Folder",
      fields("folder-field", files.folder, [
        ["name", m.folderName, m.folderNamesCannotExceed100Characters],
        ["parent", m.parentFolder, m.systemFolderFieldDescription, "Folder"],
        ["appearance", m.folderColor, m.systemDescriptionTheme, "Palette"],
      ]),
    ),
    component(
      "dialog-node",
      m.editNode,
      m.systemDialogNodeDescription,
      files.node,
      "Pencil",
      fields("node-field", files.node, [
        ["name", m.name, m.systemFieldDescription],
        ["description", m.description, m.systemFieldDescription],
        ["save", m.saveChanges, m.systemOpEdit, "Save"],
      ]).concat(
        [
          component(
            "node-field-attachment",
            m.nodeAttachment,
            m.systemAttachmentFieldDescription,
            "src/shared/ui/FileField.tsx",
            "FileCode2",
          ),
        ],
        fields("node-type-fields", editComponents + "fields/NodeTypeFields.tsx", [
          ["properties", m.customProperties, m.systemNodeFieldsDescription],
        ]),
      ),
    ),
    component(
      "dialog-schema",
      m.treeProperties,
      m.systemSchemaDescription,
      files.schema,
      "ListTree",
      fields("schema-field", files.schema, [
        ["name", m.name, m.systemFieldDescription],
        ["default", m.defaultValue, m.systemDefaultFieldDescription],
      ]),
    ),
    component(
      "dialog-card-faces",
      m.slideAndGridCardFaces,
      m.systemCardFacesDescription,
      files.cardFaces,
      "LayoutGrid",
      (["front", "back"] as const).map(side => component(
        "card-face-" + side, side === "front" ? m.frontFace : m.backFace, m.systemCardFacesDescription,
        files.cardFaces, "LayoutGrid", [
          component("card-face-" + side + "-studio", m.cardStudio, m.systemCardFacesDescription, files.cardFaces, "Image", [
            ...fields("card-face-" + side + "-studio", files.cardFaces, [
              ["tap", m.cardStudioFlip, m.cardStudioTap], ["hold", m.cardStudioOpen, m.cardStudioHold],
              ["double", m.downloadAttachment, m.cardStudioDouble],
            ]),
          ]),
        ],
      )),
    ),
    component(
      "dialog-keyboard-shortcut",
      m.systemEditShortcut,
      m.manageShortcutNote,
      "src/features/app-management/SystemNodeEditor.tsx",
      "Keyboard",
      fields("shortcut-field", "src/features/app-management/SystemNodeEditor.tsx", [
        ["key", m.systemNodeShortcut, m.manageShortcutNote, "Keyboard"],
      ]),
    ),
    component(
      "dialog-tree-ops",
      m.treeOperations,
      m.systemTreeOpsDescription,
      editComponents + "tree-settings/TreeOpsDialog.tsx",
      "Ellipsis",
      fields("tree-ops", editComponents + "tree-settings/TreeOpsDialog.tsx", [
        ["type", m.treeType, m.systemTreeTypeFieldDescription],
      ]),
    ),
    component(
      "dialog-node-levels", m.nodeLevels, m.systemNodeFieldsDescription,
      editComponents + "tree-settings/NodeLevelsDialog.tsx", "ListTree",
    ),
    component(
      "dialog-node-relations", m.relationTypes, m.systemNodeFieldsDescription,
      editComponents + "tree-settings/NodeRelationsDialog.tsx", "ListTree",
    ),
    component(
      "dialog-view-format", m.desktopViewFormat, m.systemDescriptionDisplay,
      editComponents + "toolbar/ViewFormatControl.tsx", "LayoutGrid",
      [
        component("dialog-column-settings", m.tableSettingsMenu, m.systemDescriptionDisplay,
          editComponents + "table/TableSettingsPanel.tsx", "Table2",
          fields("column-settings", editComponents + "table/TableSettingsPanel.tsx", [
            ["fit-content", m.fitTableColumnContents, m.systemDescriptionDisplay],
            ["simple-header", m.simpleTableHeader, m.systemDescriptionDisplay],
          ])),
      ],
    ),
    component(
      "dialog-quiz-exam", m.quizExam, m.systemOpResults,
      editComponents + "toolbar/QuizExam.tsx", "ListChecks",
      fields("exam-plan", editComponents + "toolbar/QuizExam.tsx", [
        ["count", m.quizExamCount, m.systemOpResults],
        ["points", m.quizExamTotalPoints, m.systemOpResults],
        ["pass", m.quizExamPassMode, m.systemOpResults],
        ["resume", m.quizExamResume, m.systemOpResults],
        ["start", m.quizExamStart, m.systemOpResults],
        ["finish", m.quizExamFinish, m.systemOpResults],
      ]).concat([
        component("dialog-exam-history", m.quizExamHistory, m.systemOpResults,
          editComponents + "toolbar/QuizExamHistory.tsx", "ChartNoAxesColumn"),
      ]),
    ),
    component(
      "dialog-activity", m.treeActivity, m.systemOpSave,
      editComponents + "tree-settings/TreeActivityDialog.tsx", "ListChecks",
      fields("activity-field", editComponents + "tree-settings/TreeActivityDialog.tsx", [
        ["period", m.treeActivityPeriod, m.systemFieldDescription],
        ["delete", m.treeActivityDelete, m.treeActivityDeleteConfirm, "Trash2"],
        ["clear", m.treeActivityClear, m.treeActivityClearConfirm, "Trash2"],
      ]),
    ),
    component(
      "dialog-saved-views",
      m.savedViews,
      m.systemOpViews,
      editComponents + "toolbar/SavedViews.tsx",
      "Bookmark",
    ),
    component("dialog-import", m.import, m.systemImportDialogDescription, files.import, "Upload", [
      ...fields("import-field", files.import, [
        ["file", m.chooseAFileToImport, m.systemAttachmentFieldDescription],
      ]),
      component("dialog-import-languages", m.languageSettings, m.systemImportDialogDescription,
        "src/features/import/components/ImportLanguagesDialog.tsx", "Languages"),
      ...fields("import-option", files.importOptions, [
        ["mapping", m.importSettingsAndFieldMapping, m.systemImportDialogDescription],
      ]),
      component(
        "import-preview",
        m.previewImportedData,
        m.previewShowsTheFirst200NodesThe,
        files.preview,
        "Info",
      ),
    ]),
    component(
      "dialog-export",
      m.export,
      m.systemExportDialogDescription,
      files.export,
      "Download",
      fields("export-field", files.export, [
        ["type", m.fileType, m.exportWordExcelPdf],
        ["language", m.exportLanguage, m.exportLanguageFallback, "Languages"],
        ["other", m.exportOtherOptions, m.systemExportDialogDescription],
      ]),
    ),
    component(
      "dialog-settings",
      m.workspaceSettings,
      m.systemSettingsDialogDescription,
      files.settings,
      "Settings",
      [
        component(
          "dialog-system-trees",
          m.advancedManagementTrees,
          m.advancedManagementTrees,
          "src/features/app-management/SystemTreePicker.tsx",
          "FolderTree",
          [
            ["library", m.systemLibraryTree, "FolderTree"],
            ["interface", m.manageInterface, "PanelsTopLeft"],
            ["operations", m.systemSettingsOperations, "Settings"],
            ["code", m.manageCode, "CodeXml"],
            ["tests", m.manageTests, "ListChecks"],
            ["properties", m.systemPropertiesOfProperties, "ListTree"],
          ].map(([id, title, glyph]) => component(
            "system-picker-" + id, title, id === "library" ? m.systemDescriptionAdvanced : title,
            "src/features/app-management/SystemTreePicker.tsx", glyph,
          )),
        ),
        component(
          "dialog-language-packs",
          m.languageSettings,
          m.systemDescriptionLocale,
          preferences + "LanguagePacksDialog.tsx",
          "Languages",
        ),
        component(
          "dialog-show-archived",
          m.libraryArchivedTrees,
          m.systemArchivedVisibilityDescription,
          library + "components/ArchivedTreesDialog.tsx",
          "Archive",
          [
            component(
              "archive-show-in-sidebar",
              m.libraryShowArchivedInSidebar,
              m.systemArchivedVisibilityDescription,
              library + "components/ArchivedTreesDialog.tsx",
              "Archive",
            ),
          ],
        ),
        component(
          "dialog-tree-types",
          m.treeTypes,
          m.systemTreeTypeFieldDescription,
          "src/features/meta/components/TypesDialog.tsx",
          "ListTree",
        ),
      ],
    ),
    component(
      "dialog-account",
      m.accountSettings,
      m.systemDescriptionAccount,
      files.accounts,
      "User",
      [
        component(
          "account-profile-photo",
          m.systemProfilePhoto,
          m.systemProfilePhotoDescription,
          accounts + "AccountProfile.tsx",
          "Image",
        ),
        ...fields("account-field", accounts + "AccountProfile.tsx", [
          ["name", m.name, m.systemFieldDescription],
          ["email", m.emailAddress, m.systemFieldDescription],
        ]),
        ...fields("account-password", files.accounts, [
          ["change", m.changePassword, m.systemRecoveryDialogDescription],
        ]),
        component(
          "account-profile-discovery",
          m.systemProfileDiscovery,
          m.systemProfileDiscoveryDescription,
          accounts + "AccountProfile.tsx",
          "User",
        ),
        component(
          "dialog-community",
          m.systemFindPeople,
          m.systemFindPeopleDescription,
          accounts + "CommunityDirectory.tsx",
          "Search",
          [
            component(
              "dialog-community-contact",
              m.systemContactPeople,
              m.systemContactPeopleDescription,
              accounts + "CommunityDirectory.tsx",
              "MessageSquare",
            ),
          ],
        ),
      ],
    ),
    component(
      "dialog-login",
      m.logIn,
      m.systemLoginDialogDescription,
      files.auth,
      "User",
      fields("login-field", files.auth, [
        ["email", m.emailAddress, m.systemFieldDescription],
        ["password", m.password, m.systemFieldDescription],
      ]),
    ),
    component(
      "dialog-recovery",
      m.passwordRecovery,
      m.systemRecoveryDialogDescription,
      files.recovery,
      "User",
      fields("recovery-field", files.recovery, [
        ["email", m.emailAddress, m.systemFieldDescription],
      ]),
    ),
    component(
      "dialog-users",
      m.adminManageUsers,
      m.systemUsersDialogDescription,
      files.users,
      "User",
      [
        component(
          "dialog-users-list",
          m.adminManageUsers,
          m.systemUsersDialogDescription,
          accounts + "AdminUsersList.tsx",
          "Table2",
        ),
        component(
          "dialog-users-recovery",
          m.passwordRecovery,
          m.systemRecoveryDialogDescription,
          accounts + "ManualRecoveryLinkDialog.tsx",
          "User",
        ),
      ],
    ),
    component(
      "dialog-backups",
      m.backupAndRestore,
      m.systemBackupDialogDescription,
      files.backups,
      "Save",
      fields("backups-field", files.backups, [
        ["create", m.backUpNow, m.systemBackupDialogDescription],
        ["snapshot", m.chooseABackup, m.systemBackupDialogDescription],
        ["restore", m.chooseATree, m.systemBackupDialogDescription],
      ]),
    ),
    component(
      "dialog-new-node",
      m.newNode,
      m.systemDialogNodeDescription,
      files.node,
      "Plus",
      fields("new-node-field", files.node, [
        ["name", m.name, m.systemFieldDescription],
        ["description", m.description, m.systemFieldDescription],
      ]).concat([
        component(
          "new-node-field-file",
          m.nodeAttachment,
          m.systemAttachmentFieldDescription,
          "src/shared/ui/FileField.tsx",
          "FileCode2",
        ),
      ]),
    ),
    component(
      "dialog-rename",
      m.rename,
      m.systemFieldDescription,
      editComponents + "tree-settings/TreeNameDialog.tsx",
      "Pencil",
      fields("rename-field", editComponents + "tree-settings/TreeNameDialog.tsx", [
        ["name", m.treeName, m.treeNameRequired],
      ]),
    ),
    component(
      "dialog-folder-actions",
      m.folderOperations,
      m.systemDialogFolderDescription,
      library + "components/FolderOpsDialog.tsx",
      "Folder",
      fields("folder-action", library + "components/FolderOpsDialog.tsx", [
        ["new", m.addSubfolder, m.systemFolderFieldDescription, "Plus"],
        ["edit", m.editNameAndColor, m.systemDialogFolderDescription, "Pencil"],
        ["delete", m.deleteFolderKeepContents, m.deleteTheFolderAndMoveItsContents, "Trash2"],
      ]),
    ),
    component(
      "dialog-register",
      m.createAccount,
      m.systemLoginDialogDescription,
      files.auth,
      "User",
      fields("register-field", files.auth, [
        ["name", m.accountDisplayName, m.systemFieldDescription],
        ["email", m.emailAddress, m.systemFieldDescription],
        ["password", m.password, m.atLeast12Characters],
      ]),
    ),
    component(
      "dialog-change-password",
      m.changePassword,
      m.systemRecoveryDialogDescription,
      files.auth,
      "User",
      fields("change-password-field", files.auth, [
        ["current", m.currentPassword, m.systemFieldDescription],
        ["new", m.newPassword, m.atLeast12Characters],
      ]),
    ),
    component(
      "dialog-reset-password",
      m.setANewPassword,
      m.systemRecoveryDialogDescription,
      preferences + "ResetDialog.tsx",
      "User",
      fields("reset-password-field", preferences + "ResetDialog.tsx", [
        ["new", m.newPassword, m.atLeast12Characters],
      ]),
    ),
    component(
      "dialog-publication",
      m.treePublicationRequests,
      m.systemUsersDialogDescription,
      "src/features/meta/components/ApprovalsDialog.tsx",
      "Globe",
      fields("publication-action", "src/features/meta/components/ApprovalsDialog.tsx", [
        ["approve", m.approvePublication, m.systemFieldDescription],
        ["reject", m.rejectPublication, m.systemFieldDescription],
      ]),
    ),
    component(
      "dialog-drafts",
      m.draftsOnThisDevice,
      m.systemOpSave,
      "src/features/drafts/components/DraftsDialog.tsx",
      "Save",
      fields("draft-action", "src/features/drafts/components/DraftsDialog.tsx", [
        ["restore", m.restoreDraft, m.systemOpSave],
        ["delete", m.deleteDraft, m.discardChanges, "Trash2"],
      ]),
    ),
    component(
      "dialog-leave",
      m.unsavedChanges,
      m.whatWouldYouLikeToDoWith,
      editComponents + "tree-settings/LeaveTreeDialog.tsx",
      "Info",
      fields("leave-action", editComponents + "tree-settings/LeaveTreeDialog.tsx", [
        ["save", m.save, m.systemOpSave, "Save"],
        ["draft", m.saveAsDraft, m.systemOpSave, "Save"],
        ["discard", m.discardChanges, m.systemFieldDescription, "Trash2"],
      ]),
    ),
    component(
      "dialog-logout",
      m.logOut,
      m.confirmWorkspaceLogout,
      workspace + "WorkspaceActionConfirmation.tsx",
      "User",
    ),
    component(
      "dialog-assistant",
      m.dataManagementAssistant,
      m.commandAssistantWorksLocally,
      "src/features/assistant/components/ChatDialog.tsx",
      "Sparkles",
      fields("assistant-field", "src/features/assistant/components/ChatDialog.tsx", [
        ["message", m.yourMessageToTheAssistant, m.enterARequestToApplyToThe],
      ]),
    ),
    component(
      "dialog-help",
      m.userGuide,
      m.systemHelpDialogDescription,
      workspace + "HelpDialog.tsx",
      "Info",
    ),
  ],
);
