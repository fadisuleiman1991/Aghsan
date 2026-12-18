import { messages as m } from "../../shared/i18n/translations";
import type { ManagementConfig, ToolbarSize } from "../../shared/preferences/management-config";
import type { Translate } from "../../workspace/contracts";
import type { SystemTreeBuilder } from "./system-tree-builder";
import { desktopMenuSections } from "../../workspace/components/desktop-menu-icons";
import { viewShortcut } from "../tree-editor/editor-shortcuts";
import { groupNames, viewTabNames } from "./catalog";
import type { DesktopGroup } from "../../shared/preferences/management-config";
import { secondaryUtilityNode } from "./interface-layout";
import { interfaceDialogs, interfaceSources as ui } from "./system-tree-catalog";
import { settings } from "./system-tree-builder";

const groupGlyph: Record<DesktopGroup, string> = {
  views: "PanelsTopLeft",
  selection: "ListChecks",
  utilities: "SlidersHorizontal",
  search: "Search",
  edit: "Pencil",
};

export function buildInterfaceTree(
  { category, item, put, operation, setting, utilities, addCatalog }: SystemTreeBuilder,
  t: Translate,
  config: ManagementConfig,
) {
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
      item("header-help", header, m.userGuide, m.systemHelpDialogDescription, "Info", ui.header);
    else item("header-home", header, m.home, m.systemDescriptionHeader, "GitBranch", ui.header);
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
    item(nodeId, desktopMenu, title, m.desktopMenuDescription, nodeId, menuSource);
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
          slides: "Presentation",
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
    ["slides", m.slides, "Presentation"],
  ] as const) {
    item("interface-view-" + key, display, label, m.systemDescriptionDisplay, glyph, ui.views[key]);
  }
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
  item(
    "interface-fullscreen",
    display,
    m.enterViewFullscreen,
    m.systemOpFull,
    "Maximize",
    "src/features/tree-editor/components/TreeFullscreen.tsx",
  );
  addCatalog(root, interfaceDialogs);
}
