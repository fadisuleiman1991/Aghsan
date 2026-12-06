"use client";
import { defineFeature } from "./define-feature";

export const Accounts = defineFeature(
  "Accounts",
  "$tr",
  "accountAction",
  "auth",
  "authMode",
  "authenticate",
  "busy",
  "capabilities",
  "modal",
  "openChildModal",
  "setAuth",
  "setAuthMode",
  "user",
);
export const useAccountsState = Accounts.useState;

export const Administration = defineFeature(
  "Administration",
  "$tr",
  "busy",
  "modal",
  "openTree",
  "run",
  "setModal",
  "setNotice",
  "setTypeForm",
  "trees",
  "typeForm",
  "typeName",
  "types",
  "visibility",
  "workspace",
);
export const useAdministrationState = Administration.useState;

export const Assistant = defineFeature(
  "Assistant",
  "$tr",
  "busy",
  "capabilities",
  "chat",
  "chatMessage",
  "chatMode",
  "chatPlan",
  "modal",
  "setChatMessage",
  "setChatMode",
  "setChatPlan",
  "tree",
);
export const useAssistantState = Assistant.useState;

export const Backups = defineFeature(
  "Backups",
  "$tr",
  "dirty",
  "language",
  "openTree",
  "workspace",
);
export const useBackupsState = Backups.useState;

export const Drafts = defineFeature(
  "Drafts",
  "$tr",
  "busy",
  "deleteSavedDraft",
  "draftError",
  "draftItems",
  "draftTreeId",
  "language",
  "restoreDraft",
  "user",
);
export const useDraftsState = Drafts.useState;

export const Export = defineFeature(
  "Export",
  "$tr",
  "busy",
  "columns",
  "exportFile",
  "exportOptions",
  "keys",
  "label",
  "modal",
  "preferences",
  "setColumns",
  "setExportOptions",
  "setNotice",
);
export const useExportState = Export.useState;

export const Import = defineFeature(
  "Import",
  "$tr",
  "busy",
  "definitions",
  "importFlow",
  "modal",
  "newTree",
  "setNewTree",
  "tree",
  "typeName",
  "types",
);
export const useImportState = Import.useState;

export const Library = defineFeature(
  "Library",
  "$tr",
  "busy",
  "dirty",
  "finishLibraryDrag",
  "folderExpanded",
  "folderForm",
  "folderRequest",
  "folders",
  "goHome",
  "libraryDropProps",
  "libraryDropTarget",
  "libraryItemDropProps",
  "libraryNodeList",
  "libraryOrder",
  "librarySearch",
  "logout",
  "manageFolder",
  "modal",
  "newFolder",
  "openChildModal",
  "openMetaTree",
  "openTree",
  "owned",
  "performLibraryMove",
  "protect",
  "run",
  "setDirty",
  "setFolderExpanded",
  "setFolderForm",
  "setLibraryDrag",
  "setLibrarySearch",
  "setLibraryZone",
  "setModal",
  "setNewTree",
  "setSidebar",
  "setTree",
  "sidebar",
  "startImport",
  "startLibraryDrag",
  "tree",
  "trees",
  "typeName",
  "types",
  "user",
  "workspace",
);
export const useLibraryState = Library.useState;

export const Preferences = defineFeature(
  "Preferences",
  "$tr",
  "auth",
  "busy",
  "inspectorSize",
  "modal",
  "openChildModal",
  "owned",
  "preferences",
  "recoveryToken",
  "resetPreferences",
  "run",
  "setAuth",
  "setDraftTreeId",
  "setInspectorSize",
  "setModal",
  "setNotice",
  "setRecoveryToken",
  "tree",
  "user",
  "workspace",
);
export const usePreferencesState = Preferences.useState;
