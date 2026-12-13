import { messages as m } from "../shared/i18n/translations";
import { cardFaceKeyboardGroups } from "../features/tree-editor/components/CardFacesEditor";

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
  // Protects dialog content only. The API remains responsible for authorization.
  access?: (user: DialogUser) => boolean;
};

const wide = "modal wide";
const exportDialog = {
  title: m.export,
  className: wide,
  keyboardGroups: ["export-word", "export-excel", "export-data", "export-other"],
};
const importPreviewDialog = { title: m.previewImportedData, className: wide };
const admin = (user: DialogUser) => user?.role === "admin";
const signedIn = (user: DialogUser) => !!user;
const activeUser = (user: DialogUser) => !!user && !user.must_change;

const dialogs = {
  settings: { title: m.workspaceSettings },
  archivedTrees: { title: m.libraryArchivedTrees, access: signedIn },
  openTreePicker: { title: m.openTree },
  appManagement: { title: m.advancedManagementTrees, className: "modal wide app-management-dialog" },
  confirmLogout: { title: m.logOut },
  confirmMetaTree: { title: m.advancedManagement },
  properties: { title: m.treeProperties, className: wide },
  nodeLevels: { title: m.nodeLevels },
  relationTypes: { title: m.relationTypes },
  interfaceModes: { title: m.interfaceMode },
  exportScope: { title: m.export },
  backups: { title: m.backupAndRestore, access: admin },
  adminUsers: {
    title: m.adminManageUsers, className: "modal admin-users-dialog",
    access: user => admin(user) && activeUser(user),
  },
  auth: { title: ({ authMode }) => authMode === "login" ? m.welcomeBack : m.newAccount },
  password: { title: m.changePassword },
  tree: { title: m.newTree },
  node: { title: ({ editId }) => editId ? m.editNode : m.newNode, className: wide },
  cardFaces: { title: m.slideAndGridCardFaces, keyboardGroups: cardFaceKeyboardGroups },
  treeName: { title: m.rename },
  treeOps: { title: m.treeOperations, keyboardGroups: ["tree-data", "tree-save", "tree-transfer", "tree-management"] },
  export: exportDialog,
  exportLibrarySelected: exportDialog,
  exportLibraryAll: exportDialog,
  types: { title: m.treeTypes },
  folder: { title: ({ folderId }) => folderId ? m.editFolder : m.newFolder },
  folderFromTree: { title: m.newFolder },
  folderParent: { title: m.newFolder },
  folderOps: { title: m.folderOperations },
  approvals: { title: m.treePublicationRequests },
  drafts: { title: m.draftsOnThisDevice },
  account: { title: m.accountSettings },
  community: { title: m.communityTitle, access: activeUser },
  chat: { title: m.dataManagementAssistant, className: wide },
  importPreview: importPreviewDialog,
  importArchivePreview: importPreviewDialog,
  reset: { title: m.setANewPassword },
  forgot: { title: m.passwordRecovery },
  import: { title: m.import, className: wide },
  help: { title: m.aboutAghsanTitle, className: wide },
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
    canRender: descriptor.access?.(context.user) ?? true,
  };
}
