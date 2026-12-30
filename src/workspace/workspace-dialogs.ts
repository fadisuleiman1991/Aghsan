import { messages as m } from "../shared/i18n/translations";

type DialogUser = { role: string; must_change?: number | boolean } | null | undefined;
type DialogContext = {
  user: DialogUser;
  authMode: string;
  editId?: string | null;
  folderId?: string | null;
};
type Descriptor = {
  title: string | ((context: DialogContext) => string);
  className?: string;
  keyboardGroups?: readonly string[];
  expandable?: boolean;
  // Protects dialog content only. The API remains responsible for authorization.
  access?: (user: DialogUser) => boolean;
};

const wide = "modal wide";
const exportDialog = {
  expandable: true,
  title: m.export,
  className: wide,
  keyboardGroups: [
    "export-word",
    "export-excel",
    "export-data",
    "export-advanced-word",
    "export-advanced-excel",
    "export-advanced-data",
    "export-other",
  ],
};
const importPreviewDialog = { expandable: true, title: m.previewImportedData, className: wide };
const admin = (user: DialogUser) => user?.role === "admin";
const signedIn = (user: DialogUser) => !!user;
const activeUser = (user: DialogUser) => !!user && !user.must_change;

const dialogs = {
  settings: { expandable: true, title: m.workspaceSettings },
  archivedTrees: { title: m.libraryArchivedTrees, access: signedIn },
  openTreePicker: { title: m.openTree },
  appManagement: {
    title: m.advancedManagementTrees,
    className: "modal wide app-management-dialog",
  },
  confirmLogout: { title: m.logOut },
  confirmMetaTree: { title: m.advancedManagement },
  properties: { expandable: true, title: m.treeProperties, className: wide },
  nodeLevels: { title: m.nodeLevels },
  relationTypes: { title: m.relationTypes },
  interfaceModes: { expandable: true, title: m.interfaceMode },
  applicationSettings: { title: m.applicationSettings },
  treeRichExpressions: { title: m.treeRichExpressions, className: wide },
  generalRichExpressions: { title: m.generalRichExpressions, className: wide },
  applicationSettingsImport: { title: m.applicationSettingsImport },
  exportScope: { title: m.export },
  backups: { title: m.backupAndRestore, access: admin },
  adminUsers: {
    title: m.adminManageUsers,
    className: "modal admin-users-dialog",
    access: (user) => admin(user) && activeUser(user),
  },
  auth: { title: ({ authMode }) => (authMode === "login" ? m.welcomeBack : m.newAccount) },
  password: { title: m.changePassword },
  tree: { title: m.newTree },
  node: {
    expandable: true,
    title: ({ editId }) => (editId ? m.editNode : m.newNode),
    className: wide,
  },
  treeName: { title: m.rename },
  treeActivity: { title: m.treeActivity, className: "modal tree-activity-dialog", access: activeUser },
  treePermissions: {
    title: m.collaborationPermissions,
    className: wide,
    access: activeUser,
    keyboardGroups: [
      "collab-role",
      "collab-grants",
      "collab-search",
      "collab-proposals",
      "collab-compare",
      "collab-review",
    ],
  },
  myTreePermissions: {
    title: m.permissionGroupsTree,
    className: wide,
    access: activeUser,
    keyboardGroups: ["permission-hierarchy"],
  },
  treeOps: {
    expandable: true,
    title: m.treeOperations,
    keyboardGroups: ["tree-data", "tree-save", "tree-transfer", "tree-management", "tree-advanced"],
  },
  libraryTreeMovement:{title:m.libraryTreeMovement,access:activeUser},
  export: exportDialog,
  exportLibrarySelected: exportDialog,
  exportLibraryAll: exportDialog,
  types: { title: m.treeTypes },
  typeDetails: { title: m.treeTypeProperties },
  folder: { title: ({ folderId }) => (folderId ? m.editFolder : m.newFolder) },
  folderFromTree: { title: m.newFolder },
  folderParent: { title: m.newFolder },
  folderOps: { title: m.folderOperations },
  approvals: { title: m.treePublicationRequests },
  drafts: { title: m.draftsOnThisDevice },
  account: { title: m.accountSettings },
  googleSources: { title: m.googleSources, className:wide, access: user=>admin(user)&&activeUser(user) },
  community: { title: m.communityTitle, access: activeUser },
  chat: { title: m.dataManagementAssistant, className: wide },
  importPreview: importPreviewDialog,
  importArchivePreview: { title: m.previewImportedData, className: wide },
  reset: { title: m.setANewPassword },
  forgot: { title: m.passwordRecovery },
  import: { expandable: true, title: m.import, className: wide },
  help: { title: m.desktopHelp, className: wide },
  helpFeatures: { title: m.aboutFeatures, className: wide },
  helpUses: { title: m.aboutUseCases, className: wide },
  helpDownload: { title: m.aboutDownloadApp, className: wide },
} satisfies Record<string, Descriptor>;

function hasDescriptor(route: string): route is keyof typeof dialogs {
  return Object.hasOwn(dialogs, route);
}

export function resolveWorkspaceDialog(route: string | null, context: DialogContext) {
  if (!route || !hasDescriptor(route)) return undefined;
  const descriptor: Descriptor = dialogs[route];
  return {
    title: typeof descriptor.title === "function" ? descriptor.title(context) : descriptor.title,
    className: descriptor.className ?? "modal",
    keyboardGroups: descriptor.keyboardGroups,
    expandable: descriptor.expandable ?? false,
    canRender: descriptor.access?.(context.user) ?? true,
  };
}
