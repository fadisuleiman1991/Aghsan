import { messages as m } from "../../shared/i18n/translations";
import type { ManagementConfig, ToolbarSize } from "../../shared/preferences/management-config";
import type { Translate } from "../../workspace/contracts";
import type { SystemTreeBuilder } from "./system-tree-builder";
import { desktopMenuIcons, desktopMenuSections } from "../../workspace/components/desktop-menu-icons";
import { viewShortcut } from "../tree-editor/editor-shortcuts";
import { groupNames, viewTabNames } from "./catalog";
import type { DesktopGroup } from "../../shared/preferences/management-config";
import { secondaryUtilityNode } from "./interface-layout";
import { interfaceDialogs, interfaceSources as ui } from "./system-tree-catalog";
import { settings } from "./system-tree-builder";
import { systemTreeOptions, systemTreeSections } from "./system-tree-options";
import { addInterfaceNotices } from "./system-interface-notices";

const groupGlyph: Record<DesktopGroup, string> = {
  views: "PanelsTopLeft",
  selection: "ListChecks",
  utilities: "SlidersHorizontal",
  search: "Search",
  edit: "Pencil",
};

export function buildInterfaceTree(
  builder: SystemTreeBuilder,
  t: Translate,
  config: ManagementConfig,
) {
  const { category, item, put, operation, setting, utilities, addCatalog, shortcut, nodeName, classify, attach, dialogRoute, materializeDialogRoutes } = builder;
  const root = category(
    "system-app",
    null,
    m.aghsan,
    m.systemDescriptionWorkspace,
    "GitBranch",
    ui.application,
  );
  const header = category(
    "interface-header",
    root,
    m.manageHeader,
    m.systemDescriptionHeader,
    "PanelTop",
    ui.header,
  );
  for (const id of config.headerControls) {
    if (id === "theme") setting(header, settings[0], "header");
    else if (id === "language") setting(header, settings[1], "header");
    else if (id === "help")
      item("header-help", header, m.generalInformation, m.systemInformationMenuDescription, "Info", ui.header);
    else if (id === "promo") item("header-promo", header, m.aboutVideos, m.aboutVideos, "Video", ui.header);
    else item("header-home", header, m.home, m.systemDescriptionHeader, "GitBranch", ui.header);
  }
  const helpPath="src/workspace/components/HelpDialog.tsx";
  for(const [id,title,glyph] of [
    ["features",m.aboutFeatures,"Sparkles"],["uses",m.aboutUseCases,"Layers"],
    ["download",m.aboutDownloadApp,"Download"],["help",m.desktopHelp,"BookOpen"],
  ] as const){
    const action=item("information-"+id,"header-help",title,title,glyph,helpPath);
    attach("header-help",action);
  }
  const menuSource = "src/workspace/components/DesktopApplicationMenu.tsx";
  const desktopMenu = category(
    "interface-desktop-menu",
    header,
    m.desktopMenu,
    m.desktopMenuDescription,
    "ListTree",
    menuSource,
  );
  for (const [id, title] of Object.entries(desktopMenuSections)) {
    const nodeId = "desktop-menu-" + id;
    category(nodeId, desktopMenu, title, m.desktopMenuDescription, nodeId, menuSource);
  }
  const sidebar = category(
    "interface-sidebar",
    root,
    m.manageSidebar,
    m.systemDescriptionSidebar,
    "PanelLeft",
    ui.sidebar,
  );
  item(
    "sidebar-library-list",
    sidebar,
    m.mainLibrary,
    m.systemDescriptionSidebar,
    "FolderTree",
    "src/features/library/components/LibraryCatalog.tsx",
  );
  item(
    "sidebar-settings",
    sidebar,
    m.workspaceSettings,
    m.systemSettingsDialogDescription,
    "Settings",
    ui.motion,
  );
  setting(sidebar, settings[3], "sidebar");
  item(
    "sidebar-account",
    sidebar,
    m.accountSettings,
    m.systemDescriptionAccount,
    "User",
    ui.account,
  );
  const workspace = category(
    "interface-workspace",
    root,
    m.workspace,
    m.systemDescriptionWorkspace,
    "PanelsTopLeft",
    ui.workspace,
  );
  item(
    "interface-heading",
    workspace,
    m.treeName,
    m.systemDescriptionWorkspace,
    "PanelTop",
    "src/features/tree-editor/components/TreeHeading.tsx",
  );
  const toolbar = category(
    "interface-toolbar",
    workspace,
    m.manageToolbar,
    m.systemDescriptionToolbar,
    "SlidersHorizontal",
    ui.toolbar,
  );
  for (const id of config.groups) {
    const group = put(
      "group-" + id,
      toolbar,
      true,
      t(groupNames[id]),
      t(m.systemDescriptionGroup),
      groupGlyph[id],
      {
        path: ui.toolbar,
        binding: { kind: "group", id },
        value: String(config.groups.indexOf(id) + 1),
      },
    );
    if (id === "utilities") utilities(group, "primary");
    if (id === "selection") {
      const second = category(
        secondaryUtilityNode,
        group,
        m.systemLayoutSecondary,
        m.systemOpViews,
        "SlidersHorizontal",
        ui.toolbar,
      );
      utilities(second, "secondary");
    }
    if (id === "views")
      for (const key of config.viewTabs) {
        const glyph = {
          tree: "Network",
          table: "Table2",
          grid: "LayoutGrid",
          slides: "GalleryHorizontal",
        }[key];
        put(
          "toolbar-" + key,
          group,
          false,
          t(viewTabNames[key]),
          t(m.systemDescriptionDisplay),
          glyph,
          {
            path: "src/features/tree-editor/components/toolbar/TreeViewTabs.tsx",
            shortcutCommand: viewShortcut[key],
          },
        );
      }
    if (id === "edit")
      for (const id of ["add", "save", "undo", "redo", "nodeMenu"] as const)
        operation(group, id, "toolbar");
    if (id === "selection") operation(group, "selectAll", "toolbar");
    if (id === "search") operation(group, "search", "toolbar");
  }
  item(
    "interface-capability-filter",
    toolbar,
    m.systemCapabilities,
    m.systemCapabilityFilterHint,
    "ListFilter",
    "src/features/app-management/InterfaceCapabilityFilter.tsx",
  );
  const display = category(
    "interface-display",
    workspace,
    m.manageDisplayArea,
    m.systemDescriptionDisplay,
    "LayoutGrid",
    ui.display,
  );
  item(
    "interface-path",
    workspace,
    m.currentNodePath,
    m.systemDescriptionDisplay,
    "ListTree",
    "src/features/tree-editor/components/Breadcrumb.tsx",
  );
  item(
    "interface-inspector",
    display,
    m.currentObject,
    m.systemDescriptionObject,
    "Info",
    ui.display,
  );
  for (const [key, label, glyph] of [
    ["tree", m.tree, "Network"],
    ["table", m.table, "Table2"],
    ["grid", m.grid, "LayoutGrid"],
    ["slides", m.slides, "GalleryHorizontal"],
  ] as const) {
    category("interface-view-" + key, display, label, m.systemDescriptionDisplay, glyph, ui.views[key]);
  }
  item("interface-table-column-pin", "interface-view-table", m.pinColumn, m.systemDescriptionDisplay, "Pin", ui.views.table);
  classify("interface-table-column-pin", "operation");
  item("interface-node-direct-count", display, m.nodeDirectChildCount,
    m.systemDescriptionDisplay, "ListTree", "src/features/tree-editor/components/TreeNodeCounts.tsx");
  item("interface-node-descendant-count", display, m.nodeDescendantCount,
    m.systemDescriptionDisplay, "ListTree", "src/features/tree-editor/components/TreeNodeCounts.tsx");
  item(
    "interface-table-value-order",
    display,
    m.sortInValueOrder,
    m.systemDescriptionValueOrder,
    "ListOrdered",
    "src/features/tree-editor/components/toolbar/MultiSelectFilter.tsx",
  );
  item(
    "interface-table-sort-priorities",
    display,
    m.sortPriorities,
    m.systemDescriptionSortPriorities,
    "ListOrdered",
    "src/features/tree-editor/components/table/ColumnSortControl.tsx",
  );
  item(
    "interface-task-board",
    display,
    m.taskProgress,
    m.systemOpResults,
    "ListChecks",
    "src/features/tree-editor/components/tasks/TaskBoard.tsx",
  );
  category(
    "interface-fullscreen",
    display,
    m.enterViewFullscreen,
    m.systemOpFull,
    "Maximize",
    "src/features/tree-editor/components/TreeFullscreen.tsx",
  );
  for (const dialog of interfaceDialogs.children ?? []) addCatalog(root, dialog);
  classify("node-multiple-add","operation");
  classify("node-multiple-remove","operation");
  item("interface-multi-sort-repeat","interface-view-table",m.multiSortOtherValues,m.systemDescriptionDisplay,"Repeat2","src/features/tree-editor/components/MultiSortRepeat.tsx");
  classify("interface-multi-sort-repeat","operation");
  shortcut("interface-multi-sort-repeat-tree","interface-view-tree","interface-multi-sort-repeat","src/features/tree-editor/components/outline/TreeOutline.tsx");
  shortcut("interface-multi-sort-repeat-grid","interface-view-grid","interface-multi-sort-repeat","src/features/tree-editor/components/cards/GridView.tsx");
  shortcut("interface-multi-sort-repeat-slides","interface-view-slides","interface-multi-sort-repeat","src/features/tree-editor/components/cards/SlidesView.tsx");


  shortcut("toolbar-tree-operations", "group-edit", "dialog-tree-ops", ui.toolbar);
  // The actual desktop menus expose many of the same operations as the
  // toolbar, sidebar or dialogs. Keep location IDs stable even when users
  // rearrange the canonical controls.
  // An operation may use a different icon at its desktop location than its
  // canonical toolbar or dialog occurrence. Reuse the actual menubar registry.
  const menuGlyphs = new Map(Object.entries(desktopMenuIcons).map(([label, icon]) => [t(label), icon.displayName]));
  const explicitMenuGlyphs: Record<string, string> = {
    "file-open": "FolderOpen",
    "edit-direct-entry": "PencilLine",
    "edit-relations": "Link2",
    "view-level": "ChevronsUpDown",
    "tools-results": "ChartNoAxesColumnIncreasing",
    "settings-shortcuts": "Keyboard",
  };
  const menuGlyph = (section: string, name: string, label: string) =>
    explicitMenuGlyphs[section + "-" + name] ?? menuGlyphs.get(label);
  const menu = (section: string, name: string, target: string, label?: string) =>
    shortcut("menu-" + section + "-" + name, "desktop-menu-" + section, target, menuSource, label,
      menuGlyph(section, name, label ? t(label) : nodeName(target)));
  const own = (section: string, name: string, label: string, glyph: string, description = m.desktopMenuDescription) =>
    item("menu-" + section + "-" + name, "desktop-menu-" + section, label, description,
      menuGlyph(section, name, t(label)) ?? glyph, menuSource);

  own("file", "open", m.desktopOpen, "FolderTree");
  menu("file", "new-tree", "dialog-tree");
  menu("file", "new-folder", "dialog-folder");
  own("file","refresh-libraries",m.refreshLibraries,"RefreshCw");
  menu("file","folder-operations","dialog-folder-actions",m.folderOperations);
  menu("file", "save", "toolbar-save", m.saveChanges);
  own("file", "private-copy", m.saveAsPrivateCopy, "Copy");
  own("file", "filtered-copy", m.saveACopyUsingCurrentFilters, "Copy");
  menu("file", "export", "dialog-export");
  own("file", "export-current-view",m.exportCurrentViewAction,"FileDown",m.exportCurrentViewHelp);
  menu("file","library-tree-movement","dialog-library-tree-movement",m.libraryTreeMovement);
  own("file", "share", m.shareTree, "User");
  own("file", "publication", m.requestPublication, "Info");
  menu("file", "import", "dialog-import");
  menu("file", "home", "header-home");

  menu("edit", "undo", "toolbar-undo");
  menu("edit", "redo", "toolbar-redo");
  own("edit", "cut", m.cutBranch, "Scissors", m.systemOpClip);
  own("edit", "copy", m.copyBranch, "Copy", m.systemOpClip);
  own("edit", "paste", m.desktopPaste, "Clipboard", m.systemOpClip);
  own("edit", "duplicate", m.desktopDuplicate, "CopyPlus", m.systemOpDuplicate);
  item("interface-direct-entry", display, m.directEntry, m.systemOpEdit, "PencilLine", ui.command.directEntry);
  menu("edit", "direct-entry", "interface-direct-entry");
  menu("edit", "add", "toolbar-add");
  own("edit", "add-child", m.addBranch, "Plus");
  own("edit", "add-sibling", m.addSibling, "Plus");
  menu("edit", "edit-node", "dialog-node");
  own("edit", "delete-node", m.desktopNodeDelete, "Trash2", m.systemOpDelete);
  menu("edit", "properties", "dialog-schema");
  menu("edit", "levels", "dialog-node-levels");
  menu("edit", "relations", "dialog-node-relations", m.relationTypes);
  menu("edit", "rename", "dialog-rename");
  menu("edit", "tree-settings", "dialog-tree-ops", m.desktopTreeSettings);
  menu("edit", "node-operations", "toolbar-nodeMenu");
  own("edit", "layout-positions", m.systemEditPositions, "Settings");

  for (const id of config.viewTabs) menu("view", id, "toolbar-" + id);
  menu("view", "select-all", "toolbar-selectAll");
  own("view", "clear-selection", m.clearSelection, "ListChecks");
  own("view", "level", m.desktopExpandCollapse, "ListTree");
  menu("view", "format", "dialog-view-format", m.desktopViewFormat);
  menu("view", "search", "toolbar-search", m.searchNodes);
  item("interface-filter-options", toolbar, m.filterOptions, m.systemOpSearch, "Filter",
    "src/features/tree-editor/components/toolbar/FilterControl.tsx");
  menu("view", "filter", "interface-filter-options");
  menu("view", "saved-views", "utility-savedViews");
  menu("view", "favorites", "utility-favorites");
  menu("view", "translation", "utility-translation");
  item("interface-shortcut-visibility", toolbar, m.nodeShortcutDisplay, m.systemDescriptionDisplay, "Link2",
    "src/features/tree-editor/components/toolbar/ShortcutVisibilityControl.tsx");
  menu("view", "shortcuts", "interface-shortcut-visibility");
  menu("view", "fullscreen", "interface-fullscreen");

  menu("tools", "results", "utility-results");
  menu("tools", "assistant", "dialog-assistant", m.dataAssistant);
  const advancedMenu = category("menu-tools-system-trees", "desktop-menu-tools",
    m.advancedManagementTrees, m.advancedManagementTrees, "GitBranch", menuSource);
  for (const section of systemTreeSections) {
    const parent=category("menu-tools-system-section-"+section.id,advancedMenu,section.label,section.label,section.id==="functional"?"FolderTree":"Settings",menuSource);
    for(const {id} of systemTreeOptions.filter(option=>option.section===section.id))
      shortcut("menu-tools-system-"+id,parent,"system-picker-"+id,menuSource);
  }
  const originSidebar = category("sidebar-origin-trees", sidebar, m.advancedManagementTrees,
    m.advancedManagementTrees, "FolderTree", "src/features/library/components/LibraryCatalog.tsx");
  for(const section of systemTreeSections){
    const path="src/features/library/components/LibrarySystemTrees.tsx";
    const parent=category("sidebar-origin-section-"+section.id,originSidebar,section.label,section.label,section.id==="functional"?"FolderTree":"Settings",path);
    for(const {id} of systemTreeOptions.filter(option=>option.section===section.id))
      shortcut("sidebar-origin-"+id,parent,"system-picker-"+id,path);
  }

  menu("tools", "types", "dialog-tree-types", m.manageTypes);
  menu("tools", "publication", "dialog-publication", m.publicationRequests);
  menu("tools", "backups", "dialog-backups");
  menu("settings", "open", "dialog-settings", m.desktopSettingsOpen);
  menu("settings", "theme", "header-theme");
  menu("settings", "language", "header-locale");
  own("settings", "motion", m.interfaceAnimations, "Sparkles", m.systemDescriptionMotion);
  menu("settings", "grouping", "sidebar-library");
  menu("settings", "shortcuts", "system-picker-operations", m.manageShortcuts);
  own("settings", "interface-mode", m.interfaceMode, "LayoutGrid");
  menu("settings", "drafts", "dialog-drafts");
  own("settings", "application-settings", m.applicationSettings, "Settings");
  menu("settings", "account", "dialog-account");
  menu("settings", "users", "dialog-users");
  menu("settings", "logout", "dialog-logout");
  menu("settings", "login", "dialog-login");
  menu("help", "features", "information-features", m.aboutFeatures);
  menu("help", "uses", "information-uses", m.aboutUseCases);
  menu("help", "download", "information-download", m.aboutDownloadApp);
  menu("help", "guide", "information-help", m.desktopHelp);
  own("help", "training", m.trainingTour, "Info");
  own("help", "privacy", m.privacyPolicy, "Info");
  own("help", "account-deletion", m.requestAccountDeletion, "Trash2");

  for (const [name, target] of [
    ["home", "header-home"], ["new-tree", "dialog-tree"], ["new-folder", "dialog-folder"],
    ["logout", "dialog-logout"], ["login", "dialog-login"],
  ]) shortcut("sidebar-" + name, sidebar, target, ui.sidebar);
  for (const [name, target] of [
    ["interface-mode", "menu-settings-interface-mode"],
    ["grouping", "sidebar-library"], ["training", "menu-help-training"],
    ["account", "sidebar-account"], ["logout", "dialog-logout"],
    ["publication", "dialog-publication"], ["users", "dialog-users"], ["backups", "dialog-backups"],
    ["application-settings", "menu-settings-application-settings"],
  ]) shortcut("settings-" + name, "dialog-settings", target, ui.motion);

  const morePath = "src/features/tree-editor/components/toolbar/FullscreenMoreActions.tsx";
  const more = category("fullscreen-more", "interface-fullscreen", m.fullscreenMoreActions,
    m.systemDescriptionToolbar, "Ellipsis", morePath);
  for (const [name, target] of [
    ["saved-views", "utility-savedViews"], ["favorites", "utility-favorites"],
    ["translation", "utility-translation"], ["results", "utility-results"],
    ["exam", "dialog-quiz-exam"], ["shortcuts", "interface-shortcut-visibility"],
    ["filters", "interface-filter-options"], ["add", "toolbar-add"],
    ["undo", "toolbar-undo"], ["redo", "toolbar-redo"], ["save", "toolbar-save"],
  ]) shortcut("fullscreen-" + name, more, target, morePath);
  const treeOpsPath = "src/features/tree-editor/components/tree-settings/TreeOpsDialog.tsx";
  shortcut("tree-actions-export-current-view","dialog-tree-ops","menu-file-export-current-view",treeOpsPath);
  shortcut("tree-actions-share","dialog-tree-ops","menu-file-share",treeOpsPath,m.shareTree,"Share2");
  shortcut("tree-actions-node-operations","dialog-tree-ops","toolbar-nodeMenu",treeOpsPath,m.nodeOperations,"Ellipsis");
  item("interface-card-expressions", "dialog-tree-ops", m.treeRichExpressions, m.systemCardFacesDescription, "Braces", treeOpsPath);
  for (const [name, target] of [
    ["rename", "dialog-rename"], ["copy", "menu-file-private-copy"],
    ["filtered-copy", "menu-file-filtered-copy"], ["import", "dialog-import"],
    ["export", "dialog-export"], ["library-tree-movement","dialog-library-tree-movement"], ["activity", "dialog-activity"],
    ["properties", "dialog-schema"], ["levels", "dialog-node-levels"],
    ["relations", "dialog-node-relations"], ["assistant", "dialog-assistant"],
  ]) shortcut("tree-actions-" + name, "dialog-tree-ops", target, treeOpsPath, name === "assistant" ? m.dataAssistant : undefined);
  for (const [name, target, label] of [
    ["paste", "menu-edit-paste", m.pasteAtCurrentLevel],
    ["publication", "menu-file-publication", m.requestPublication],
  ]) shortcut("tree-actions-" + name, "dialog-tree-ops", target, treeOpsPath, label);
  for (const [name, label, glyph] of [
    ["archive", m.libraryArchiveItem, "Archive"],
    ["progressive-classification",m.progressiveClassification,"ListTree"],
    ["duplicate-archive",m.duplicateArchive,"Archive"],
    ["permissions", m.collaborationPermissions, "User"],
    ["restore-defaults", m.restoreThisTreeSDefaultSettings, "RotateCcw"],
    ["delete", m.deleteTree, "Trash2"],
  ]) item("tree-actions-" + name, "dialog-tree-ops", label, m.systemTreeOpsDescription, glyph, treeOpsPath);


  // Primary invoking actions (some already exist as historical shortcut nodes).
  // Dialog definitions retain their IDs and children, but no longer form a fourth
  // top-level region. Nested UI fields are parts, not structural dialog branches.
  const primary = (id: string, parent: string, label: string, glyph: string, path: string, description = label) => {
    item(id, parent, label, description, glyph, path);
    attach(parent, id);
    return id;
  };
  const progressPath = "src/features/tree-editor/components/toolbar/TreeProgress.tsx";
  const authPath = "src/features/accounts/components/AuthenticationDialog.tsx";
  const settingsPath = ui.motion;
  const dialogParents = {
    "dialog-tree": "sidebar-new-tree",
    "dialog-folder": "sidebar-new-folder",
    "dialog-node": primary("operation-node-edit", display, m.editNode, "Pencil", ui.command.nodeMenu, m.systemDialogNodeDescription),
    "dialog-keyboard-shortcut": primary("operation-edit-shortcut", display, m.systemEditShortcut, "Keyboard",
      "src/features/app-management/SystemNodeEditor.tsx"),
    "dialog-tree-ops": "toolbar-tree-operations",
    "dialog-node-levels": "tree-actions-levels",
    "dialog-node-relations": "tree-actions-relations",
    "dialog-view-format": primary("operation-view-format", toolbar, m.desktopViewFormat, "SlidersHorizontal",
      "src/features/tree-editor/components/toolbar/ViewFormatControl.tsx"),
    "dialog-quiz-exam": primary("operation-quiz-exam", toolbar, m.quizExam, "ClipboardList", progressPath, m.systemOpResults),
    "dialog-activity": "tree-actions-activity",
    "dialog-saved-views": "utility-savedViews",
    "dialog-import": "tree-actions-import",
    "dialog-import-languages": primary("operation-import-languages", "dialog-import", m.languageSettings, "Languages",
      "src/features/import/components/ImportDialog.tsx"),
    "import-preview": primary("operation-import-preview", "dialog-import", m.previewImportedData, "Info",
      "src/features/import/components/ImportDialog.tsx"),
    "dialog-export": "tree-actions-export",
    "format-grid-export": "menu-file-export-current-view",
    "dialog-library-tree-movement":"tree-actions-library-tree-movement",
    "dialog-settings": "sidebar-settings",
    "dialog-system-trees": primary("operation-system-trees", "dialog-settings", m.advancedManagementTrees, "FolderTree", settingsPath),
    "dialog-language-packs": primary("operation-language-packs", "dialog-settings", m.languageSettings, "Languages", settingsPath),
    "dialog-show-archived": primary("operation-archived-trees", "dialog-settings", m.libraryArchivedTrees, "Archive", settingsPath),
    "dialog-tree-types": primary("operation-tree-types", "dialog-settings", m.treeTypes, "ListTree", settingsPath),
    "dialog-account": "sidebar-account",
    "dialog-community": primary("operation-community", "dialog-account", m.systemFindPeople, "Search", ui.account),
    "dialog-login": "sidebar-login",
    "dialog-recovery": primary("operation-recovery", "dialog-login", m.passwordRecovery, "User", authPath),
    "dialog-users": "settings-users",
    "dialog-users-recovery": primary("operation-user-recovery", "dialog-users", m.passwordRecovery, "User",
      "src/features/accounts/components/AdminUsersDialog.tsx"),
    "dialog-backups": "settings-backups",
    "dialog-new-node": "toolbar-add",
    "dialog-rename": "tree-actions-rename",
    "dialog-folder-actions": primary("operation-folder-actions", sidebar, m.folderOperations, "Folder",
      "src/features/library/components/LibraryCatalog.tsx"),
    "dialog-register": primary("operation-register", "dialog-login", m.createAccount, "User", authPath),
    "dialog-change-password": "account-password-change",
    "dialog-reset-password": primary("operation-reset-password", "dialog-recovery", m.setANewPassword, "User",
      "src/features/accounts/components/ForgotDialog.tsx"),
    "dialog-publication": "settings-publication",
    "dialog-drafts": primary("operation-drafts", "dialog-settings", m.draftsOnThisDevice, "Save", settingsPath),
    "dialog-leave": "header-home",
    "dialog-logout": "sidebar-logout",
    "dialog-assistant": "tree-actions-assistant",
    "dialog-help": "information-help",
  };
  Object.entries(dialogParents).forEach(([dialog, action]) =>
    dialogRoute(action, dialog,
      dialog === "dialog-logout" || dialog === "dialog-leave" ? "dialog-confirmation" :
        dialog === "dialog-help" || dialog === "dialog-activity" ? "dialog-information" :
          dialog === "dialog-system-trees" ? "dialog-selection" : "dialog-operation"));

  for(const [id,title,glyph] of [
    ["features",m.aboutFeatures,"Sparkles"],["uses",m.aboutUseCases,"Layers"],["download",m.aboutDownloadApp,"Download"],
  ] as const){
    const dialog=primary("dialog-help-"+id,"information-"+id,title,glyph,helpPath);
    dialogRoute("information-"+id,dialog,"dialog-information");
  }

  const growthPromo = primary("operation-help-promo-open","dialog-help-download",m.aboutGrowthVideo,"Video",helpPath);
  const growthPlayer = primary("dialog-help-promo",growthPromo,m.aboutGrowthVideo,"Video",helpPath);
  dialogRoute(growthPromo,growthPlayer,"dialog-information");
  primary("operation-help-promo-download",growthPlayer,m.aboutPromoDownload,"Download",helpPath);
  const overviewPromo = primary("operation-help-promo-overview","dialog-help-download",m.aboutPromoVideo,"Video",helpPath);
  const overviewPlayer = primary("dialog-help-promo-overview",overviewPromo,m.aboutPromoVideo,"Video",helpPath);
  dialogRoute(overviewPromo,overviewPlayer,"dialog-information");
  primary("operation-help-promo-overview-download",overviewPlayer,m.aboutPromoDownload,"Download",helpPath);
  const headerPlayer = primary("dialog-header-promo","header-promo",m.aboutVideos,"Video",helpPath);
  dialogRoute("header-promo",headerPlayer,"dialog-information");
  primary("operation-header-promo-download",headerPlayer,m.aboutPromoDownload,"Download",helpPath);
  primary("operation-header-promo-next",headerPlayer,m.aboutWatchGrowthVideo,"Video",helpPath);
  primary("operation-header-overview-next",headerPlayer,m.aboutWatchOverviewVideo,"Video",helpPath);

  const preferencePath = "src/features/preferences/components/ApplicationSettings.tsx";
  const preferenceDialog = primary("dialog-application-settings", "menu-settings-application-settings", m.applicationSettings, "Settings", preferencePath);
  dialogRoute("menu-settings-application-settings", preferenceDialog);
  const preferenceImport = primary("operation-application-settings-import", preferenceDialog, m.applicationSettingsImport, "FileUp", preferencePath);
  const preferenceImportDialog = primary("dialog-application-settings-import", preferenceImport, m.applicationSettingsImport, "FileUp", preferencePath);
  dialogRoute(preferenceImport, preferenceImportDialog);
  primary("operation-application-settings-export", preferenceDialog, m.applicationSettingsExport, "Download", preferencePath);
  const managerPath = "src/features/tree-editor/components/cards/CardExpressionManager.tsx";
  const generalExpressions = primary("operation-general-rich-expressions", preferenceDialog, m.generalRichExpressions, "Braces", preferencePath);
  const generalExpressionsDialog = primary("dialog-general-rich-expressions", generalExpressions, m.generalRichExpressions, "Braces", managerPath);
  dialogRoute(generalExpressions, generalExpressionsDialog);
  const treeExpressionsDialog = primary("dialog-tree-rich-expressions", "interface-card-expressions", m.treeRichExpressions, "Braces", managerPath);
  dialogRoute("interface-card-expressions", treeExpressionsDialog);

  primary("operation-application-settings-restore", preferenceDialog, m.resetPreferencesToDefaults, "RotateCcw", preferencePath);
  classify(primary("application-settings-import-file", preferenceImportDialog, m.chooseFile, "FileUp", preferencePath), "part");
  classify(primary("application-settings-import-mode", preferenceImportDialog, m.applicationSettingsMode, "ListTree", preferencePath), "part");
  primary("operation-application-settings-apply", preferenceImportDialog, m.apply, "ListChecks", preferencePath);

  const typeDialogPath = "src/features/meta/components/TypesDialog.tsx";
  const typeDetails = primary("operation-type-properties", "dialog-tree-types", m.treeTypeProperties, "ListTree", typeDialogPath);
  const typeDetailsDialog = primary("dialog-type-details", typeDetails, m.treeTypeProperties, "ListTree", typeDialogPath);
  dialogRoute(typeDetails, typeDetailsDialog, "dialog-information");
  primary("type-property-values-list", typeDetailsDialog, m.propertyAllowedValuesShort, "ChevronDown", typeDialogPath);
  primary("type-icon-picker", "dialog-tree-types", m.icon, "ChevronDown", typeDialogPath);
  for (const {id,label,icon} of systemTreeOptions) {
    const section = primary("type-origin-schema-"+id,typeDetailsDialog,label,icon.displayName ?? "ListTree",typeDialogPath);
    classify(section,"part");
  }
  primary("operation-type-delete", "dialog-tree-ops", m.deleteTreeType, "Trash2", treeOpsPath);
  const regexFilterPath = "src/features/tree-editor/components/table/ColumnFilterOptions.tsx";
  const regexGuide = primary("operation-regex-guide", "interface-filter-options", m.regexGuideTitle, "Info", regexFilterPath);
  const regexGuideDialog = primary("dialog-regex-guide", regexGuide, m.regexGuideTitle, "Info", regexFilterPath);
  dialogRoute(regexGuide, regexGuideDialog, "dialog-information");
  const choiceFilterPath = "src/features/tree-editor/components/toolbar/MultiSelectFilter.tsx";
  const choiceAction = primary("operation-filter-choices", "interface-filter-options", m.allowedValues, "ChevronDown", choiceFilterPath);
  const choiceDialog = primary("dialog-filter-choices", choiceAction, m.filter, "ListChecks", choiceFilterPath);
  dialogRoute(choiceAction, choiceDialog);
  const searchChoices = primary("filter-choice-search", choiceDialog, m.filterSearchValues, "Search", choiceFilterPath);
  classify(searchChoices,"part");
  primary("filter-choice-other", choiceDialog, m.filterOtherValues, "SquareCheckBig", choiceFilterPath);
  primary("filter-choice-entered-text", choiceDialog, m.filterEnteredTextValues, "SquareCheckBig", choiceFilterPath);
  primary("filter-choice-show-more", choiceDialog, m.showMore, "ChevronDown", choiceFilterPath);
  const replacementPath="src/features/tree-editor/components/toolbar/SearchControl.tsx";
  const replacementInput=primary("search-replace-input","interface-filter-options",m.textReplaceWith,"Type",replacementPath);
  classify(replacementInput,"part");
  const replacementAction=primary("operation-search-replace-preview","interface-filter-options",m.textReplacePreview,"Replace",replacementPath);
  const replacePreviewPath="src/workspace/components/TextReplacementPreview.tsx";
  const replacementPreview=primary("search-replace-preview-panel",replacementAction,m.textReplaceDetails,"List",replacePreviewPath);
  classify(replacementPreview,"part");
  primary("operation-search-replace-confirm",replacementPreview,m.textReplaceConfirm,"Check",replacePreviewPath);
  primary("operation-search-replace-cancel",replacementPreview,m.cancel,"X",replacePreviewPath);
  // These are actual embedded panels, not independently opened dialogs.
  attach("interface-filter-options", "dialog-logic-filter");
  attach("dialog-view-format", "dialog-card-faces");
  const progress = primary("dialog-results", "utility-results", m.manageResults, "ChartNoAxesColumn", progressPath, m.systemOpResults);
  dialogRoute("utility-results", progress, "dialog-information");
  // Exam history is a section of the results dialog rather than a separate modal.
  attach(progress, "dialog-exam-history");
  const permissions = primary("dialog-tree-permissions", "tree-actions-permissions", m.collaborationPermissions, "User",
    "src/features/collaboration/components/TreePermissionsDialog.tsx");
  dialogRoute("tree-actions-permissions", permissions);
  // Tree properties is an ordinary workspace projection, not a dialog.
  attach(workspace, "dialog-schema"); classify("dialog-schema", "part");
  primary("operation-schema-apply", "dialog-schema", m.saveChanges, "Save", "src/workspace/controller.tsx");
  item("header-system-properties", "group-edit", m.treeProperties, m.systemDescriptionWorkspace, "ListTree", "src/features/tree-editor/components/toolbar/TreeActions.tsx");
  item("header-property-source", header, m.propertyTreeReturn, m.systemDescriptionWorkspace, "ArrowLeft", ui.header);
  shortcut("tree-actions-property-return", "dialog-tree-ops", "header-property-source", treeOpsPath);
  shortcut("fullscreen-tree-operations","interface-fullscreen","dialog-tree-ops","src/workspace/components/WorkspaceToolbar.tsx",m.treeOperations,"Ellipsis");
  shortcut("fullscreen-property-source", "interface-fullscreen", "header-property-source", "src/features/tree-editor/components/TreeFullscreen.tsx");
  for (const [id,label] of [["revoke",m.collaborationRevoke], ["approve",m.collaborationReviewApprove], ["reject",m.collaborationReviewReject]])
    primary("operation-permissions-" + id, permissions, label, "User",
      id === "revoke" ? "src/features/collaboration/components/PermissionGroupsPanel.tsx" : "src/features/collaboration/components/TreePermissionsDialog.tsx");
  primary("operation-reset-quiz", progress, m.quizReset, "ListChecks", progressPath);
  const layout = primary("dialog-layout-positions", "menu-edit-layout-positions", m.systemEditPositions, "Settings",
    "src/features/app-management/InterfacePositionsDialog.tsx");
  dialogRoute("menu-edit-layout-positions", layout);
  const profile = primary("dialog-interface-mode", "menu-settings-interface-mode", m.interfaceMode, "LayoutGrid",
    "src/features/preferences/components/InterfaceProfileSettings.tsx");
  dialogRoute("menu-settings-interface-mode", profile);
  const picker = primary("dialog-open-tree", "menu-file-open", m.desktopOpen, "FolderTree",
    "src/features/library/components/OpenTreePicker.tsx");
  dialogRoute("menu-file-open", picker, "dialog-selection");
  for (const [id,parent,label,path,description] of [
    ["tree-creation-info", "dialog-tree", m.treeCreationInfo, "src/features/tree-editor/components/tree-settings/TreeCreationInfo.tsx", m.systemDialogTreeDescription],
    ["import-info", "dialog-import", m.importInformation, "src/features/export/components/TransferInfo.tsx", m.systemImportDialogDescription],
    ["export-info", "dialog-export", m.exportInformation, "src/features/export/components/TransferInfo.tsx", m.systemExportDialogDescription],
    ["account-settings-info", "dialog-account", m.accountSettingsInformation, "src/features/accounts/components/AccountInformation.tsx", m.systemDescriptionAccount],
    ["community-info", "dialog-community", m.communityInformation, "src/features/accounts/components/AccountInformation.tsx", m.systemFindPeopleDescription],
    ["full-details", "interface-inspector", m.fullDetails, "src/features/tree-editor/components/TreeCanvas.tsx", m.systemDescriptionObject],
  ] as const) {
    const action = primary("operation-" + id, parent, label, "Info", path, description);
    const dialog = primary("dialog-" + id, action, label, "Info", path, description);
    dialogRoute(action, dialog, "dialog-information");
  }
  const nodeOperationsPath = "src/features/tree-editor/components/node-actions/NodeOperations.tsx";
  const nodeOperationsDialog = primary("dialog-node-operations", "toolbar-nodeMenu", m.nodeOperations, "Ellipsis", nodeOperationsPath);
  dialogRoute("toolbar-nodeMenu", nodeOperationsDialog);
  const nodeOperationsDetails = shortcut("node-operations-full-details", nodeOperationsDialog, "operation-full-details", nodeOperationsPath, m.fullDetails, "List");
  attach(nodeOperationsDialog, nodeOperationsDetails);
  item("node-operations-favorite",nodeOperationsDialog,m.addNodeToFavorites,m.systemOpViews,"Star","src/features/tree-editor/components/cards/CardOperationExtras.tsx");
  item("node-operations-movement",nodeOperationsDialog,m.indentAndOutdent,m.systemOpViews,"ArrowLeftRight","src/features/tree-editor/components/node-actions/BulkActions.tsx");
  // The target selector is a popover menu, not a dialog.
  const shortcutTarget = primary("node-shortcut-target", "dialog-node", m.chooseShortcutOriginal, "ListTree",
      "src/features/tree-editor/components/node-actions/NodeDialog.tsx");
  classify(shortcutTarget, "part");
  for (const id of ["sidebar-library-list", "interface-heading", "interface-path", "interface-inspector",
    "interface-view-tree", "interface-view-table", "interface-view-grid", "interface-view-slides",
    "interface-node-direct-count", "interface-node-descendant-count", "interface-task-board"]) classify(id, "part");
  for (const id of ["system-picker-library", "system-picker-interface", "system-picker-operations", "system-picker-code", "system-picker-tests", "system-picker-properties", "system-picker-permissions", "system-picker-users",
    "folder-action-new", "folder-action-edit", "folder-action-delete", "publication-action-approve", "publication-action-reject",
    "draft-action-restore", "draft-action-delete", "draft-action-unavailable", "leave-action-save", "leave-action-draft", "leave-action-discard",
    "exam-plan-resume", "exam-plan-start", "exam-plan-finish", "activity-field-delete", "activity-field-clear",
    "node-field-save", "archive-show-in-sidebar", "backups-field-create", "backups-field-restore", "account-profile-photo", "account-profile-discovery"]) classify(id, "operation");
  classify("interface-fullscreen", "operation");
  addInterfaceNotices(builder);
  materializeDialogRoutes();

}
