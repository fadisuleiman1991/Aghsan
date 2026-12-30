import type { InterfaceCondition } from "./interface-conditions";

const menu = "src/workspace/components/DesktopApplicationMenu.tsx";
const screen = "src/workspace/components/WorkspaceScreen.tsx";
const system = "src/features/app-management/SystemTreeWorkspace.tsx";
const actions = "src/features/tree-editor/hooks/useTreeCommandActions.ts";
const clipboard = "src/features/tree-editor/hooks/useNodeClipboardCommands.ts";
const primitives = "src/workspace/components/DesktopMenuPrimitives.tsx";
type Evidence = readonly [path: string, expression: string];
const rule = (key: string, ar: string, en: string, de: string, evidence: readonly Evidence[]): InterfaceCondition =>
  ({ key: "desktop-" + key, ar, en, de, evidence });
const desktop = rule("visible", "عند ظهور شريط القوائم على الشاشة الكبيرة", "When the desktop menu is displayed", "Wenn die Desktop-Menüleiste angezeigt wird", [[screen, "desktop && !away"], [system, "desktop"]]);
const visible = (key: string, ar: string, en: string, de: string, ...expressions: string[]) =>
  rule("vis-" + key, "على الشاشة الكبيرة: " + ar, "On desktop: " + en, "Am Desktop: " + de,
    [...desktop.evidence, ...expressions.map((expression): Evidence => [menu, expression])]);
const enable = (key: string, ar: string, en: string, de: string, expression: string, path = menu) =>
  rule("enabled-" + key, ar, en, de, [[path, expression]]);
const noDisable = rule("no-separate-disabled", "لا يوجد شرط تعطيل مستقل في القائمة؛ تنطبق شروط الظهور.", "No separate disabled condition in the menu; visibility conditions apply.", "Keine eigene Deaktivierungsbedingung im Menü; die Sichtbarkeitsbedingungen gelten.", [[primitives, "disabled?: boolean;"]]);
const appVisible = visible("app", "قوائم التطبيق متاحة", "Application menus are available", "Anwendungsmenüs verfügbar", "!!application || !system");
const normal = visible("normal", "ليست شجرة نظام", "Not a system tree", "Kein Systembaum", "!system");
const activeNormal = visible("ordinary-tree", "شجرة عادية مفتوحة، ليست شجرة مكتبة أو نظام", "An ordinary tree is open, not a library or system tree", "Ein regulärer Baum ist geöffnet, kein Bibliotheks- oder Systembaum", "!system", "active", "!meta");
const administration = visible("administration", "قوائم التطبيق والإدارة مفعلة", "Application and administration menus are enabled", "Anwendungs- und Verwaltungsmenüs aktiviert", "showAppMenus", 'shows("administration")');
const adminOnly = visible("admin", "قوائم التطبيق والإدارة مفعلة وحساب مدير غير ملزم بتغيير كلمة المرور", "Application and administration menus are enabled, and an administrator account does not require a password change", "Anwendungs- und Verwaltungsmenüs aktiviert, Administratorkonto ohne erforderlichen Passwortwechsel", "showAppMenus", 'shows("administration")', 'canAccessCodeTree(w.user)', "!!w.user && !w.user.must_change");
const notBusy = enable("idle", "التطبيق غير مشغول", "Workspace is not busy", "Arbeitsbereich ist nicht beschäftigt", "w.busy");
const appNotBusy = enable("app-idle", "التطبيق غير مشغول", "Application is not busy", "Anwendung ist nicht beschäftigt", "app.busy");
const isActive = enable("active", "شجرة مفتوحة", "A tree is open", "Ein Baum ist geöffnet", "!active");
const activeIdle = enable("active-idle", "شجرة مفتوحة والتطبيق غير مشغول", "A tree is open and workspace is not busy", "Ein Baum ist geöffnet und der Arbeitsbereich ist nicht beschäftigt", "w.busy || !active");
const editTarget = enable("edit-target", "يمكن تحرير الشجرة، والعقدة محددة، والتطبيق غير مشغول", "Tree is editable, a node is selected and workspace is not busy", "Baum bearbeitbar, Knoten ausgewählt und Arbeitsbereich nicht beschäftigt", "!editable || !target || w.busy");
const schema = visible("schema-normal", "إعدادات بنية البيانات مفعلة وليست شجرة نظام", "Schema controls enabled and not a system tree", "Schemasteuerung aktiviert und kein Systembaum", "!system", 'shows("schema")');
const schemaEdit = enable("schema-edit", "شجرة قابلة للتحرير، ليست مكتبة، والتطبيق غير مشغول", "Editable non-library tree and workspace not busy", "Bearbeitbarer Nicht-Bibliotheksbaum, Arbeitsbereich nicht beschäftigt", "!editable || meta || w.busy");
const toolsSection = visible("tools-section", "قوائم التطبيق متاحة وأحد أقسام الإدارة أو البنية أو المساعد أو النتائج متاح", "Application menus and at least one of administration, schema, assistant or results are available", "Anwendungsmenüs und mindestens Verwaltung, Schema, Assistent oder Ergebnisse sind verfügbar", "showAppMenus", 'shows("administration") || shows("schema") || shows("assistant") || (active && (w.activeType?.semantics === "tasks" || w.activeType?.semantics === "quiz") && toolAvailable("results"))');
const utility = (id: string, ar: string, en: string, de: string) =>
  visible("utility-" + id, ar + " مفعلة وغير مخفية، وشجرة مفتوحة", en + " enabled and not hidden, with an open tree", de + " aktiviert und sichtbar, Baum geöffnet", "active", 'toolAvailable("' + id + '")', 'shows(id) && !interfaceItemHidden(config, "utility-" + id, "desktop")');
const schoolResults = visible("results", "قوائم التطبيق متاحة، وشجرة مهام أو أسئلة مفتوحة، وأداة النتائج مفعلة وغير مخفية", "Application menus available, a task or quiz tree is open and results are enabled and not hidden", "Anwendungsmenüs verfügbar, Aufgaben- oder Fragenbaum geöffnet, Ergebnisse aktiviert und sichtbar", "showAppMenus", "active", 'w.activeType?.semantics === "tasks" || w.activeType?.semantics === "quiz"', 'toolAvailable("results")', 'shows(id) && !interfaceItemHidden(config, "utility-" + id, "desktop")');
const shortcutModes = visible("shortcut-modes", "اختصارات مفعلة، شجرة عادية مفتوحة، وتبديل عرض الاختصارات متاح", "Shortcut controls enabled, ordinary tree open, shortcut display can be changed", "Verknüpfungssteuerung aktiviert, regulärer Baum geöffnet, Verknüpfungsansicht umschaltbar", 'shows("shortcuts")', "active", "!system", "!meta", "w.canToggleNodeShortcuts");
const viewTab = visible("configured-view", "طريقة العرض مسجلة في إعدادات الشريط", "View is included in toolbar settings", "Ansicht ist in der Leistenkonfiguration enthalten", "config.viewTabs");
const editMenuVisible = visible("operation-context", "شجرة عادية أو إعداد قابل للتحرير في شجرة النظام", "Ordinary tree or editable system layout", "Regulärer Baum oder bearbeitbares Systemlayout", "!system || w.layoutHistory");
const saveVisible = visible("save", "الشجرة قابلة للتحرير أو هناك تعديلات على هيكل واجهة النظام", "Tree is editable or system layout history is available", "Baum bearbeitbar oder Verlauf des Systemlayouts verfügbar", "editable || w.layoutHistory");
const advancedBranch = visible("advanced-branch", "قوائم التطبيق والإدارة متاحة ووجهة القائمة متصلة بالتطبيق", "Application and administration menus are available with application routes", "Anwendungs- und Verwaltungsmenüs mit Anwendungsrouten verfügbar", "showAppMenus", 'shows("administration")', "application");

const advancedCode = visible("advanced-code", "قوائم الإدارة متاحة وحساب مدير فعّال", "Administration menus available with an active administrator account", "Verwaltungsmenüs bei aktivem Administratorkonto verfügbar", "showAppMenus", 'shows("administration")', "application", "visibleSystemTreeOptions(canAccessCodeTree(app.user), !!app.user && !app.user.must_change)");

const advancedPermissions=visible("advanced-permissions", "قوائم الإدارة متاحة وحساب مستخدم فعّال", "Administration menus available with an active user account", "Verwaltungsmenüs bei aktivem Benutzerkonto verfügbar", "showAppMenus", 'shows("administration")', "application", "visibleSystemTreeOptions(canAccessCodeTree(app.user), !!app.user && !app.user.must_change)");

export const desktopConditions = {
  "interface-desktop-menu": [desktop, noDisable],
  "desktop-menu-file": [desktop, noDisable],
  "desktop-menu-edit": [desktop, noDisable],
  "desktop-menu-view": [desktop, noDisable],
  "desktop-menu-tools": [toolsSection, noDisable],
  "desktop-menu-settings": [appVisible, noDisable],
  "desktop-menu-help": [appVisible, noDisable],
  "menu-file-open": [visible("picker", "مسارات التطبيق متاحة", "Application routes available", "Anwendungsrouten verfügbar", "application"), appNotBusy],
  "menu-file-new-tree": [appVisible, appNotBusy],
  "menu-file-new-folder": [appVisible, appNotBusy],
  "menu-file-refresh-libraries": [appVisible,enable("refresh-libraries","لا يوجد تحميل أو تحديث مكتبات جارٍ","No loading or library refresh in progress","Kein Lade- oder Bibliotheksaktualisierungsvorgang", "app.busy||app.loading||app.libraryRefreshing")],
  "menu-file-folder-operations": [visible("folders","قوائم التطبيق متاحة وحساب المستخدم فعّال","Application menus available and active user account","Anwendungsmenüs verfügbar und aktives Benutzerkonto","showAppMenus","app.user&&!app.user.must_change"),enable("folders","يوجد مجلد متاح ولا توجد عملية جارية","An available folder and no busy operation","Ein verfügbarer Ordner und keine laufende Operation","app.busy||!manageableFolders.length")],
  "menu-file-save": [saveVisible, enable("save", "سجل هيكل قابل للحفظ، أو شجرة قابلة للتحرير بتغييرات غير محفوظة؛ التطبيق غير مشغول", "Savable layout history or editable tree with unsaved changes; workspace not busy", "Speicherbarer Layoutverlauf oder bearbeitbarer Baum mit ungespeicherten Änderungen; Arbeitsbereich nicht beschäftigt", "layoutHistory ? busy || !layoutHistory.canSave : !canEdit || busy || !dirty", actions)],
  "menu-file-private-copy": [activeNormal, notBusy],
  "menu-file-filtered-copy": [activeNormal, notBusy],
  "menu-file-export": [visible("export", "النقل مفعل وليست شجرة نظام", "Transfer enabled, not a system tree", "Transfer aktiviert, kein Systembaum", 'shows("transfer")', "!system"),
    rule("desktop-export-availability", "في المكتبة حسب خيارات نطاق التصدير، وخارجها شجرة مفتوحة وغير مشغولة", "In the library, depends on export scope; otherwise an open tree and workspace not busy", "In der Bibliothek abhängig vom Exportumfang, sonst Baum geöffnet und Arbeitsbereich nicht beschäftigt", [[menu, "meta && exportScope"], [menu, "w.busy"], [menu, "w.busy || !active"], [menu, "disabled"]])],
  "menu-file-export-current-view": [visible("current-view-export", "تصدير العرض الحالي متاح وليست شجرة نظام", "Current view export available outside the system trees", "Ansichtsexport außerhalb der Systembäume verfügbar", "!system", "directExport.available"),
    enable("current-view-export", "التصدير غير مشغول، والجدول يحوي أعمدة ظاهرة", "Export not busy; table has visible columns", "Export nicht beschäftigt; Tabelle hat sichtbare Spalten", "directExport.disabled")],
  "menu-file-library-tree-movement": [visible("library-tree-movement", "شجرة حالية متاحة في المكتبة وحساب مستخدم فعّال", "Current library tree available to an active user", "Aktueller Bibliotheksbaum für aktiven Benutzer verfügbar", "!system", "currentLibraryTreeMovementAvailable(w)"),notBusy],
  "menu-file-share": [visible("share", "شجرة عادية مفتوحة ولها عنوان صالح", "Ordinary tree open with a valid address", "Regulärer Baum mit gültiger Adresse geöffnet", "active", "!system", "!meta", "validTreeAddressId(w.tree!.id)"), noDisable],
  "menu-file-publication": [visible("publication", "شجرة مملوكة للمستخدم وليست مكتبة أو نظام", "Tree owned by the user, not library or system", "Eigener Baum, kein Bibliotheks- oder Systembaum", "w.owned", "!system", "!meta"),
    enable("publication", "غير مشغول ولا يوجد طلب نشر معلق", "Not busy and no pending publication request", "Nicht beschäftigt und kein offener Veröffentlichungsantrag", "w.busy || !!w.tree?.pending")],
  "menu-file-import": [visible("import", "النقل وقوائم التطبيق متاحان", "Transfer and application menus available", "Transfer und Anwendungsmenüs verfügbar", 'shows("transfer")', "showAppMenus"), noDisable],
  "menu-file-home": [desktop, notBusy],
  "menu-edit-undo": [desktop, enable("undo", "إمكانية التراجع في سجل الهيكل أو الشجرة القابلة للتحرير، والتطبيق غير مشغول", "Layout history or editable tree can undo, workspace not busy", "Layoutverlauf oder bearbeitbarer Baum kann rückgängig machen, Arbeitsbereich nicht beschäftigt", "layoutHistory ? busy || !layoutHistory.canUndo : !canEdit || busy || !past?.length", actions)],
  "menu-edit-redo": [desktop, enable("redo", "إمكانية الإعادة في سجل الهيكل أو الشجرة القابلة للتحرير، والتطبيق غير مشغول", "Layout history or editable tree can redo, workspace not busy", "Layoutverlauf oder bearbeitbarer Baum kann wiederholen, Arbeitsbereich nicht beschäftigt", "layoutHistory ? busy || !layoutHistory.canRedo : !canEdit || busy || !future?.length", actions)],
  "menu-edit-cut": [normal, enable("cut", "شجرة قابلة للتحرير، عقدة نشطة أو تحديد متعدد، وغير مشغول", "Editable tree, active node or checked nodes, not busy", "Bearbeitbarer Baum, aktiver oder ausgewählte Knoten, nicht beschäftigt", "!tree || (!anchor && !multiIds.size) || !canEdit || busy", clipboard)],
  "menu-edit-copy": [normal, enable("copy", "شجرة وعقدة نشطة، وغير مشغول", "Tree and active node, not busy", "Baum und aktiver Knoten, nicht beschäftigt", "!tree || !anchor || busy", clipboard)],
  "menu-edit-paste": [normal, enable("paste", "شجرة قابلة للتحرير وحافظة ممتلئة، وغير مشغول", "Editable tree, clipboard available, not busy", "Bearbeitbarer Baum, Zwischenablage vorhanden, nicht beschäftigt", "!tree || !canEdit || !clipboard || busy", clipboard)],
  "menu-edit-duplicate": [normal, enable("duplicate", "شجرة قابلة للتحرير وعقدة نشطة، وغير مشغول", "Editable tree and active node, not busy", "Bearbeitbarer Baum und aktiver Knoten, nicht beschäftigt", "!tree || !anchor || !canEdit || busy", clipboard)],
  "menu-edit-direct-entry": [visible("direct", "شجرة عادية قابلة للتحرير بنمط شجرة أو جدول والتعديل المباشر مفعل أو جارٍ", "Editable ordinary tree in tree or table view and inline editing enabled or active", "Bearbeitbarer regulärer Baum in Baum-/Tabellenansicht und Direkteingabe aktiviert oder aktiv", "!system", "active", "w.canEdit", "!meta", 'shows("inlineEditing")||directButton?.getAttribute("aria-pressed")==="true"', 'w.view === "tree" || w.view === "table"'), enable("direct-control","التعديل المباشر متاح والتطبيق غير مشغول","Direct edit control available and not busy","Direkteingabe verfügbar und nicht beschäftigt","w.busy || !!directButton?.disabled || readingEditControls&&!directButton")],
  "menu-edit-add": [normal, enable("add", "الشجرة قابلة للتحرير وغير مشغولة", "Tree editable and workspace not busy", "Baum bearbeitbar, Arbeitsbereich nicht beschäftigt", "!canEdit || busy", actions)],
  "menu-edit-add-child": [normal, editTarget],
  "menu-edit-add-sibling": [normal, editTarget],
  "menu-edit-edit-node": [normal, editTarget],
  "menu-edit-delete-node": [normal, editTarget],
  "menu-edit-properties": [schema, enable("properties", "شجرة مفتوحة وليست شجرة خصائص والتطبيق غير مشغول", "Tree open outside property workspace and not busy", "Baum außerhalb des Eigenschaftsarbeitsbereichs geöffnet und nicht beschäftigt", "!active || w.busy || propertyWorkspace")],
  "menu-edit-levels": [schema, schemaEdit],
  "menu-edit-relations": [schema, schemaEdit],
  "menu-edit-rename": [normal, enable("rename", "شجرة مملوكة وليست مكتبة، والتطبيق غير مشغول", "Owned non-library tree and workspace not busy", "Eigener Nicht-Bibliotheksbaum, Arbeitsbereich nicht beschäftigt", "!w.owned || meta || w.busy")],
  "menu-edit-tree-settings": [normal, enable("tree-settings", "شجرة مفتوحة وغير مشغولة", "Tree open and workspace not busy", "Baum geöffnet, Arbeitsbereich nicht beschäftigt", "!active || w.busy")],
  "menu-edit-node-operations": [editMenuVisible, enable("node-operations", "عقدة مستهدفة والتطبيق غير مشغول", "Target node and workspace not busy", "Zielknoten und Arbeitsbereich nicht beschäftigt", "!target||busy",actions)],
  "menu-view-select-all": [visible("select-all", "الشجرة العادية قابلة للتحرير", "Ordinary tree editable", "Regulärer Baum bearbeitbar", "!system || w.layoutHistory", "w.canEdit && !system", "editable"), enable("select-control","التحديد متاح وشجرة غير مشغولة","Selection control available and tree not busy","Auswahl verfügbar und Baum nicht beschäftigt","!active || w.busy || !!selectionButton?.disabled || readingViewControls&&!selectionButton")],
  "menu-view-clear-selection": [editMenuVisible, enable("clear-selection", "شجرة مفتوحة وعقد محددة والتطبيق غير مشغول", "Tree open, checked nodes and workspace not busy", "Baum geöffnet, Knoten ausgewählt, Arbeitsbereich nicht beschäftigt", '!active || !w.multiIds?.size || w.busy || directButton?.getAttribute("aria-pressed")==="true"')],
  "menu-edit-layout-positions": [visible("layout-positions", "معالج تعديل مواضع الواجهة متاح", "Layout position handler provided", "Layoutpositionsfunktion verfügbar", "onLayoutOptions"), noDisable],
  "menu-view-tree": [viewTab, isActive],
  "menu-view-table": [viewTab, isActive],
  "menu-view-grid": [viewTab, isActive],
  "menu-view-slides": [viewTab, isActive],
  "menu-view-level": [desktop, enable("level", "شجرة مفتوحة؛ في البطاقات أو الشرائح يوجد مستوى أعلى", "Tree is open; cards/slides have a parent level", "Baum geöffnet; Karten-/Folienansicht hat eine übergeordnete Ebene", '!active || ((w.view === "grid" || w.view === "slides") && !w.scope)')],
  "menu-view-format": [visible("format", "إعدادات التنسيق مفعلة", "Formatting controls enabled", "Formatierungssteuerung aktiviert", 'shows("formatting")'), isActive],
  "menu-view-search": [desktop, isActive],
  "menu-view-filter": [desktop, isActive],
  "menu-view-saved-views": [utility("savedViews", "العروض المحفوظة", "Saved views", "Gespeicherte Ansichten"), noDisable],
  "menu-view-favorites": [utility("favorites", "المفضلات", "Favorites", "Favoriten"), enable("favorites-ready", "المفضلات جاهزة", "Favorites ready", "Favoriten bereit", "!w.favoritesReady")],
  "menu-view-translation": [visible("translation", "شجرة مفتوحة ليست شجرة نظام، ومراجعة الترجمة متاحة ومفعلة وغير مخفية", "Tree open, not a system tree, translation audit present, enabled and not hidden", "Baum geöffnet, kein Systembaum, Übersetzungsprüfung vorhanden, aktiviert und sichtbar", "active && !system && audit", 'toolAvailable("translation")', 'shows(id) && !interfaceItemHidden(config, "utility-" + id, "desktop")'), noDisable],
  "menu-view-shortcuts": [shortcutModes, noDisable],
  "menu-view-fullscreen": [desktop, isActive],
  "menu-tools-results": [schoolResults, noDisable],
  "menu-tools-assistant": [visible("assistant", "قوائم التطبيق والمساعد مفعلة وشجرة عادية قابلة للتحرير", "Application menus and assistant enabled, ordinary tree editable", "Anwendungsmenüs und Assistent aktiviert, regulärer Baum bearbeitbar", "showAppMenus", 'shows("assistant")', "editable", "!meta"), notBusy],
  "menu-tools-system-trees": [administration, noDisable],
  "menu-tools-system-library": [advancedBranch, enable("system-library", "التطبيق غير مشغول وشجرة المكتبة ليست مفتوحة", "Workspace not busy and library tree not already open", "Arbeitsbereich nicht beschäftigt und Bibliotheksbaum nicht bereits geöffnet", 'w.busy || (id === "library" ? meta : w.tree?.id === "system-" + id)')],
  "menu-tools-system-interface": [advancedBranch, enable("system-other", "التطبيق غير مشغول والشجرة المطلوبة ليست مفتوحة", "Workspace not busy and selected system tree not already open", "Arbeitsbereich nicht beschäftigt und gewählter Systembaum nicht bereits geöffnet", 'w.busy || (id === "library" ? meta : w.tree?.id === "system-" + id)')],
  "menu-tools-system-operations": [advancedBranch, enable("system-other", "التطبيق غير مشغول والشجرة المطلوبة ليست مفتوحة", "Workspace not busy and selected system tree not already open", "Arbeitsbereich nicht beschäftigt und gewählter Systembaum nicht bereits geöffnet", 'w.busy || (id === "library" ? meta : w.tree?.id === "system-" + id)')],
  "menu-tools-system-code": [advancedCode, enable("system-other", "التطبيق غير مشغول والشجرة المطلوبة ليست مفتوحة", "Workspace not busy and selected system tree not already open", "Arbeitsbereich nicht beschäftigt und gewählter Systembaum nicht bereits geöffnet", 'w.busy || (id === "library" ? meta : w.tree?.id === "system-" + id)')],
  "menu-tools-system-users": [advancedCode, enable("system-other", "التطبيق غير مشغول والشجرة المطلوبة ليست مفتوحة", "Workspace not busy and selected system tree not already open", "Arbeitsbereich nicht beschäftigt und gewählter Systembaum nicht bereits geöffnet", 'w.busy || (id === "library" ? meta : w.tree?.id === "system-" + id)')],
  "menu-tools-system-tests": [advancedBranch, enable("system-other", "التطبيق غير مشغول والشجرة المطلوبة ليست مفتوحة", "Workspace not busy and selected system tree not already open", "Arbeitsbereich nicht beschäftigt und gewählter Systembaum nicht bereits geöffnet", 'w.busy || (id === "library" ? meta : w.tree?.id === "system-" + id)')],
  "menu-tools-system-properties": [advancedBranch, enable("system-other", "التطبيق غير مشغول والشجرة المطلوبة ليست مفتوحة", "Workspace not busy and selected system tree not already open", "Arbeitsbereich nicht beschäftigt und gewählter Systembaum nicht bereits geöffnet", 'w.busy || (id === "library" ? meta : w.tree?.id === "system-" + id)')],
  "menu-tools-system-permissions": [advancedPermissions, enable("system-other", "التطبيق غير مشغول والشجرة المطلوبة ليست مفتوحة", "Workspace not busy and selected system tree not already open", "Arbeitsbereich nicht beschäftigt und gewählter Systembaum nicht bereits geöffnet", 'w.busy || (id === "library" ? meta : w.tree?.id === "system-" + id)')],
  "menu-tools-types": [visible("types", "قوائم التطبيق وإعدادات البنية مفعلة", "Application menus and schema controls enabled", "Anwendungsmenüs und Schemasteuerung aktiviert", "showAppMenus", 'shows("schema")'), noDisable],
  "menu-tools-publication": [adminOnly, noDisable],
  "menu-tools-backups": [adminOnly, noDisable],
  "menu-settings-open": [appVisible, noDisable],
  "menu-settings-theme": [appVisible, noDisable],
  "menu-settings-language": [appVisible, noDisable],
  "menu-settings-motion": [appVisible, noDisable],
  "menu-settings-grouping": [appVisible, noDisable],
  "menu-settings-shortcuts": [administration, noDisable],
  "menu-settings-interface-mode": [appVisible, noDisable],
  "menu-settings-drafts": [appVisible, notBusy],
  "menu-settings-application-settings": [appVisible, enable("restore", "التطبيق غير مشغول والتفضيلات جاهزة", "Application not busy and preferences ready", "Anwendung nicht beschäftigt und Einstellungen bereit", "app.busy || !app.preferences?.ready")],
  "menu-settings-account": [visible("signed-in", "قوائم التطبيق متاحة والمستخدم مسجل", "Application menus available and user signed in", "Anwendungsmenüs verfügbar und Benutzer angemeldet", "showAppMenus", "w.user"), noDisable],
  "menu-settings-users": [adminOnly, noDisable],
  "menu-settings-logout": [visible("signed-in", "قوائم التطبيق متاحة والمستخدم مسجل", "Application menus available and user signed in", "Anwendungsmenüs verfügbar und Benutzer angemeldet", "showAppMenus", "w.user"), noDisable],
  "menu-settings-login": [visible("guest", "قوائم التطبيق متاحة والمستخدم غير مسجل", "Application menus available and user signed out", "Anwendungsmenüs verfügbar und Benutzer nicht angemeldet", "showAppMenus", "w.user"), noDisable],
  "menu-help-training": [visible("training", "قوائم التطبيق ومساراته متاحة", "Application menus and routes available", "Anwendungsmenüs und Routen verfügbar", "showAppMenus", "application"), noDisable],
  "menu-help-features": [appVisible, noDisable],
  "menu-help-uses": [appVisible, noDisable],
  "menu-help-guide": [appVisible, noDisable],
  "menu-help-download": [appVisible, noDisable],
  "menu-help-privacy": [appVisible, noDisable],
  "menu-help-account-deletion": [appVisible, noDisable],
} satisfies Record<string, readonly [InterfaceCondition, InterfaceCondition]>;
