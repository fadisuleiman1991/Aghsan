import { systemTreeOptions, systemTreeSections } from "./system-tree-options";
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
function cardOrderFields(prefix:string):CatalogNode[]{
  const tools:[string,string,string,string][]=[
    ["bullet-list",m.cardFieldBulletList,m.systemCardFacesDescription,"List"],
    ["numbered-list",m.cardFieldNumberedList,m.systemCardFacesDescription,"ListOrdered"],
    ["line-spacing",m.cardFieldLineSpacing,m.systemCardFacesDescription,"ListChevronsUpDown"],
  ];
  return [...fields(prefix,files.cardFaces,[["position",m.cardFieldPosition,m.systemCardFacesDescription,"AlignCenterHorizontal"]]),
    ...([["top",m.cardFieldZoneTop,"AlignStartHorizontal"],["middle",m.cardFieldZoneMiddle,"AlignCenterHorizontal"],["bottom",m.cardFieldZoneBottom,"AlignEndHorizontal"]] as const).map(([zone,label,glyph])=>
      component(prefix+"-"+zone,label,m.systemCardFacesDescription,files.cardFaces,glyph,fields(zone==="top"?prefix:prefix+"-"+zone,files.cardFaces,tools))),
  ];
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
        ["save-current", m.logicFilterSaveCurrent, m.logicFilterBadName, "Save"],
        ["edit-saved", m.logicFilterEditSaved, m.logicFilterReference, "Pencil"],
        ["delete-saved", m.logicFilterRemove, m.savedExpressionDeleteConsequences, "Trash2"],
        ["delete-all", m.savedExpressionDeleteAll, m.savedExpressionDeleteConsequences, "Trash2"],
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
        ["type", m.treeType, m.systemTreeTypeFieldDescription, "ListTree"],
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
        [component("node-multiple-values",m.propertyMultipleValues,m.systemNodeFieldsDescription,editComponents+"fields/TypedPropertyInput.tsx","ListPlus",[
          component("node-multiple-add",m.propertyAddValue,m.propertyAddValue,editComponents+"fields/TypedPropertyInput.tsx","Plus"),
          component("node-multiple-remove",m.propertyRemoveValue,m.propertyRemoveValue,editComponents+"fields/TypedPropertyInput.tsx","X"),
        ])],
      ),
    ),
    component(
      "dialog-schema",
      m.treeProperties,
      m.systemSchemaDescription,
      files.schema,
      "ListTree",
      [
        ...fields("schema-field", files.schema, [
          ["name", m.name, m.systemFieldDescription],
          ["multiple",m.propertyMultipleValues,m.systemSchemaDescription,"SquareCheckBig"],
          ["translatable",m.propertyTreeTranslatable,m.systemSchemaDescription,"Languages"],
          ["default", m.defaultValue, m.systemDefaultFieldDescription],
        ]),
        component("schema-advanced-levels",m.propertyAppliesTo,m.systemSchemaDescription,files.schema,"ListTree"),
        component("schema-field-advanced",m.dialogAdvancedSettings,m.systemSchemaDescription,files.schema,"Settings2",
          fields("schema-advanced",files.schema,[
            ["display",m.propertyViewSettings,m.systemSchemaDescription,"Settings2"],
          ])),
      ],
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
          ...fields("card-face-"+side,files.cardFaces,[
            ["children",m.cardShowChildren,m.systemCardFacesDescription,"ListTree"],
            ["field-name",m.showPropertyName,m.systemCardFacesDescription,"Tag"],
            ["field-color",m.textColor,m.systemCardFacesDescription,"Palette"],
            ["field-size",m.cardFieldFontSize,m.systemCardFacesDescription,"Type"],
            ["field-align-menu",m.cardFieldAlignMenu,m.systemCardFacesDescription,"AlignCenter"],
            ["field-typography-menu",m.cardFieldTypographyMenu,m.systemCardFacesDescription,"Type"],
            ["field-align-start",m.cardFieldAlignStart,m.systemCardFacesDescription,"AlignLeft"],
            ["field-align-center",m.cardFieldAlignCenter,m.systemCardFacesDescription,"AlignCenter"],
            ["field-align-end",m.cardFieldAlignEnd,m.systemCardFacesDescription,"AlignRight"],
            ["field-bold",m.cardFieldBold,m.systemCardFacesDescription,"Bold"],
            ["field-italic",m.cardFieldItalic,m.systemCardFacesDescription,"Italic"],
            ["field-underline",m.cardFieldUnderline,m.systemCardFacesDescription,"Underline"],
            ["field-strike",m.cardFieldStrike,m.systemCardFacesDescription,"Strikethrough"],
            ["field-bullet-list",m.cardFieldBulletList,m.systemCardFacesDescription,"List"],
            ["field-numbered-list",m.cardFieldNumberedList,m.systemCardFacesDescription,"ListOrdered"],
            ["field-line-spacing",m.cardFieldLineSpacing,m.systemCardFacesDescription,"ListChevronsUpDown"],
            ["field-position",m.cardFieldPosition,m.systemCardFacesDescription,"AlignCenterHorizontal"],
            ["field-position-top",m.cardFieldZoneTop,m.systemCardFacesDescription,"AlignStartHorizontal"],
            ["field-position-middle",m.cardFieldZoneMiddle,m.systemCardFacesDescription,"AlignCenterHorizontal"],
            ["field-position-bottom",m.cardFieldZoneBottom,m.systemCardFacesDescription,"AlignEndHorizontal"],
          ]),
          component("card-face-" + side + "-studio", m.cardStudio, m.systemCardFacesDescription, files.cardFaces, "Image", [
            ...fields("card-face-" + side + "-studio", files.cardFaces, [
              ["show-title", m.cardStudioShowTitle, m.dialogHelpCardStyleNote, "Type"],
              ["tap", m.cardStudioFlip, m.cardStudioTap],
              ["double", m.cardStudioOpen, m.cardStudioDouble],
              ["desktop-enter", m.cardStudioEnter, m.cardStudioDouble, "FolderOpen"],
              ["desktop-view", m.cardStudioView, m.systemCardFacesDescription, "Eye"],
              ["desktop-download", m.downloadAttachment, m.systemCardFacesDescription, "Download"],
              ["desktop-favorite", m.addNodeToFavorites, m.systemCardFacesDescription, "Star"],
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
        ["type", m.treeType, m.systemTreeTypeFieldDescription, "ListTree"],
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
    component("format-grid-export",m.export,m.directViewExportHelp,editComponents+"toolbar/DirectViewExportDialog.tsx","FileDown",
      fields("format-grid-export",editComponents+"toolbar/DirectViewExportDialog.tsx",[
        ["faces",m.directViewExportFaces,m.directViewExportHelp,"FlipHorizontal"],
        ["cards-per-row",m.cardsPerRow,m.directViewExportHelp,"Rows3"],
      ])),
    component(
      "dialog-view-format", m.desktopViewFormat, m.systemDescriptionDisplay,
      editComponents + "toolbar/ViewFormatControl.tsx", "SlidersHorizontal",
      [
        component("format-outline", m.formatOutlineView, m.systemDescriptionDisplay,
          editComponents + "toolbar/ViewFormatControl.tsx", "SlidersHorizontal"),
        component("dialog-column-settings", m.formatTableView, m.systemDescriptionDisplay,
          editComponents + "toolbar/ViewFormatControl.tsx", "SlidersHorizontal",
          [
            component("column-settings-size-alignment", m.tableColumnFormatOptions, m.systemDescriptionDisplay,
              editComponents + "table/TableSettingsPanel.tsx", "Settings2",
              fields("column-settings", editComponents + "table/TableSettingsPanel.tsx", [
                ["fit-content", m.fitTableColumnContents, m.systemDescriptionDisplay,"MoveHorizontal"],
                ["simple-header", m.simpleTableHeader, m.systemDescriptionDisplay,"PanelTop"],
              ])),
            component("column-settings-display", m.tableColumnVisibilityOptions, m.systemDescriptionDisplay,
              editComponents + "table/TableSettingsPanel.tsx", "Eye",
              fields("column-settings-display", editComponents + "table/TableSettingsPanel.tsx", [
                ["field-color",m.textColor,m.systemDescriptionDisplay,"Palette"],
                ["field-size",m.cardFieldFontSize,m.systemDescriptionDisplay,"Type"],
                ["field-align-menu",m.cardFieldAlignMenu,m.systemDescriptionDisplay,"AlignCenter"],
                ["field-typography-menu",m.cardFieldTypographyMenu,m.systemDescriptionDisplay,"Type"],
                ["field-align-start",m.cardFieldAlignStart,m.systemDescriptionDisplay,"AlignLeft"],
                ["field-align-center",m.cardFieldAlignCenter,m.systemDescriptionDisplay,"AlignCenter"],
                ["field-align-end",m.cardFieldAlignEnd,m.systemDescriptionDisplay,"AlignRight"],
                ["field-bold",m.cardFieldBold,m.systemDescriptionDisplay,"Bold"],
                ["field-italic",m.cardFieldItalic,m.systemDescriptionDisplay,"Italic"],
                ["field-underline",m.cardFieldUnderline,m.systemDescriptionDisplay,"Underline"],
                ["field-strike",m.cardFieldStrike,m.systemDescriptionDisplay,"Strikethrough"],
            ["field-bullet-list",m.cardFieldBulletList,m.systemDescriptionDisplay,"List"],
            ["field-numbered-list",m.cardFieldNumberedList,m.systemDescriptionDisplay,"ListOrdered"],
            ["field-line-spacing",m.cardFieldLineSpacing,m.systemDescriptionDisplay,"ListChevronsUpDown"],
                ["field-reset",m.cardFieldResetStyle,m.systemDescriptionDisplay,"RotateCcw"],
              ])),
            component("column-settings-order", m.tableColumnOrderOptions, m.systemDescriptionDisplay,
              editComponents + "table/TableSettingsPanel.tsx", "ListOrdered"),
            component("column-settings-filter-sort", m.tableColumnFilterSortOptions, m.systemDescriptionDisplay,
              editComponents + "table/TableSettingsPanel.tsx", "ListFilter",
              fields("column-settings-filter-sort", editComponents + "table/TableSettingsPanel.tsx", [
                ["clear", m.clearFiltersAndSorting, m.systemDescriptionDisplay,"FilterX"],
              ])),
            component("column-settings-operations-table", m.propertyOperationsTable, m.systemDescriptionDisplay,
              editComponents + "toolbar/ViewFormatControl.tsx", "TableProperties"),
          ]),
        component("format-grid", m.formatGridView, m.systemDescriptionDisplay,
          editComponents + "toolbar/ViewFormatControl.tsx", "SlidersHorizontal", [
            component("format-grid-general",m.formatGeneralSettings,m.systemDescriptionDisplay,editComponents+"toolbar/ViewFormatControl.tsx","Settings2"),
            component("format-grid-front",m.frontFace,m.systemCardFacesDescription,files.cardFaces,"Square", [
              component("format-grid-front-format",m.cardFormatStyle,m.systemCardFacesDescription,files.cardFaces,"Settings2"),
              component("format-grid-front-visibility",m.cardFormatVisibility,m.systemCardFacesDescription,files.cardFaces,"Eye"),
              component("format-grid-front-order",m.cardFormatOrder,m.systemCardFacesDescription,files.cardFaces,"ListOrdered",
                cardOrderFields("format-grid-front-order")),
            ]),
            component("format-grid-back",m.backFace,m.systemCardFacesDescription,files.cardFaces,"FlipHorizontal", [
              component("format-grid-back-format",m.cardFormatStyle,m.systemCardFacesDescription,files.cardFaces,"Settings2"),
              component("format-grid-back-visibility",m.cardFormatVisibility,m.systemCardFacesDescription,files.cardFaces,"Eye"),
              component("format-grid-back-order",m.cardFormatOrder,m.systemCardFacesDescription,files.cardFaces,"ListOrdered",
                cardOrderFields("format-grid-back-order")),
            ]),
          ]),
        component("format-slides", m.formatSlideView, m.systemDescriptionDisplay,
          editComponents + "toolbar/ViewFormatControl.tsx", "SlidersHorizontal", [
            component("format-slides-general",m.formatGeneralSettings,m.systemDescriptionDisplay,editComponents+"toolbar/ViewFormatControl.tsx","Settings2"),
            component("format-slides-front",m.frontFace,m.systemCardFacesDescription,files.cardFaces,"Square", [
              component("format-slides-front-format",m.cardFormatStyle,m.systemCardFacesDescription,files.cardFaces,"Settings2"),
              component("format-slides-front-visibility",m.cardFormatVisibility,m.systemCardFacesDescription,files.cardFaces,"Eye"),
              component("format-slides-front-order",m.cardFormatOrder,m.systemCardFacesDescription,files.cardFaces,"ListOrdered",
                cardOrderFields("format-slides-front-order")),
            ]),
            component("format-slides-back",m.backFace,m.systemCardFacesDescription,files.cardFaces,"FlipHorizontal", [
              component("format-slides-back-format",m.cardFormatStyle,m.systemCardFacesDescription,files.cardFaces,"Settings2"),
              component("format-slides-back-visibility",m.cardFormatVisibility,m.systemCardFacesDescription,files.cardFaces,"Eye"),
              component("format-slides-back-order",m.cardFormatOrder,m.systemCardFacesDescription,files.cardFaces,"ListOrdered",
                cardOrderFields("format-slides-back-order")),
            ]),
          ]),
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
        ["shared-preview", m.sharedFilePreview, m.systemAttachmentFieldDescription, "Upload"],
        ["shared-media-selection", m.sharedMediaInclude, m.sharedMediaHelp],
        ["shared-media-name", m.name, m.sharedMediaHelp],
        ["shared-media-preview", m.sharedMediaPreview, m.sharedMediaHelp, "Upload"],
      ]),
      ...fields("import-source", files.import, [
        ["source",m.importSourceType,m.systemImportDialogDescription],
        ["links",m.externalLinksInput,m.externalLinksHelp],
        ["metadata",m.externalLinksMetadataUnavailable,m.externalLinksHelp],
        ["classification",m.externalLinksClassify,m.externalLinksClassifyHelp],
        ["semantic-classification",m.semanticClassification,m.semanticClassificationConsent],
      ]),
      component("import-path-files", m.importPathFiles, m.bulkImageHelp, editComponents + "tree-settings/BulkImagesDialog.tsx", "FileUp", fields("bulk-images", editComponents + "tree-settings/BulkImagesDialog.tsx", [
        ["choose",m.bulkImageChoose,m.bulkImageHelp,"Upload"],["target",m.bulkImageTarget,m.bulkImageUnmatched,"ListTree"],
        ["extra",m.bulkImageExtra,m.bulkImageExtraHint,"ImagePlus"],["skip",m.bulkImageSkip,m.bulkImageHelp,"X"],["apply",m.bulkImageApply,m.bulkImageHelp,"Save"],
      ])),
      component("import-path-table", m.importPathTable, m.bulkUpdateHelp, editComponents + "tree-settings/BulkPropertyUpdates.tsx", "ListTree", fields("bulk-values", editComponents + "tree-settings/BulkPropertyUpdates.tsx", [
        ["file",m.bulkUpdateDataFile,m.bulkUpdateHelp,"Upload"],["manual",m.bulkUpdateManual,m.bulkUpdateHelp,"Pencil"],
        ["preview",m.bulkUpdatePreview,m.bulkUpdateHelp,"Eye"],["match-column",m.bulkUpdatePathHeader,m.bulkUpdateHelp,"ListTree"],
        ["clear",m.bulkUpdateClearBlank,m.bulkUpdateHelp,"X"],["confirm",m.bulkUpdateConfirm,m.bulkUpdateHelp,"SquareCheckBig"],["apply",m.bulkUpdateApply,m.bulkUpdateHelp,"Save"],
      ])),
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
        [...fields("import-preview-settings", files.preview, [["mode", m.treeSettingsImportMode, m.treeSettingsAdapted]]),
          component("import-safety-report", m.importSafety, m.importSafetyApproval, "src/features/import/components/ImportSafetyReport.tsx", "Info", fields("import-safety", "src/features/import/components/ImportSafetyReport.tsx", [["approval",m.importSafetyApproval,m.systemFieldDescription]]))],
      ),
    ]),
    component(
      "dialog-export",
      m.export,
      m.systemExportDialogDescription,
      files.export,
      "Download",
      fields("export-field", files.export, [
        ["scope", m.exportNodeScope, m.systemExportDialogDescription],
        ["with-settings", m.treeExportWithSettings, m.systemExportDialogDescription],
        ["settings-only", m.treeExportSettingsOnly, m.systemExportDialogDescription],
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
          systemTreeSections.map(section=>component("system-picker-section-"+section.id,section.label,section.label,
            "src/features/app-management/SystemTreePicker.tsx",section.id==="functional"?"FolderTree":"Settings",
            systemTreeOptions.filter(option=>option.section===section.id).map(({id,label,icon})=>component(
              "system-picker-" + id, label, id === "library" ? m.systemDescriptionAdvanced : label,
              "src/features/app-management/SystemTreePicker.tsx",icon.displayName ?? "ListTree",
            )),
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
        component("dialog-google-sources",m.googleSources,m.googleSourcesInfo,"src/features/external-sources/components/GoogleSourcesDialog.tsx","Cloud",fields("google-source","src/features/external-sources/components/GoogleSourcesDialog.tsx",[
          ["refresh",m.googleSourceRefresh,m.googleSourcesInfo],
          ["auto-refresh",m.googleSourceAutoRefresh,m.googleSourcesInfo],
        ])),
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
    component("dialog-library-tree-movement",m.libraryTreeMovement,m.libraryTreeMovementHelp,
      editComponents+"node-actions/BranchMovement.tsx","ArrowLeftRight",
      fields("library-tree-movement",editComponents+"node-actions/BranchMovement.tsx",[
        ["adapt",m.adaptChildOrSiblingNodes,m.libraryTreeMovementHelp],
        ["indent",m.libraryIndent,m.libraryTreeMovementHelp,"IndentIncrease"],
        ["outdent",m.libraryOutdent,m.libraryTreeMovementHelp,"IndentDecrease"],
      ])),
    component(
      "dialog-folder-actions",
      m.folderOperations,
      m.systemDialogFolderDescription,
      library + "components/FolderOpsDialog.tsx",
      "Folder",
      fields("folder-action", library + "components/FolderOpsDialog.tsx", [
        ["move",m.libraryIndentAndOutdent,m.systemOpMove,"ArrowLeftRight"],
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
        ["unavailable", m.draftOriginalUnavailable, m.draftOriginalUnavailableHelp],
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
        ["ai-consent", m.assistantConsentCheck, m.assistantTrialConsent],
        ["ai-preview", m.assistantPreparePreview, m.assistantPreviewPending],
      ]),
    ),
    component(
      "dialog-help",
      m.desktopHelp,
      m.systemHelpDialogDescription,
      workspace + "HelpDialog.tsx",
      "BookOpen",
    ),
  ],
);
