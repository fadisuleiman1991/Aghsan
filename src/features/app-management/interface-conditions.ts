import type { Node, Tree } from "../../domain/trees/model";
import type { Translate } from "../../workspace/contracts";
import { messages as m, dictionary } from "../../shared/i18n/translations";
import { desktopConditions } from "./interface-desktop-conditions";
import { dialogConditions } from "./interface-dialog-conditions";
import { interfaceVisibilityProperty, visibilityKindProperty, visibilityDescriptionProperty,
  activationKindProperty, activationDescriptionProperty } from "./interface-condition-keys";
import { systemTreeOptions } from "./system-tree-options";
import { conditionKinds, type InterfaceConditionKind } from "./interface-condition-kinds";

export type InterfaceCondition = {
  key: string;
  ar: string;
  en: string;
  de: string;
  evidence: readonly (readonly [path: string, expression: string])[];
};

type Conditions = readonly [visibility: InterfaceCondition, activation: InterfaceCondition];
type Evidence = InterfaceCondition["evidence"];
const rule = (key: string, ar: string, en: string, de: string, evidence: Evidence = []): InterfaceCondition =>
  ({ key, ar, en, de, evidence });

const unknown = rule("unverified", "لم يُدقّق الشرط", "Condition not audited", "Bedingung nicht geprüft");
const none = rule("no-separate-disable", "لا يوجد شرط تعطيل مستقل في العنصر", "No separate disable rule on the control", "Keine separate Deaktivierungsbedingung am Steuerelement");
const na = rule("not-applicable", "لا ينطبق على هذا العنصر", "Not applicable to this element", "Für dieses Element nicht zutreffend");
const opened = rule("operation-invoked", "عند استدعاء العملية وفتح مربع الحوار", "When the invoking operation opens the dialog", "Wenn die aufrufende Aktion den Dialog öffnet");

const toolbar = "src/workspace/components/WorkspaceToolbar.tsx";
const header = "src/workspace/components/WorkspaceHeader.tsx";
const sidebar = "src/features/library/components/LibrarySidebar.tsx";
const treeActions = "src/features/tree-editor/components/toolbar/TreeActions.tsx";
const commands = "src/features/tree-editor/hooks/useTreeCommandActions.ts";
const full = "src/features/tree-editor/components/toolbar/FullscreenMoreActions.tsx";
const canvas = "src/features/tree-editor/components/toolbar/CanvasActions.tsx";
const tabs = "src/features/tree-editor/components/toolbar/TreeViewTabs.tsx";
const ops = "src/features/tree-editor/components/tree-settings/TreeOpsDialog.tsx";
const settings = "src/features/library/components/LibrarySettings.tsx";
const progress = "src/features/tree-editor/components/toolbar/TreeProgress.tsx";
const direct = "src/features/tree-editor/components/DirectEntry.tsx";
const audit = "src/workspace/components/WorkspaceTranslationAudit.tsx";
const favorites = "src/features/tree-editor/components/toolbar/FavoriteNodes.tsx";

const treeBar = rule("toolbar-tree", "توجد شجرة وشريط التحرير ظاهر", "A tree is open and the editing bar is shown", "Ein Baum ist geöffnet und die Bearbeitungsleiste sichtbar", [[treeActions,"if (!tree) return null;"],[treeActions,"showEditing"]]);
const editableBar = rule("toolbar-editable", "شريط التحرير ظاهر وتعديل الشجرة مسموح", "Editing bar shown and tree editing permitted", "Bearbeitungsleiste sichtbar und Baumbearbeitung erlaubt", [[treeActions,"showEditing && canEdit"]]);
const saveBar = rule("toolbar-save-visible", "شريط التحرير ظاهر والتعديل مسموح أو يوجد سجل تعديل ترتيب الواجهة", "Editing bar shown and editing permitted or layout history exists", "Bearbeitungsleiste sichtbar und Bearbeitung erlaubt oder Layoutverlauf vorhanden", [[treeActions,"showEditing && (canEdit || layoutHistory)"]]);
const canAdd = rule("editable-idle", "التعديل مسموح ولا توجد عملية جارية", "Editing permitted and no operation running", "Bearbeitung erlaubt und kein laufender Vorgang", [[commands,"!canEdit || busy"]]);
const canSave = rule("save-ready", "لا توجد عملية جارية؛ تعديلات غير محفوظة مع إذن التعديل، أو سجل ترتيب يسمح بالحفظ", "Not busy; unsaved edits with edit permission, or layout history allows saving", "Nicht beschäftigt; ungespeicherte Änderungen mit Bearbeitungsrecht oder Layoutverlauf erlaubt Speichern", [[commands,"layoutHistory ? busy || !layoutHistory.canSave : !canEdit || busy || !dirty"]]);
const canUndo = rule("undo-ready", "لا توجد عملية جارية؛ التعديل مسموح وتوجد خطوة سابقة، أو سجل الترتيب يسمح بالتراجع", "Not busy; editing permitted with an undo step, or layout history allows undo", "Nicht beschäftigt; Bearbeitungsrecht und Rückgängig-Schritt oder Layoutverlauf erlaubt Rückgängig", [[commands,"layoutHistory ? busy || !layoutHistory.canUndo : !canEdit || busy || !past?.length"]]);
const canRedo = rule("redo-ready", "لا توجد عملية جارية؛ التعديل مسموح وتوجد خطوة لاحقة، أو سجل الترتيب يسمح بالتقدم", "Not busy; editing permitted with a redo step, or layout history allows redo", "Nicht beschäftigt; Bearbeitungsrecht und Wiederholungsschritt oder Layoutverlauf erlaubt Wiederholen", [[commands,"!canEdit || busy || !future?.length"],[commands,"busy || !layoutHistory.canRedo"]]);
const idle = rule("idle", "لا توجد عملية جارية", "No operation running", "Kein laufender Vorgang", [[treeActions,"disabled={busy}"]]);
const appHeader = rule("header-configured", "موجود في إعدادات الرأس وغير مخفي", "Included in header configuration and not hidden", "In der Kopfzeilenkonfiguration enthalten und nicht ausgeblendet", [[header,'!interfaceItemHidden(config, "header-" + id, "desktop")']]);
const helpHeader = rule("header-help", "مفعّل في إعدادات الرأس وخارج الأشجار الإدارية", "Configured in header and outside system trees", "In der Kopfzeile konfiguriert und außerhalb der Systembäume", [[header,'!system && id === "help"'],[header,'!interfaceItemHidden(config, "header-" + id, "desktop")']]);
const sidebarSurface = rule("sidebar-surface", "في المكتبة الجانبية عند ظهورها حسب حجم الشاشة وحالة فتحها", "In the sidebar library when visible for the viewport and drawer state", "In der Seitenbibliothek bei sichtbarer Bibliothek entsprechend Bildschirmbreite und Öffnungszustand", [[sidebar,'sidebar ? "mobile-open " : ""']]);
const sidebarUser = rule("sidebar-signed-in", "المكتبة ظاهرة والمستخدم مسجل الدخول", "Sidebar shown and user signed in", "Seitenleiste sichtbar und Benutzer angemeldet", [[sidebar,"user"]]);
const sidebarGuest = rule("sidebar-guest", "المكتبة ظاهرة والمستخدم غير مسجل الدخول", "Sidebar shown and user not signed in", "Seitenleiste sichtbar und Benutzer nicht angemeldet", [[sidebar,"user"]]);
const folderView = rule("sidebar-folder-view", "المكتبة ظاهرة وتجميع المجلدات أو الشريط المطوي للشاشة الكبيرة", "Sidebar shown in folder grouping or compact desktop mode", "Seitenleiste sichtbar in Ordnergruppierung oder kompakter Desktopansicht", [[sidebar,'libraryView === "folders" || compact']]);
const sidebarList = rule("sidebar-library-list", "المكتبة ظاهرة؛ العرض الكامل أو فئات المكتبة المطوية، والمجلدات مفتوحة عند عرض المجلدات", "Sidebar shown; full library or compact groups, with folder root open in folder mode", "Seitenleiste sichtbar; vollständige Bibliothek oder kompakte Gruppen mit geöffnetem Ordnerstamm", [[sidebar,'compact || (libraryView === "folders" && !libraryRootOpen)'],[sidebar,"compact && <CompactLibrary onOpenSystemTree={stemNavigation} activeSystemTree={activeSystemTree} />"]]);
const smartProtect = rule("account-guard", "يمكن الضغط؛ العملية تتحقق من تسجيل الدخول وصلاحية الحساب", "Clickable; operation checks sign-in and account eligibility", "Anklickbar; Aktion prüft Anmeldung und Kontoberechtigung", [[sidebar,"if (!protect()) return;"]]);
const viewTabs = rule("configured-view-tab", "شريط العرض ظاهر والطريقة موجودة في إعداداته", "View bar shown and view included in configuration", "Ansichtsleiste sichtbar und Ansicht konfiguriert", [[tabs,"config.viewTabs.map"]]);
const externalViews = rule("configured-view-tab-history", "شريط العرض ظاهر والطريقة مضبوطة؛ لا تعرض هذه الأيقونة في شريط سجل التعديل المصغّر", "View bar shown and configured; hidden from compact history bar", "Ansichtsleiste sichtbar und konfiguriert; in kompakter Verlaufsleiste ausgeblendet", [[tabs,'showHistory && (id === "grid" || id === "slides")']]);
const selectionVisible = rule("selection-visible", "في أدوات التحديد، عند ملء الشاشة أو السماح بالتعديل دون التحرير المباشر", "In selection tools, in fullscreen or editing allowed outside direct entry", "In Auswahlwerkzeugen bei Vollbild oder Bearbeitungsrecht außerhalb Direkteingabe", [[canvas,'part !== "view" && (fullscreen || selectionEnabled)'],[canvas,'canEdit && !entry?.active && part !== "view"']]);
const selectionEnabled = rule("selection-enabled", "التعديل مسموح ولا يوجد تعديل مباشر وتوجد عقد قابلة للتحديد", "Editing permitted, no direct entry and selectable nodes exist", "Bearbeitung erlaubt, keine Direkteingabe und auswählbare Knoten vorhanden", [[canvas,"!selectionEnabled || !available.length"]]);
const profileTool = (id: string, ar: string, en: string, de: string, evidence: Evidence) =>
  rule("toolbar-profile-"+id, ar, en, de, [[toolbar,'placedUtilities(config, size, "primary", true).filter(shows)'],[toolbar,'placedUtilities(config, size, "secondary", true).filter(shows)'],...evidence]);
const favoritesVisible = profileTool("favorites","شجرة مفتوحة والمفضلة مفعلة في النمط والموضع وغير مخفية","Open tree; favorites allowed in profile and layout, not hidden","Baum geöffnet; Favoriten im Profil und Layout erlaubt, nicht ausgeblendet",[[toolbar,'tree && shows("favorites")']]);
const favoritesEnabled = rule("favorites-ready","انتهى تحميل المفضلة","Favorites have loaded","Favoriten sind geladen",[[favorites,"!favoritesReady"],[full,"!favoritesReady"]]);
const translationVisible = profileTool("translation","نمط الواجهة يسمح بمراجعة الترجمة وخارج العرض الإداري للقراءة فقط","Profile allows translation review outside read-only system view","Profil erlaubt Übersetzungsprüfung außerhalb schreibgeschützter Systemansicht",[[toolbar,'!readOnlySystem && shows("translation")'],[audit,"if (!audit) return null;"]]);
const savedViewsVisible = profileTool("saved-views","طرق العرض المحفوظة مفعلة في النمط والموضع وغير مخفية","Saved views allowed in profile and layout, not hidden","Gespeicherte Ansichten im Profil und Layout erlaubt, nicht ausgeblendet",[[toolbar,'shows("savedViews")']]);
const resultsVisible = profileTool("results","شجرة مفتوحة من نوع الاختبارات أو المهام والنتائج مفعلة في النمط والموضع","Open quiz/task tree; results allowed in profile and layout","Geöffneter Test-/Aufgabenbaum; Ergebnisse im Profil und Layout erlaubt",[[toolbar,'tree && shows("results")'],[progress,"!state || (!state.quiz && !state.tasks)"]]);
const examVisible = rule("toolbar-exam","شجرة اختبار مفتوحة وأداة النتائج ظاهرة","Open quiz tree and results tool shown","Geöffneter Testbaum und Ergebniswerkzeug sichtbar",[[progress,"!onClose && state.quiz"],[toolbar,'tree && shows("results")']]);
const shortcutVisible = rule("shortcut-display-visible","شريط العرض ظاهر والنمط يسمح بالاختصارات والشجرة تدعم عرضها","View bar shown; profile allows shortcuts and tree supports display modes","Ansichtsleiste sichtbar; Profil erlaubt Verknüpfungen und Baum unterstützt Darstellungsmodi",[[toolbar,'shows("shortcuts") && canToggleNodeShortcuts']]);
const directVisible = rule("direct-entry-visible","أدوات العرض ظاهرة؛ التحرير المباشر متاح، أو في ملء الشاشة يبقى الزر ظاهرًا","View tools shown; direct entry available, or kept visible in fullscreen","Ansichtswerkzeuge sichtbar; Direkteingabe verfügbar oder im Vollbild sichtbar gehalten",[[direct,"!keepVisible && !editor?.available"],[canvas,'<DirectEntryToggle keepVisible={fullscreen} />']]);
const directEnabled = rule("direct-entry-enabled","شجرة قابلة للتعديل ليست مكتبة إدارية وعرض شجري أو جدولي، دون انشغال أو قرار مستويات","Editable non-meta tree in outline/table, not busy or deciding levels","Bearbeitbarer Nicht-Metabaum in Baum-/Tabellenansicht, nicht beschäftigt oder bei Ebenenentscheidung",[[direct,'!!tree && canEdit && !isMetaTree(tree) && (view === "table" || view === "tree")'],[direct,"!editor?.available || !!editor.busy || editor.decidingGaps"]]);
const formatVisible = rule("view-format-visible","أدوات العرض ظاهرة وإعداد التنسيق مفعّل في نمط الواجهة","View tools shown and formatting enabled in interface profile","Ansichtswerkzeuge sichtbar und Formatierung im Oberflächenprofil aktiviert",[[canvas,'showViewTools && shows("formatting")']]);
const fullscreenAction = rule("fullscreen-more-open","قائمة العمليات الإضافية في وضع ملء الشاشة مفتوحة","Fullscreen more-actions popover open","Weitere Aktionen im Vollbild geöffnet",[[full,'screen === "actions"'],[full,"open"]]);
const fullRule = (key:string, ar:string,en:string,de:string,expression:string)=>
  rule("fullscreen-"+key, "قائمة ملء الشاشة مفتوحة؛ "+ar,"Fullscreen actions open; "+en,"Vollbildaktionen geöffnet; "+de,[[full,'screen === "actions"'],[full,expression]]);
const fullSaved=fullRule("saved","طرق العرض المحفوظة مفعلة","saved views enabled","gespeicherte Ansichten aktiviert",'shows("savedViews")');
const fullFav=fullRule("fav","المفضلة مفعلة","favorites enabled","Favoriten aktiviert",'shows("favorites")');
const fullTranslation=fullRule("translation","مراجعة الترجمة مفعلة ومتاحة","translation review enabled and available","Übersetzungsprüfung aktiviert und verfügbar",'shows("translation") && audit');
const fullResults=fullRule("results","النتائج مفعلة وشجرة مهام أو اختبار","results enabled and a task or quiz tree","Ergebnisse aktiviert und Aufgaben- oder Testbaum",'shows("results") && (quiz || nodeType?.tasks)');
const fullExam=fullRule("exam","النتائج مفعلة وشجرة اختبار","results enabled and quiz tree","Ergebnisse aktiviert und Testbaum",'shows("results") && quiz');
const fullShortcuts=fullRule("shortcuts","الاختصارات مفعلة ومدعومة","shortcuts enabled and supported","Verknüpfungen aktiviert und unterstützt",'shows("shortcuts") && canToggleNodeShortcuts');
const fullAdd=fullRule("add","التعديل مسموح","editing permitted","Bearbeiten erlaubt","canEdit");
const fullSave=fullRule("save","التعديل مسموح أو يوجد سجل ترتيب","editing permitted or layout history exists","Bearbeiten erlaubt oder Layoutverlauf vorhanden","canEdit || layoutHistory");
const fullHistory=fullRule("history","سجل التراجع والتقدم غير مخفي","undo/redo history not hidden","Rückgängig-/Wiederholungsverlauf nicht ausgeblendet","!hideHistory");

const treeOps = rule("tree-ops-dialog","مربع عمليات الشجرة مفتوح وتوجد شجرة","Tree operations dialog open with a tree","Baumaktionsdialog mit Baum geöffnet",[[ops,'modal === "treeOps"']]);
const owner = rule("tree-ops-owner","مربع عمليات الشجرة مفتوح والشجرة مملوكة وليست مكتبة إدارية","Tree operations open; owned non-meta tree","Baumaktionen geöffnet; eigener Nicht-Metabaum",[[ops,"owned && !meta"]]);
const normalTree=rule("non-meta-tree","ليست شجرة المكتبة الإدارية","Not the advanced library tree","Nicht der erweiterte Bibliotheksbaum",[[ops,"disabled={meta}"]]);
const treeOpsOwnerEnabled=rule("tree-ops-owner-enabled","الشجرة مملوكة للمستخدم","Tree owned by user","Baum gehört dem Benutzer",[[ops,"disabled={!owned}"]]);
const pasteVisible=rule("tree-ops-paste","مربع عمليات الشجرة مفتوح والتعديل مسموح وتوجد حافظة","Tree operations open; editing permitted and clipboard available","Baumaktionen geöffnet; Bearbeitung erlaubt und Zwischenablage vorhanden",[[ops,"canEdit && clipboard"]]);
const transferVisible=rule("tree-ops-transfer","مربع عمليات الشجرة مفتوح ونقل البيانات مفعّل في النمط","Tree operations open; transfer allowed in profile","Baumaktionen geöffnet; Transfer im Profil erlaubt",[[ops,'shows("transfer")']]);
const activityVisible=rule("tree-ops-activity","مربع عمليات الشجرة مفتوح وشجرة مملوكة محفوظة غير إدارية","Tree operations open; owned saved non-meta tree","Baumaktionen geöffnet; eigener gespeicherter Nicht-Metabaum",[[ops,"owned && !!tree.version && !meta"]]);
const permissionsVisible=rule("tree-ops-permissions","مربع عمليات الشجرة مفتوح والمستخدم مسجل ولم يُطلب تغيير كلمة المرور والشجرة ليست إدارية","Tree operations open; signed in, no forced password change, non-meta tree","Baumaktionen geöffnet; angemeldet, kein erzwungener Passwortwechsel, Nicht-Metabaum",[[ops,"user && !user.must_change && !meta"]]);
const schemaVisible=rule("tree-ops-schema","العمليات المتقدمة مفتوحة والمخطط مسموح في نمط الواجهة","Advanced operations expanded and schema allowed in profile","Erweiterte Aktionen geöffnet und Schema im Profil erlaubt",[[ops,'shows("schema")']]);
const schemaEditVisible=rule("tree-ops-schema-edit","العمليات المتقدمة مفتوحة والمخطط مفعّل والتعديل مسموح والشجرة ليست إدارية","Advanced operations expanded; schema and editing allowed, non-meta tree","Erweiterte Aktionen geöffnet; Schema und Bearbeiten erlaubt, Nicht-Metabaum",[[ops,'shows("schema")'],[ops,"canEdit && !meta"]]);
const assistantVisible=rule("tree-ops-assistant","العمليات المتقدمة مفتوحة والمساعد مفعّل والشجرة مملوكة وغير إدارية","Advanced operations expanded; assistant allowed, owned non-meta tree","Erweiterte Aktionen geöffnet; Assistent erlaubt, eigener Nicht-Metabaum",[[ops,'shows("assistant") && owned && !meta']]);
const pubActivate=rule("publication-enabled","للمستخدم غير المدير: لا يوجد طلب نشر معلق؛ المدير/إلغاء النشر غير معطلين بهذا الشرط","For non-admin publish requests: no pending request; admin/unpublish not disabled by this rule","Bei Veröffentlichungsantrag ohne Administratorrecht: kein offener Antrag; Administrator/Privatstellen nicht dadurch deaktiviert",[[ops,"disabled={!!tree.pending}"]]);
const settingOpen=rule("settings-dialog-open","الإعدادات مفتوحة","Settings dialog open","Einstellungsdialog geöffnet",[["src/workspace/components/WorkspaceScreen.tsx",'modal === "settings"']]);
const settingUser=rule("settings-signed-in","الإعدادات مفتوحة والمستخدم مسجل الدخول","Settings open and user signed in","Einstellungen geöffnet und Benutzer angemeldet",[[settings,"user"]]);
const settingsAdmin=rule("settings-admin","الإعدادات المتقدمة مفتوحة والمستخدم مدير والإدارة مفعلة","Advanced settings open, admin and administration enabled","Erweiterte Einstellungen geöffnet, Administrator und Verwaltung aktiviert",[[settings,'user?.role === "admin" && shows("administration")']]);
const settingsUsers=rule("settings-admin-users","الإعدادات المتقدمة مفتوحة والمدير مخول ولم يُطلب تغيير كلمة المرور","Advanced settings open; admin allowed and no forced password change","Erweiterte Einstellungen geöffnet; Administrator berechtigt, kein erzwungener Passwortwechsel",[[settings,'user?.role === "admin" && shows("administration")'],[settings,"!user.must_change"]]);
const settingsSchema=rule("settings-schema","الإعدادات المتقدمة مفتوحة والمخطط مفعّل","Advanced settings open and schema enabled","Erweiterte Einstellungen geöffnet und Schema aktiviert",[[settings,'shows("schema")']]);
const settingsManage=rule("settings-management","الإعدادات المتقدمة مفتوحة والإدارة مفعلة","Advanced settings open and administration enabled","Erweiterte Einstellungen geöffnet und Verwaltung aktiviert",[[settings,'shows("administration")']]);
const trainingVisible=rule("settings-training","الإعدادات مفتوحة ومسار التدريب متاح","Settings open and training route available","Einstellungen geöffnet und Trainingsroute verfügbar",[[settings,"onTraining"]]);
const local: Record<string, Conditions> = {};
function add(ids: string[], visibility: InterfaceCondition, activation: InterfaceCondition) {
  for (const id of ids) local[id] = [visibility, activation];
}
add(["header-locale"],appHeader,idle);
add(["header-theme"],appHeader,none);
add(["header-help"],helpHeader,none);
add(["header-home"],appHeader,idle);
add(["interface-sidebar","sidebar-home","sidebar-settings","sidebar-library"],sidebarSurface,none);
add(["sidebar-library-list"],sidebarList,na);
const stemSidebarVisible = rule("sidebar-origin-visible",
  "عرض المكتبة حسب النوع أو الشريط المطوي، مع تفعيل الإدارة في نمط الواجهة",
  "Library grouped by type or folded sidebar with administration enabled in the interface profile",
  "Bibliothek nach Typ oder eingeklappte Seitenleiste bei aktivierter Verwaltung im Oberflächenprofil",
  [[sidebar,'shows("administration") ? onOpenSystemTree : undefined'],["src/features/library/hooks/useLibraryCatalogGroups.ts",'view === "type" && includeStemTrees']]);
add(["sidebar-origin-trees"],stemSidebarVisible,na);
add(systemTreeOptions.map(({id})=>"sidebar-origin-"+id),stemSidebarVisible,rule("sidebar-origin-idle",
  "لا توجد عملية جارية","No operation running","Kein laufender Vorgang",
  [["src/features/library/components/LibrarySystemTrees.tsx","disabled={busy}"]]));

add(["sidebar-account","sidebar-logout"],sidebarUser,none);
add(["sidebar-login"],sidebarGuest,none);
add(["sidebar-new-tree"],sidebarSurface,smartProtect);
add(["sidebar-new-folder"],folderView,rule("new-folder-account-guard","يمكن الضغط؛ يتحقق إنشاء المجلد من صلاحية الحساب","Clickable; folder creation checks account eligibility","Anklickbar; Ordnererstellung prüft Kontoberechtigung",[["src/features/library/useWorkspaceLibrary.ts","if (!protect()) return;"]]));
add(["toolbar-add"],editableBar,canAdd);
add(["toolbar-save"],saveBar,canSave);
add(["toolbar-undo"],treeBar,canUndo);
add(["toolbar-redo"],treeBar,canRedo);
add(["toolbar-tree-operations"],rule("toolbar-tree-ops","شجرة عادية مفتوحة ولا يوجد سجل ترتيب الواجهة","Ordinary tree open and no layout history","Normaler Baum geöffnet und kein Layoutverlauf",[[treeActions,"layoutHistory"],[treeActions,"!readOnlySystem"]]),idle);
add(["toolbar-tree","toolbar-table"],viewTabs,none);
add(["toolbar-grid","toolbar-slides"],externalViews,none);
add(["toolbar-selectAll"],selectionVisible,selectionEnabled);
add(["utility-favorites"],favoritesVisible,favoritesEnabled);
add(["utility-savedViews"],savedViewsVisible,none);
add(["utility-translation"],translationVisible,none);
add(["utility-results"],resultsVisible,none);
add(["operation-quiz-exam"],examVisible,none);
add(["interface-shortcut-visibility"],shortcutVisible,none);
add(["interface-direct-entry"],directVisible,directEnabled);
add(["operation-view-format"],formatVisible,none);
add(["fullscreen-filters"],fullscreenAction,none);
add(["fullscreen-saved-views"],fullSaved,none);
add(["fullscreen-favorites"],fullFav,favoritesEnabled);
add(["fullscreen-translation"],fullTranslation,none);
add(["fullscreen-results"],fullResults,none);
add(["fullscreen-exam"],fullExam,none);
add(["fullscreen-shortcuts"],fullShortcuts,none);
add(["fullscreen-add"],fullAdd,canAdd);
add(["fullscreen-save"],fullSave,canSave);
add(["fullscreen-undo"],fullHistory,canUndo);
add(["fullscreen-redo"],fullHistory,canRedo);
add(["tree-actions-rename","tree-actions-delete"],owner,none);
add(["tree-actions-archive"],owner,idle);
add(["tree-actions-copy","tree-actions-filtered-copy"],treeOps,normalTree);
add(["tree-actions-paste"],pasteVisible,none);
add(["tree-actions-import"],transferVisible,treeOpsOwnerEnabled);
add(["tree-actions-export"],transferVisible,none);
add(["tree-actions-activity"],activityVisible,none);
add(["tree-actions-permissions"],permissionsVisible,none);
add(["tree-actions-properties"],schemaVisible,none);
add(["header-system-properties"],rule("system-properties-visible","شجرة أصول أو شجرة المكتبة مفتوحة خارج شجرة الخصائص","Origin or library tree open outside its property workspace","Stammbaum oder Bibliotheksbaum außerhalb seines Eigenschaftsarbeitsbereichs geöffnet",[[treeActions,"advanced && !propertySource && openPropertyTree"]]),idle);
const propertySourceVisible = rule("property-source-visible","شجرة الخصائص مفتوحة","Property tree open","Eigenschaftsbaum geöffnet",[["src/workspace/components/WorkspaceHeader.tsx","propertySource"]]);
add(["header-property-source","tree-actions-property-return","fullscreen-property-source"],propertySourceVisible,none);
add(["tree-actions-levels","tree-actions-relations"],schemaEditVisible,none);
add(["tree-actions-assistant"],assistantVisible,none);
add(["tree-actions-publication"],owner,pubActivate);
add(["tree-actions-restore-defaults"],treeOps,idle);
add(["settings-interface-mode","settings-grouping","operation-language-packs"],settingOpen,none);
add(["settings-account","settings-logout","operation-archived-trees"],settingUser,none);
add(["settings-training"],trainingVisible,none);
add(["settings-publication","settings-backups"],settingsAdmin,none);
add(["settings-users"],settingsUsers,none);
add(["operation-tree-types"],settingsSchema,rule("types-account-guard","يمكن الضغط؛ يتحقق فتح إدارة الأنواع من صلاحية الحساب","Clickable; opening type management checks account eligibility","Anklickbar; Öffnen der Typverwaltung prüft Kontoberechtigung",[[settings,'if (protect()) openChildModal("types");']]));
add(["operation-system-trees"],settingsManage,none);
const searchBar=rule("toolbar-search-visible","شريط البحث في مساحة العمل ظاهر حسب توزيع الشاشة","Workspace search bar shown according to screen layout","Arbeitsbereichsuche entsprechend Bildschirmaufteilung sichtbar",[[toolbar,"<SearchControl />"],[toolbar,"!desktop && <SearchControl />"]]);
add(["toolbar-search","interface-filter-options"],searchBar,none);
const infoButton=rule("dialog-header-control","مربع الحوار الأب مفتوح وزر المعلومات موجود في الرأس","Parent dialog open and information button in header","Übergeordneter Dialog geöffnet und Informationsschaltfläche in Kopfzeile",[["src/workspace/components/WorkspaceScreen.tsx","<TreeCreationInfo />"],["src/features/export/components/TransferInfo.tsx","dialog.current?.showModal()"]]);
add(["operation-tree-creation-info","operation-import-info","operation-export-info"],infoButton,none);
add(["operation-full-details"],rule("node-details-visible","عقدة حالية أو عنصر يعرض تفاصيله في مساحة العمل","Current node or item with details available in workspace","Aktueller Knoten oder Element mit Details im Arbeitsbereich",[["src/features/tree-editor/components/TreeCanvas.tsx","openNodeDetails"]]),none);
add(["interface-fullscreen"],rule("fullscreen-view-open","مساحة عرض الشجرة متاحة","Tree view area available","Baumansicht verfügbar",[["src/workspace/components/WorkspaceContent.tsx","<WorkspaceToolbar desktop={desktop} fullscreenControl={control} />"],["src/features/tree-editor/components/TreeFullscreen.tsx","toggleFullscreen"]]),none);
const nodeActions="src/features/tree-editor/components/node-actions/NodeActions.tsx";
const systemWorkspace="src/features/app-management/SystemTreeWorkspace.tsx";
const nodeOps="src/features/tree-editor/components/node-actions/NodeOperations.tsx";
const importDialog="src/features/import/components/ImportDialog.tsx";
const authDialog="src/features/accounts/components/AuthenticationDialog.tsx";
add(["toolbar-nodeMenu"],rule("node-actions-visible","عند عرض عمليات العقدة في العارض","When node action controls are shown in the view","Wenn Knotenaktionssteuerungen in der Ansicht sichtbar sind",[[nodeActions,"messages.nodeOperations"]]),
  rule("node-action-target","توجد عقدة للعملية","A node exists for the action","Ein Knoten für die Aktion ist vorhanden",[[nodeActions,"!n"]]));
add(["operation-node-edit"],rule("node-edit-visible","عمليات العقدة مفتوحة والتعديل مسموح باستثناء عنصر مكتبة مشترك","Node operations open and editable, except shared library item","Knotenaktionen geöffnet und bearbeitbar, außer freigegebenem Bibliothekselement",[[nodeOps,'canEdit && !(isMetaTree(tree) && node.id.startsWith("shared:"))']]),none);
add(["interface-capability-filter"],rule("capability-filter-interface","شجرة الواجهات الإدارية مفتوحة","Advanced Interface Tree open","Erweiterter Oberflächenbaum geöffnet",[[systemWorkspace,"interfaceMode"],[systemWorkspace,"setCapabilityFilterOpen(true)"]]),none);
add(["operation-edit-shortcut"],rule("system-shortcut-edit-visible","عنصر إداري مرتبط بإعداد أو اختصار قابل للتعديل","Administrative item linked to editable setting or shortcut","Verwaltungselement mit bearbeitbarer Einstellung oder Tastenkürzel",[[systemWorkspace,"entry?.binding || entry?.shortcutCommand"]]),none);
const nonZip=rule("import-nonzip","مربع الاستيراد مفتوح ونوع الملف ليس ZIP","Import dialog open and format not ZIP","Importdialog geöffnet und Format nicht ZIP",[[importDialog,'modal === "import"'],[importDialog,'importFormat !== "zip"']]);
add(["operation-import-languages"],nonZip,rule("import-language-idle","لا توجد عملية استيراد جارية","No import running","Kein laufender Import",[["src/features/import/components/ImportLanguagesDialog.tsx","disabled={busy}"]]));
add(["operation-import-preview"],nonZip,rule("import-text-ready","في معاينة النص اليدوي: نص غير فارغ ولا توجد عملية جارية","For manual text preview: nonempty text and no operation running","Bei manueller Textvorschau: nichtleerer Text und kein laufender Vorgang",[[importDialog,"busy || !importText.trim()"]]));
add(["operation-community"],rule("account-community-visible","مربع إعدادات الحساب مفتوح والمستخدم مسجل الدخول","Account settings dialog open and user signed in","Kontoeinstellungen geöffnet und Benutzer angemeldet",[["src/features/accounts/components/AccountDialog.tsx",'modal === "account"'],["src/features/accounts/components/ProfileCommunitySettings.tsx",'openChildModal("community")']]),none);
add(["operation-recovery"],rule("auth-recovery-visible","مربع المصادقة مفتوح في وضع تسجيل الدخول","Authentication dialog open in sign-in mode","Authentifizierungsdialog im Anmeldemodus geöffnet",[[authDialog,'modal === "auth" && authMode === "login"']]),none);
add(["operation-register"],rule("auth-register-visible","مربع المصادقة مفتوح؛ زر تبديل الدخول والتسجيل","Authentication dialog open; switch between sign-in and registration","Authentifizierungsdialog geöffnet; Umschalten zwischen Anmeldung und Registrierung",[[authDialog,'modal === "auth"'],[authDialog,'authMode === "login"']]),none);
add(["operation-drafts"],settingOpen,rule("drafts-device-idle","لا توجد عملية جارية","No operation running","Kein laufender Vorgang",[["src/features/preferences/components/PreferenceActions.tsx","disabled={busy}"]]));
add(["interface-table-value-order"],rule("fixed-value-order-visible","فلتر القيم الثابتة مفتوح والترتيب متاح","Fixed-value filter open and ordering available","Festwertfilter geöffnet und Sortierung verfügbar",[["src/features/tree-editor/components/toolbar/MultiSelectFilter.tsx","valueOrder && canOrder"]]),none);
add(["interface-table-sort-priorities"],rule("sort-priority-active","الجدول ظاهر والعمود مشارك في الفرز","Table shown and column has an active sort criterion","Tabelle sichtbar und Spalte mit aktivem Sortierkriterium",[["src/features/tree-editor/components/table/ColumnSortControl.tsx","priority >= 0"]]),none);
add(["archive-show-in-sidebar"],rule("archive-dialog-visible","مربع الأشجار المؤرشفة مفتوح","Archived trees dialog open","Dialog für archivierte Bäume geöffnet",[["src/features/library/components/ArchivedTreesDialog.tsx","checked={showArchived}"]]),none);
const adminList="src/features/accounts/components/AdminUsersList.tsx";
add(["operation-user-recovery"],rule("admin-recovery-visible","قائمة إدارة المستخدمين مفتوحة والحساب غير محمي وغير موقوف","User management list open; account not protected or suspended","Benutzerverwaltung geöffnet; Konto weder geschützt noch gesperrt",[[adminList,"if (account.protected) return null;"],[adminList,"!account.suspended"]]),rule("admin-recovery-idle","لا توجد عملية جارية","No operation running","Kein laufender Vorgang",[[adminList,"disabled={busy}"]]));
const folders="src/features/library/components/LibraryFolders.tsx";
add(["operation-folder-actions"],rule("folder-actions-visible","مجلد ظاهر وليس وضع التصفح فقط","Folder shown outside browse-only mode","Ordner sichtbar außerhalb reiner Durchsicht",[[folders,"!browse"]]),rule("folder-actions-idle","لا توجد عملية جارية","No operation running","Kein laufender Vorgang",[[folders,"disabled={busy}"]]));
add(["operation-reset-password"],rule("reset-link-present","رابط إعادة تعيين كلمة المرور يحتوي رمز إعادة التعيين؛ التحقق يتم عند استخدامه","Password reset URL contains a reset token; validity checked on use","Passwort-URL enthält Rücksetz-Token; Gültigkeit wird bei Nutzung geprüft",[["src/features/accounts/useWorkspaceAccount.ts",'params.has("reset")'],["src/features/accounts/useWorkspaceAccount.ts",'setModal("reset")']]),na);




export const interfaceConditions: Readonly<Record<string, Conditions>> = {
  ...local, ...desktopConditions, ...dialogConditions,
  "menu-file-save": [desktopConditions["menu-file-save"][0], canSave],
  "menu-edit-undo": [desktopConditions["menu-edit-undo"][0], canUndo],
  "menu-edit-redo": [desktopConditions["menu-edit-redo"][0], canRedo],
  "menu-edit-add": [desktopConditions["menu-edit-add"][0], canAdd],
};
export function interfaceConditionFor(node: Node): Conditions {
  return interfaceConditions[node.id] ??
    (node.levelId?.startsWith("dialog-") ? [opened,na] :
      node.levelId === "operation" ? [unknown,unknown] : [unknown,na]);
}
const visibilityLabels = { visible:m.conditionVisibilityVisible, hidden:m.conditionVisibilityHidden } as const;
const kindLabels = {
  permission:m.conditionKindPermission, account:m.conditionKindAccount,
  "tree-type":m.treeType, "tree-state":m.conditionKindTreeState,
  "view-layout":m.conditionKindViewLayout, selection:m.conditionKindSelection,
  "editing-busy":m.conditionKindEditingBusy, "profile-setting":m.conditionKindProfileSetting,
  context:m.conditionKindContext, "data-ready":m.conditionKindDataReady,
  validation:m.conditionKindValidation, history:m.conditionKindHistory,
  unverified:m.conditionKindUnverified, "no-separate-disable":m.conditionKindNoRule,
  "not-applicable":m.conditionKindNotApplicable,
} as const;
const kindMap: Readonly<Record<string, readonly InterfaceConditionKind[]>> = conditionKinds;
export type InterfaceConditionScope = "visibility" | "activation";
export type InterfaceConditionRule = {
  scope:InterfaceConditionScope;
  kinds:readonly InterfaceConditionKind[];
  condition:InterfaceCondition;
};
/** Each audited expression remains intact. Its categories are tied to the
 * explicit visibility or activation scope, rather than a combined value. */
export function interfaceConditionRule(node:Node,scope:InterfaceConditionScope):InterfaceConditionRule {
  const condition=interfaceConditionFor(node)[scope==="visibility"?0:1];
  return {scope,kinds:kindMap[condition.key]??["unverified"],condition};
}
function locale(language:string):"ar"|"de"|"en" {
  return language==="ar"||language==="de"?language:"en";
}
/** The old builder marker records explicit configuration hiding, not a live
 * state. Keep that information; otherwise classify a documented positive
 * visibility guard as visible when it holds. Never infer unaudited state. */
export function interfaceVisibilityClassification(node:Node):"visible"|"hidden"|"" {
  const marker=node.props.find(p=>p.id===interfaceVisibilityProperty)?.value;
  if(marker && marker!=="visible")return "hidden";
  const visibility=interfaceConditionRule(node,"visibility").condition;
  return visibility.evidence.length ? "visible" : "";
}
export function interfaceConditionColumnValues(node:Node,key:string,language:string):string[] {
  const id=key.slice(2);
  if(id===interfaceVisibilityProperty)return [interfaceVisibilityClassification(node)];
  const scope=id===visibilityKindProperty||id===visibilityDescriptionProperty?"visibility":
    id===activationKindProperty||id===activationDescriptionProperty?"activation":undefined;
  if(!scope)return [];
  const rule=interfaceConditionRule(node,scope);
  if(id===visibilityKindProperty||id===activationKindProperty)return [...rule.kinds];
  return [rule.condition[locale(language)]];
}
export function interfaceConditionCell(node:Node,key:string,language:string,t:Translate) {
  const values=interfaceConditionColumnValues(node,key,language);
  const id=key.slice(2);
  if(id===interfaceVisibilityProperty) {
    const value=values[0] as keyof typeof visibilityLabels|"";
    return value?t(visibilityLabels[value]):"";
  }
  if(id===visibilityKindProperty||id===activationKindProperty)
    return values.map(kind=>t(kindLabels[kind as InterfaceConditionKind])).join(" · ");
  return values[0]??"";
}
/** Read-only, virtual occurrence metadata, not content schema or persisted user data. */
export function addInterfaceConditions(tree: Tree, t: Translate): Tree {
  if (tree.id !== "system-interface") return tree;
  const columns = [
    { id:interfaceVisibilityProperty,name:t(m.interfaceConditionVisibility),labels:visibilityLabels },
    { id:visibilityKindProperty,name:t(m.interfaceVisibilityKind),labels:kindLabels },
    { id:visibilityDescriptionProperty,name:t(m.interfaceVisibilityDescription) },
    { id:activationKindProperty,name:t(m.interfaceActivationKind),labels:kindLabels },
    { id:activationDescriptionProperty,name:t(m.interfaceActivationDescription) },
  ];
  return {
    ...tree,
    propertyDefinitions:[
      ...(tree.propertyDefinitions??[]).filter(definition=>definition.id!==interfaceVisibilityProperty),
      ...columns.map(({id,name,labels})=>({id,name,type:labels?"select" as const:"multiline" as const,
        readOnly:true,children:[],
        options:labels?Object.keys(labels):[],
        dataTranslations:labels?Object.entries(labels).map(([source,label])=>({source,
          values:{ar:dictionary[label]?.ar??label,en:dictionary[label]?.en??label,de:dictionary[label]?.de??label}})):undefined,
      })),
    ],
    nodes:tree.nodes.map(node=>({
      ...node,props:[...node.props.filter(property=>property.id!==interfaceVisibilityProperty),
        ...columns.map(({id,name,labels})=>({
          id,name,value:interfaceConditionColumnValues(node,"p:"+id,"en").join(labels?",":""),
          // Generic details, cards and export use the same localized display
          // as the table; canonical select keys remain available to filters.
          translations:Object.fromEntries((["ar","en","de"] as const).map(language=>[
            language,interfaceConditionCell(node,"p:"+id,language,key=>dictionary[key]?.[language]??key),
          ])),
          children:[],
        }))]
    })),
  };
}
