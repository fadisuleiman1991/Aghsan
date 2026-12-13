import { arrangeOperationNodes, normalizeOperationPositions } from "./operation-layout";
import { baseTypes, type Node, type Property, type Tree } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { catalog, messages as m } from "../../shared/i18n/translations";
import { desktopMenuSections } from "../../workspace/components/desktop-menu-icons";
import type { Translate } from "../../workspace/contracts";
import { managedShortcutHint, treeShortcuts, viewShortcut } from "../tree-editor/editor-shortcuts";
import { codePaths } from "./generated-code-tree";
import { commandNames, groupNames, utilityNames, viewTabNames } from "./catalog";
import { desktopGroups, utilityIds, type DesktopGroup, type EditableCommand, type ManagementConfig, type ToolbarSize, type Utility } from "./config";
import { interfaceItemHidden, placedUtilities, secondaryUtilityNode } from "./interface-layout";
import { codeFileRole } from "./code-file-kind";
import { systemSourceReference } from "./system-source-ref";
import { capabilityProperty, interfaceCapabilities, interfaceCapabilityValues } from "./interface-capabilities";
import { interfaceDialogs, interfaceSources as ui, operationSources as logic, type CatalogNode } from "./system-tree-catalog";

export type SystemTreeKind = "interface" | "operations" | "code";
export const systemTitles: Record<SystemTreeKind, string> = { interface: m.manageInterface, operations: m.systemSettingsOperations, code: m.manageCode };
export type SettingKey = "theme" | "locale" | "motion" | "library";
export type Binding =
  | { kind: "group"; id: DesktopGroup }
  | { kind: "utility"; id: Utility }
  | { kind: "shortcut"; id: EditableCommand }
  | { kind: "setting"; id: SettingKey };
export type SystemEntry = { glyph: string; binding?: Binding; path?: string; shortcutCommand?: EditableCommand };
export const systemTreeOwner = "aghsan-system";

type CommandId = keyof typeof treeShortcuts;
const commandDetails: Record<CommandId, [string,string]> = {
  add: ["Plus",m.systemOpAdd], save: ["Save",m.systemOpSave],
  undo: ["Undo2",m.systemOpUndo], redo: ["Redo2",m.systemOpUndo],
  search: ["Search",m.systemOpSearch], duplicate: ["CopyPlus",m.systemOpDuplicate],
  selectAll: ["ListChecks",m.systemOpSelect], nodeMenu: ["Ellipsis",m.systemOpMenu],
  copy: ["Copy",m.systemOpClip], cut: ["Scissors",m.systemOpClip], paste: ["Clipboard",m.systemOpClip],
};
const groupGlyph: Record<DesktopGroup,string> = { views:"PanelsTopLeft", selection:"ListChecks", utilities:"SlidersHorizontal", search:"Search", edit:"Pencil" };
const utilityDetail: Record<Utility,[string,string]> = {
  favorites:["Star",m.systemOpFavorite], savedViews:["Bookmark",m.systemOpViews],
  translation:["Languages",m.systemOpTranslation], results:["ChartNoAxesColumn",m.systemOpResults],
};
const settings: [SettingKey,string,string,string][] = [
  ["theme",m.interfaceTheme,m.systemDescriptionTheme,"Palette"],
  ["locale",m.languageSettings,m.systemDescriptionLocale,"Languages"],
  ["motion",m.interfaceAnimations,m.systemDescriptionMotion,"Sparkles"],
  ["library",m.groupTreesBy,m.systemDescriptionGrouping,"ListTree"],
];
const curatedCode: Record<string,string> = {
  "app/page.tsx":m.systemDescriptionWorkspace,
  "src/workspace/controller.tsx":m.systemDescriptionWorkspace,
  "src/workspace/components/WorkspaceScreen.tsx":m.systemDescriptionWorkspace,
  "src/workspace/components/WorkspaceToolbar.tsx":m.systemDescriptionToolbar,
  "src/workspace/components/WorkspaceHeader.tsx":m.systemDescriptionHeader,
  "src/workspace/components/DesktopApplicationMenu.tsx":m.desktopMenuDescription,
  "src/features/library/components/LibrarySidebar.tsx":m.systemDescriptionSidebar,
  "src/features/preferences/preferences.tsx":m.systemDescriptionLocale,
  "src/features/tree-editor/editor-shortcuts.ts":m.manageShortcutNote,
  "src/features/tree-editor/components/TreeCanvas.tsx":m.systemDescriptionDisplay,
};
const codeLabels: Record<string,string> = {
  app: m.aghsan, "app/api": m.systemCodeApi, src: m.manageCode, "src/workspace": m.workspace,
  "src/features": m.systemTreesLabel, "src/features/tree-editor": m.systemDescriptionDisplay, "src/features/library": m.mainLibrary,
  "src/features/training": m.trainingTour, "src/features/app-management": m.appManagement,
  "src/features/preferences": m.workspaceSettings, "src/shared": m.aghsan,
};
const fileRoleLabels = {
  infrastructure:catalog.systemFileRoleInfrastructure, settings:catalog.systemFileRoleSettings,
  interface:catalog.systemFileRoleInterface, shared:catalog.systemFileRoleShared, domain:catalog.systemFileRoleDomain,
  server:catalog.systemFileRoleServer, database:catalog.systemFileRoleDatabase, tests:catalog.systemFileRoleTests,
  docs:catalog.systemFileRoleDocs, assets:catalog.systemFileRoleAssets, tools:catalog.systemFileRoleTools,
  feature:catalog.systemFileRoleFeature, other:catalog.systemFileRoleOther,
} satisfies Record<ReturnType<typeof codeFileRole>, { ar: string; en: string; de: string }>;
const systemCapabilityMessageKeys = {
  hide:"systemCapabilityHide", shortcut:"systemCapabilityShortcut", move:"systemCapabilityMove",
  edit:"systemCapabilityEdit", file:"systemCapabilityFile",
} as const;
function codeExtension(path: string) {
  const name = path.split("/").at(-1) ?? "";
  const dot = name.lastIndexOf(".");
  return dot > 0 && dot < name.length - 1 ? name.slice(dot).toLowerCase() : "";
}
const codeExtensions = [...new Set(codePaths.map(codeExtension).filter(Boolean))].sort();
const codeSet = new Set(codePaths);
export function knownSystemCodePath(path: string) { return codeSet.has(path); }
function explain(path: string, t: Translate) {
  const title = path.split("/").at(-1) ?? path, stem = title.replace(/\.[^.]+$/, "");
  const scope = path.split("/").filter((_, i, a) => i < a.length - 1).join("/") || "Aghsan";
  const specific = curatedCode[path];
  if (specific) return t(specific);
  if (path.startsWith("tests/")) return t(m.systemCodeTests, stem);
  if (path.startsWith("docs/")) return t(m.systemCodeDocs, stem);
  if (path.startsWith("app/api/")) return t(m.systemCodeApi, scope.replace("app/api/", ""));
  if (/\.s?css$/i.test(path)) return t(m.systemCodeStyle, stem);
  if (/\.sql$/i.test(path)) return t(m.systemCodeSql, stem);
  if (/\/use[A-Z][^/]*\.tsx?$/.test(path)) return t(m.systemCodeHook, stem, scope);
  if (/\/components?\/[^/]+\.tsx$/.test(path)) return t(m.systemCodeComponent, stem, scope);
  return t(m.systemCodeModule, stem, scope);
}

export function makeSystemTree(kind: SystemTreeKind, t: Translate, config: ManagementConfig,
  currentValues: Partial<Record<SettingKey, string>> = {},
  canReadSource = false,
  layoutSize:ToolbarSize="desktop",
  displayLanguage?:string,
) {
  const nodes: Node[] = [];
  const entries = new Map<string,SystemEntry>();
  const schema = new Map<string,PropertyDefinition>();
  const nextOrder = new Map<string|null,number>();
  const missingSources: { id: string; path: string }[] = [];
  let checkedSources = 0;
  function props(values: [string,string,string][]): Property[] {
    return values.filter(([, ,value]) => !!value).map(([id,name,value]) => {
      if (!schema.has(id)) {
        const definition: PropertyDefinition = { id, name:t(name), type:"text", options:[], children:[], readOnly:true };
        if (id==="sys-extension") {
          definition.type="select";
          definition.options=codeExtensions;
        } else if (id==="sys-file-role") {
          definition.type="select";
          definition.options=Object.keys(fileRoleLabels);
          definition.dataTranslations=Object.entries(fileRoleLabels).map(([source, labels])=>({
            source, values:{ ...labels, ...(displayLanguage ? { [displayLanguage]:t(labels.ar) } : {}) },
          }));
        }
        schema.set(id,definition);
      }
      return {id,name:t(name),value,children:[]};
    });
  }
  function put(id:string,parentId:string|null,category:boolean,name:string,description:string,
    glyph:string, options:{ binding?:Binding; path?:string; shortcut?:string; shortcutCommand?:EditableCommand; value?:string } = {}) {
    const order = nextOrder.get(parentId) ?? 0;
    nextOrder.set(parentId, order + 1);
    const { binding, shortcutCommand = binding?.kind === "shortcut" ? binding.id : undefined, value = "" } = options;
    const shortcut = shortcutCommand ? managedShortcutHint(shortcutCommand, config.shortcuts) || t(m.manageShortcutOff) : options.shortcut ?? "";
    const path = options.path && knownSystemCodePath(options.path) ? options.path : undefined;
    if (options.path) {
      checkedSources++;
      if (!path) missingSources.push({ id, path:options.path });
    }
    const codePath = kind==="code" && !category ? path : undefined;
    const entry={glyph,binding,path,shortcutCommand};
    entries.set(id,entry);
    const capabilityValues = kind==="interface" ? interfaceCapabilityValues(id,entry,canReadSource) : null;
    if(capabilityValues && !schema.has(capabilityProperty)) schema.set(capabilityProperty,{
      id:capabilityProperty, name:t(m.systemCapabilities), type:"select",
      options:interfaceCapabilities.map(({id})=>id), children:[], readOnly:true,
      dataTranslations:interfaceCapabilities.map(({id,label})=>({
        source:id,
        values:{...catalog[systemCapabilityMessageKeys[id]], ...(displayLanguage?{[displayLanguage]:t(label)}:{})},
      })),
    });
    const capabilityProps=capabilityValues ? [{
      id:capabilityProperty,name:t(m.systemCapabilities),children:[],
      value:interfaceCapabilities.filter(({id})=>capabilityValues[id]).map(({id})=>id).join(","),
    }] : [];
    nodes.push({
      id, parentId, kind:category?"category":"item", name, description, order,
      color:category?baseTypes[0].color:baseTypes[3].color,
      image:path&&canReadSource?systemSourceReference(path):"",
      props:[...props([["sys-icon",m.icon,glyph],["sys-shortcut",m.systemNodeShortcut,shortcut],
        ["sys-value",m.systemNodeValue,value],["sys-path",m.systemNodePath,options.path || ""],
        ["sys-source-state",m.systemSourceCheckLabel,options.path && !path ? t(m.systemSourceUnavailable) : ""],
        ["sys-extension",m.systemFileExtension,codePath ? codeExtension(codePath) : ""],
        ["sys-file-role",m.systemFileRole,codePath ? codeFileRole(codePath) : ""],
        ["sys-visibility",m.visibility,kind==="interface"&&interfaceItemHidden(config,id,layoutSize)?t(m.systemLayoutHiddenControl):""]]),...capabilityProps],
    });
    return id;
  }
  const category = (id:string,parent:string|null,label:string,desc:string,glyph:string,path?:string) =>
    put(id,parent,true,t(label),t(desc),glyph,{path});
  const item = (id:string,parent:string,label:string,desc:string,glyph:string,path:string,shortcut?:string) =>
    put(id,parent,false,t(label),t(desc),glyph,{path,shortcut});
  function addCatalog(parent:string,node:CatalogNode) {
    put(node.id,parent,!!node.children?.length,t(node.label),t(node.description),node.glyph,{path:node.path});
    node.children?.forEach(child=>addCatalog(node.id,child));
  }
  function operation(parent:string,id:CommandId,prefix="op"){
    const [glyph,description] = commandDetails[id];
    const editable = id !== "copy" && id !== "cut" && id !== "paste";
    const hint = treeShortcuts[id].hint;
    const path = prefix === "toolbar" ? ui.command[id as keyof typeof ui.command] :
      !editable ? logic.clipboard : id === "undo" || id === "redo" ? logic.history :
      id === "search" ? logic.presentation : id === "save" ? logic.save : logic.commands;
    return put(prefix+"-"+id,parent,false,t(commandNames[id]),t(description),glyph,
      {path,shortcut:hint,binding:editable?{kind:"shortcut",id}:undefined});
  }
  function setting(parent:string,row:typeof settings[number],prefix="setting"){
    const [id,title,desc,glyph] = row;
    const path = prefix==="setting" ? "src/features/preferences/preferences.tsx" :
      {theme:ui.theme,locale:ui.language,library:ui.grouping,motion:ui.motion}[id];
    put(prefix+"-"+id,parent,false,t(title),t(desc),glyph,{path,binding:{kind:"setting",id},value:currentValues[id]});
  }
  function utilities(parent:string,placement:"primary"|"secondary"){
    for(const id of placedUtilities(config,layoutSize,placement)){
      const [glyph,desc]=utilityDetail[id];
      put("utility-"+id,parent,false,t(utilityNames[id]),t(desc),glyph,{path:ui.utilities[id],binding:{kind:"utility",id},shortcutCommand:id});
    }
  }
  if(kind==="interface"){
    const root=category("system-app",null,m.aghsan,m.systemDescriptionWorkspace,"GitBranch",ui.application);
    const header=category("interface-header",root,m.manageHeader,m.systemDescriptionHeader,"PanelTop",ui.header);
    for (const id of config.headerControls) {
      if(id==="theme")setting(header,settings[0],"header");
      else if(id==="language")setting(header,settings[1],"header");
      else if(id==="help")item("header-help",header,m.userGuide,m.systemHelpDialogDescription,"Info",ui.header);
      else item("header-home",header,m.home,m.systemDescriptionHeader,"GitBranch",ui.header);
    }
    const menuSource="src/workspace/components/DesktopApplicationMenu.tsx";
    const desktopMenu=category("interface-desktop-menu",header,m.desktopMenu,m.desktopMenuDescription,"ListTree",menuSource);
    for (const [id, title] of Object.entries(desktopMenuSections)) {
      const nodeId = "desktop-menu-" + id;
      item(nodeId, desktopMenu, title, m.desktopMenuDescription, nodeId, menuSource);
    }
    const sidebar=category("interface-sidebar",root,m.manageSidebar,m.systemDescriptionSidebar,"PanelLeft",ui.sidebar);
    item("sidebar-library-list",sidebar,m.mainLibrary,m.systemDescriptionSidebar,"FolderTree","src/features/library/components/LibraryCatalog.tsx");
    item("sidebar-settings",sidebar,m.workspaceSettings,m.systemSettingsDialogDescription,"Settings",ui.motion);
    setting(sidebar,settings[3],"sidebar");item("sidebar-account",sidebar,m.accountSettings,m.systemDescriptionAccount,"User",ui.account);
    const workspace=category("interface-workspace",root,m.workspace,m.systemDescriptionWorkspace,"PanelsTopLeft",ui.workspace);
    item("interface-heading",workspace,m.treeName,m.systemDescriptionWorkspace,"PanelTop","src/features/tree-editor/components/TreeHeading.tsx");
    const toolbar=category("interface-toolbar",workspace,m.manageToolbar,m.systemDescriptionToolbar,"SlidersHorizontal",ui.toolbar);
    for(const id of config.groups){
      const group=put("group-"+id,toolbar,true,t(groupNames[id]),t(m.systemDescriptionGroup),groupGlyph[id],
        {path:ui.toolbar,binding:{kind:"group",id},value:String(config.groups.indexOf(id)+1)});
      if(id==="utilities") utilities(group,"primary");
      if(id==="selection"){
        const second=category(secondaryUtilityNode,group,m.systemLayoutSecondary,m.systemOpViews,"SlidersHorizontal",ui.toolbar);
        utilities(second,"secondary");
      }
      if(id==="views") for(const key of config.viewTabs){
        const glyph={tree:"Network",table:"Table2",grid:"LayoutGrid",slides:"Presentation"}[key];
        put("toolbar-"+key,group,false,t(viewTabNames[key]),t(m.systemDescriptionDisplay),glyph,
          {path:"src/features/tree-editor/components/TreeViewTabs.tsx",shortcutCommand:viewShortcut[key]});
      }
      if(id==="edit") for(const id of ["add","save","undo","redo","nodeMenu"] as const) operation(group,id,"toolbar");
      if(id==="selection") operation(group,"selectAll","toolbar");
      if(id==="search") operation(group,"search","toolbar");
    }
    item("interface-capability-filter",toolbar,m.systemCapabilities,m.systemCapabilityFilterHint,"ListFilter",
      "src/features/app-management/InterfaceCapabilityFilter.tsx");
    const display=category("interface-display",workspace,m.manageDisplayArea,m.systemDescriptionDisplay,"LayoutGrid",ui.display);
    item("interface-path",workspace,m.currentNodePath,m.systemDescriptionDisplay,"ListTree","src/features/tree-editor/components/Breadcrumb.tsx");
    item("interface-inspector",display,m.currentObject,m.systemDescriptionObject,"Info",ui.display);
    for(const [key,label,glyph] of [["tree",m.tree,"Network"],["table",m.table,"Table2"],["grid",m.grid,"LayoutGrid"],["slides",m.slides,"Presentation"]] as const) {
      item("interface-view-"+key,display,label,m.systemDescriptionDisplay,glyph,ui.views[key]);
    }
    item("interface-task-board",display,m.taskProgress,m.systemOpResults,"ListChecks","src/features/tree-editor/components/TaskBoard.tsx");
    item("interface-fullscreen",display,m.enterViewFullscreen,m.systemOpFull,"Maximize","src/features/tree-editor/components/TreeFullscreen.tsx");
    addCatalog(root,interfaceDialogs);
  } else if(kind==="operations"){
    const root=category("system-actions",null,m.systemSettingsOperations,m.systemLockedStructure,"Settings","src/workspace/controller.tsx");
    const edit=category("operation-edit",root,m.systemNodeChangesGroup,m.systemOpEdit,"Pencil",logic.history);
    for(const id of ["add","duplicate"] as const) operation(edit,id);
    item("operation-update-node",edit,m.editNode,m.systemOpEdit,"Pencil","src/features/tree-editor/components/NodeDialog.tsx","F2");
    item("operation-delete-node",edit,m.deleteBranch,m.systemOpDelete,"Trash2","src/domain/trees/bulk-branches.ts","Delete");
    item("operation-properties",edit,m.treeProperties,m.systemSchemaDescription,"ListTree","src/domain/properties/tree-properties.ts");
    const history=category("operation-history",root,m.systemHistoryGroup,m.systemOpUndo,"Undo2",logic.history);
    for(const id of ["save","undo","redo"] as const) operation(history,id);
    item("operation-draft",history,m.draftsOnThisDevice,m.systemOpSave,"Save","src/features/drafts/useDraftWorkflow.ts");
    const organize=category("operation-organize",root,m.systemOrganizeGroup,m.systemOpMove,"FolderTree",logic.move);
    for(const id of ["copy","cut","paste"] as const)operation(organize,id);
    item("operation-move-node",organize,m.indentAndOutdent,m.systemOpMove,"ArrowLeftRight",logic.move);
    item("operation-library-movement",organize,m.mainLibrary,m.systemDescriptionAdvanced,"FolderTree","src/features/library/useLibraryMovement.ts");
    item("operation-library-archive-items",organize,m.systemArchiveItems,m.systemArchiveItemsDescription,"Archive","src/features/library/components/FolderOpsDialog.tsx");
    const find=category("operation-find",root,m.systemFindGroup,m.systemOpSearch,"Search",logic.presentation);
    operation(find,"selectAll");operation(find,"search");operation(find,"nodeMenu");
    item("operation-favorites",find,m.favoriteNodes,m.systemOpFavorite,"Star","src/features/tree-editor/hooks/useNodeFavorites.ts");
    const preferences=category("operation-prefs",root,m.systemPresentationGroup,m.systemDescriptionLocale,"Palette","src/features/preferences/preferences.tsx");
    settings.forEach(row=>setting(preferences,row));
    item("operation-show-archived",preferences,m.libraryShowArchived,m.systemArchivedVisibilityDescription,"Archive","src/features/library/components/ArchivedTreesDialog.tsx");
    item("operation-keyboard-settings",preferences,m.manageShortcuts,m.manageShortcutNote,"Keyboard","src/features/app-management/SystemNodeEditor.tsx");
    item("operation-saved-views",preferences,m.savedViews,m.systemOpViews,"Bookmark","src/features/tree-editor/components/SavedViews.tsx");
    item("operation-translation",preferences,m.dataTranslationReview,m.systemOpTranslation,"Languages","src/domain/trees/manual-data-translations.ts");
    const results=category("operation-results",root,m.systemProcessingGroup,m.systemOpResults,"ChartNoAxesColumn","src/features/tree-editor/components/TreeProgress.tsx");
    item("operation-progress",results,m.taskProgress,m.systemOpResults,"ListChecks","src/features/tree-editor/components/TaskBoard.tsx");
    item("operation-quiz",results,m.quizResult,m.systemOpResults,"ChartNoAxesColumn","src/features/tree-editor/components/TreeProgress.tsx");
    const transfer=category("operation-transfer",root,m.systemDataTransfer,m.systemOpTransfer,"ArrowLeftRight","src/domain/library/library-archive.ts");
    item("operation-import",transfer,m.import,m.systemOpTransfer,"Upload","src/features/import/useImportWorkflow.ts");
    item("operation-export",transfer,m.export,m.systemOpTransfer,"Download","src/features/export/useExportWorkflow.ts");
    item("operation-archive",transfer,m.exportAllTrees,m.systemOpTransfer,"FolderTree","src/application/library-archive-service.ts");
    item("operation-backups",transfer,m.backupAndRestore,m.systemBackupDialogDescription,"Save","src/features/backups/components/BackupsDialog.tsx");
    const access=category("operation-access",root,m.systemAccessGroup,m.systemDescriptionAccount,"User","src/application/http/auth.ts");
    item("operation-account",access,m.accountSettings,m.systemDescriptionAccount,"User","src/application/http/auth.ts");
    item("operation-profile-photo",access,m.systemProfilePhoto,m.systemProfilePhotoDescription,"Image","src/features/accounts/components/AccountProfile.tsx");
    item("operation-profile-discovery",access,m.systemProfileDiscovery,m.systemProfileDiscoveryDescription,"User","src/features/accounts/components/AccountProfile.tsx");
    item("operation-find-people",access,m.systemFindPeople,m.systemFindPeopleDescription,"Search","src/features/accounts/components/CommunityDirectory.tsx");
    item("operation-contact-people",access,m.systemContactPeople,m.systemContactPeopleDescription,"MessageSquare","src/features/accounts/components/CommunityDirectory.tsx");
    item("operation-recovery",access,m.passwordRecovery,m.systemRecoveryDialogDescription,"User","src/features/accounts/components/ForgotDialog.tsx");
    item("operation-users",access,m.adminManageUsers,m.systemUsersDialogDescription,"User","src/features/accounts/components/AdminUsersDialog.tsx");
  } else {
    const root=category("system-source",null,m.manageCode,m.systemCodeCatalog,"CodeXml");
    const seen=new Set<string>();
    for(const path of codePaths){
      const parts=path.split("/");
      let parent=root;
      for(let i=0;i<parts.length-1;i++){
        const folder=parts.slice(0,i+1).join("/");
        const id="dir-"+folder;
        if(!seen.has(id)){
          seen.add(id);
          put(id,parent,true,parts[i],t(m.systemCodeFolder,codeLabels[folder]?t(codeLabels[folder]):folder),"Folder");
        }
        parent=id;
      }
      put("file-"+path,parent,false,parts.at(-1)!,explain(path,t),"FileCode2",{path});
    }
  }
  const tree:Tree={id:"system-"+kind,owner:systemTreeOwner,folder:null,name:t(systemTitles[kind]),type:"content",
    visibility:"private",pending:0,version:0,updated:0,nodes:kind==="operations"?arrangeOperationNodes(nodes,normalizeOperationPositions(config.operationPositions)):nodes,propertyDefinitions:[...schema.values()]};
  return {tree,entries,sourceReview:{checked:checkedSources,missing:missingSources}};
}
