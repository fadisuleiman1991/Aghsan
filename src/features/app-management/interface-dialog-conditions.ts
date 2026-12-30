import type { InterfaceCondition } from "./interface-conditions";

const editor = "src/features/tree-editor/components/";
const screen = "src/workspace/components/WorkspaceScreen.tsx";
const dialogs = "src/workspace/workspace-dialogs.ts";
const node = editor + "node-actions/NodeDialog.tsx";
const exam = editor + "toolbar/QuizExam.tsx";
const activity = editor + "tree-settings/TreeActivityDialog.tsx";
const picker = "src/features/app-management/SystemTreePicker.tsx";
const profile = "src/features/accounts/components/AccountProfile.tsx";
const account = "src/features/accounts/components/AccountDialog.tsx";
const backups = "src/features/backups/components/BackupsDialog.tsx";
const folder = "src/features/library/components/FolderOpsDialog.tsx";
const publication = "src/features/meta/components/ApprovalsDialog.tsx";
const drafts = "src/features/drafts/components/DraftsDialog.tsx";
const leave = editor + "tree-settings/LeaveTreeDialog.tsx";
const schema = "src/workspace/controller.tsx";
const permissions = "src/features/collaboration/components/TreePermissionsDialog.tsx";
const permissionGroups = "src/features/collaboration/components/PermissionGroupsPanel.tsx";
const progress = editor + "toolbar/TreeProgress.tsx";
type Evidence = InterfaceCondition["evidence"];
const rule = (key: string, ar: string, en: string, de: string, evidence: Evidence): InterfaceCondition =>
  ({ key: "dialog-" + key, ar, en, de, evidence });
const idle = (path: string, key: string) => rule("idle-" + key, "لا توجد عملية جارية", "No operation running", "Kein laufender Vorgang", [[path, "busy"]]);
const working = rule("permission-idle", "لا توجد عملية جارية على الصلاحيات", "No permission operation running", "Kein laufender Berechtigungsvorgang", [[permissions, "working"]]);
const none = rule("no-separate-disabled", "لا يوجد شرط تعطيل مستقل في العنصر", "No separate disable rule on the control", "Keine separate Deaktivierungsbedingung am Steuerelement", []);
const systemPicker = rule("system-picker", "مربع اختيار أشجار الأصول مفتوح", "Foundation tree picker dialog open", "Auswahldialog für Grundlagenbäume geöffnet", [[screen, 'modal === "appManagement"'], [picker, "group.items.map"]]);
const codePicker = rule("system-picker-code", "مربع اختيار أشجار الأصول مفتوح والحساب مدير فعّال", "Foundation tree picker open with an active administrator account", "Grundlagenbaumauswahl bei aktivem Administratorkonto geöffnet", [[screen, 'modal === "appManagement"'], [picker, "visibleSystemTreeOptions(canAccessCodeTree(user), !!user && !user.must_change)"]]);
const permissionPicker=rule("system-picker-permissions","مربع اختيار الأصول مفتوح وحساب مستخدم فعّال","Foundation tree picker open with an active user account","Grundlagenbaumauswahl bei aktivem Benutzerkonto geöffnet",codePicker.evidence);
const pickerEnabled = rule("system-choice", "لا يوجد شرط تعطيل مستقل لخيارات مربع الاختيار", "Picker choices have no separate disable rule", "Auswahlmöglichkeiten ohne eigene Deaktivierungsbedingung", [[picker, 'id === "library" ? onLibrary() : onOpen(id)']]);
const folderVisible = rule("folder-open", "مربع عمليات المجلد مفتوح والمجلد موجود", "Folder operations dialog open with an existing folder", "Ordneraktionsdialog mit vorhandenem Ordner geöffnet", [[folder, 'modal !== "folderOps" || !folder']]);
const draftVisible = rule("draft-owned", "مربع المسودات مفتوح والمسودة للمستخدم الحالي وضمن الشجرة المطلوبة إن حددت", "Draft dialog open, draft belongs to current user and matches requested tree if specified", "Entwurfsdialog geöffnet, Entwurf des aktuellen Nutzers und ggf. passender Baum", [[drafts, "d.owner === user?.id && (!draftTreeId || d.treeId === draftTreeId)"], [drafts, "regular.map(renderDraft)"]]);
const leaveVisible = rule("leave-open", "مربع خيارات التغييرات غير المحفوظة مفتوح", "Unsaved changes options dialog open", "Dialog für ungespeicherte Änderungen geöffnet", [[leave, "!leaveOpen"]]);
const leaveEnabled = rule("leave-idle", "لا توجد عملية خروج أو عملية أخرى جارية", "No leave or other operation in progress", "Kein laufender Wechsel oder anderer Vorgang", [[leave, "leaving || busy"]]);
const activityVisible = rule("activity-open", "سجل نشاط الشجرة مفتوح بحساب فعّال", "Tree activity log open with an active account", "Baumaktivitätsverlauf mit aktivem Konto geöffnet", [[dialogs, "!!user && !user.must_change"], [screen, '<TreeActivityDialog key={tree.id} />']]);
const activityEnabled = rule("activity-idle", "لا يوجد تحميل أو حذف جارٍ", "No loading or deletion in progress", "Kein laufender Ladevorgang oder Löschvorgang", [[activity, "busy || !!deleting"]]);
const photoVisible = rule("profile-remote", "مربع الحساب مفتوح وحساب المستخدم لا يطلب تغيير كلمة المرور وإعداداته غير معزولة", "Account dialog open; password change not required and settings not isolated", "Kontodialog geöffnet; kein erforderlicher Passwortwechsel und Einstellungen nicht isoliert", [[profile, 'modal !== "account" || !user'], [profile, "user.must_change || settings.isolated ? undefined : user.id"], [profile, "photoUserId"]]);
const approvalVisible = rule("publication-pending", "مربع طلبات النشر مفتوح وتوجد شجرة بطلب معلق", "Publication requests dialog open with a pending tree", "Veröffentlichungsanträge geöffnet, Baum mit offenem Antrag", [[publication, 'modal === "approvals"'], [publication, "trees.filter((t) => t.pending).length === 0"], [publication, "(t) => t.pending"]]);
const approvalReview = rule("permission-review", "مراجعة اقتراح تعديل مفتوحة والفروق متاحة", "An edit proposal review is open and differences available", "Änderungsvorschlag geöffnet und Unterschiede verfügbar", [[permissions, "review && changes"]]);
const backupVisible = rule("backup-admin", "مربع النسخ الاحتياطية مفتوح لحساب مدير", "Backup dialog open for an administrator", "Sicherungsdialog für Administratorkonto geöffnet", [[screen, 'modal === "backups" && dialog?.canRender'], [dialogs, 'user?.role === "admin"']]);

const types = "src/features/meta/components/TypesDialog.tsx";
export const dialogConditions = {
  "format-grid-export": [rule("grid-export-visible", "اختير تصدير العرض الشبكي الحالي من عمليات التصدير العامة", "Current grid view export selected from the global export actions", "Aktueller Rasteransichtsexport über die allgemeinen Exportaktionen gewählt", [[editor+"toolbar/DirectViewExportDialog.tsx",'mode==="grid"'],[editor+"toolbar/ViewFormatControl.tsx",'section==="export"&&current!=="table"']]), none],
  "schema-field-multiple":[
    rule("schema-multiple-visibility","خاصية تحمل قيمة وقابلة للتعديل","Editable value-bearing property","Bearbeitbare Eigenschaft mit Wert",[["src/features/tree-editor/property-management/PropertyNodeDialog.tsx","!heading"]]),
    rule("schema-multiple-activation","لا تستخدم حساباً تلقائياً أو القراءة فقط","Not computed or read-only","Nicht berechnet und nicht schreibgeschützt",[["src/features/tree-editor/property-management/PropertyNodeDialog.tsx",'check(propertyMeta.multiple, m.propertyMultipleValues, mode === "childrenSum" || mode === "expression" || get(propertyMeta.readonly) === "yes")']]),
  ],
  "node-multiple-add":[
    rule("node-multiple-editor","السماح بقيم متعددة للخاصية","Property allows multiple values","Eigenschaft erlaubt Mehrfachwerte",[[editor+"fields/properties.tsx","d.multiple"]]),
    rule("node-multiple-add-available","الخاصية قابلة للتعديل ولم تبلغ الحد الأقصى للقيم","Property editable and below value limit","Eigenschaft bearbeitbar und unter Wertgrenze",[[editor+"fields/TypedPropertyInput.tsx","disabled||rows.length>=maxPropertyValues"]]),
  ],
  "node-multiple-remove":[
    rule("node-multiple-row","خاصية متعددة القيم ولها سطر قيمة","Multiple-value property with a value row","Eigenschaft mit Mehrfachwerten und einer Wertzeile",[[editor+"fields/TypedPropertyInput.tsx","rows.map"]]),
    rule("node-multiple-remove-available","الخاصية قابلة للتعديل","Property editable","Eigenschaft bearbeitbar",[[editor+"fields/TypedPropertyInput.tsx","disabled={disabled}"]]),
  ],
  "interface-multi-sort-repeat":[
    rule("multi-sort-repeat-visibility","الفرز يعرض تكرار العقدة حسب قيم الخاصية","Sort displays a repeated node for property values","Sortierung zeigt Wiederholungen eines Knotens je Eigenschaftswert",[[editor+"MultiSortRepeat.tsx","(link?occurrence.otherRawValues??occurrence.otherValues:occurrence.otherValues).map"]]),
    none,
  ],  "interface-multi-sort-repeat-tree":[
    rule("multi-sort-repeat-visibility","الفرز يعرض تكرار العقدة حسب قيم الخاصية","Sort displays a repeated node for property values","Sortierung zeigt Wiederholungen eines Knotens je Eigenschaftswert",[[editor+"MultiSortRepeat.tsx","(link?occurrence.otherRawValues??occurrence.otherValues:occurrence.otherValues).map"]]),
    none,
  ],  "interface-multi-sort-repeat-grid":[
    rule("multi-sort-repeat-visibility","الفرز يعرض تكرار العقدة حسب قيم الخاصية","Sort displays a repeated node for property values","Sortierung zeigt Wiederholungen eines Knotens je Eigenschaftswert",[[editor+"MultiSortRepeat.tsx","(link?occurrence.otherRawValues??occurrence.otherValues:occurrence.otherValues).map"]]),
    none,
  ],  "interface-multi-sort-repeat-slides":[
    rule("multi-sort-repeat-visibility","الفرز يعرض تكرار العقدة حسب قيم الخاصية","Sort displays a repeated node for property values","Sortierung zeigt Wiederholungen eines Knotens je Eigenschaftswert",[[editor+"MultiSortRepeat.tsx","(link?occurrence.otherRawValues??occurrence.otherValues:occurrence.otherValues).map"]]),
    none,
  ],
  "settings-application-settings": [
    rule("app-settings-entry", "مربع الإعدادات مفتوح", "Settings dialog open", "Einstellungsdialog geöffnet", [[screen, 'modal === "settings"']]),
    rule("app-settings-entry-ready", "العملية غير مشغولة والإعدادات جاهزة", "Not busy and settings ready", "Nicht beschäftigt und Einstellungen bereit", [["src/features/preferences/components/PreferenceActions.tsx", "busy || !preferences.ready"]]),
  ],
  "operation-application-settings-import": [
    rule("app-settings-open", "مربع إعدادات التطبيق مفتوح", "Application settings dialog open", "Anwendungseinstellungsdialog geöffnet", [[screen, 'modal === "applicationSettings"']]),
    rule("app-settings-ready", "العملية غير مشغولة والإعدادات جاهزة", "Not busy and settings ready", "Nicht beschäftigt und Einstellungen bereit", [["src/features/preferences/components/ApplicationSettings.tsx","busy || !preferences.ready"]]),
  ],
  "operation-application-settings-export": [
    rule("app-settings-open", "مربع إعدادات التطبيق مفتوح", "Application settings dialog open", "Anwendungseinstellungsdialog geöffnet", [[screen, 'modal === "applicationSettings"']]),
    rule("app-settings-ready", "العملية غير مشغولة والإعدادات جاهزة", "Not busy and settings ready", "Nicht beschäftigt und Einstellungen bereit", [["src/features/preferences/components/ApplicationSettings.tsx","busy || !preferences.ready"]]),
  ],
  "operation-application-settings-restore": [
    rule("app-settings-open", "مربع إعدادات التطبيق مفتوح", "Application settings dialog open", "Anwendungseinstellungsdialog geöffnet", [[screen, 'modal === "applicationSettings"']]),
    rule("app-settings-ready", "العملية غير مشغولة والإعدادات جاهزة", "Not busy and settings ready", "Nicht beschäftigt und Einstellungen bereit", [["src/features/preferences/components/ApplicationSettings.tsx","busy || !preferences.ready"]]),
  ],
  "operation-application-settings-apply": [
    rule("app-settings-import-open", "مربع استيراد الإعدادات مفتوح", "Import settings dialog open", "Importdialog für Einstellungen geöffnet", [[screen, 'modal === "applicationSettingsImport"']]),
    rule("app-settings-import-ready", "الإعدادات جاهزة والملف صالح وطريقة الاستيراد محددة", "Settings ready, file valid, and import mode chosen", "Einstellungen bereit, Datei gültig und Importmodus gewählt", [["src/features/preferences/components/ApplicationSettings.tsx","disabled || !bundle || !mode"]]),
  ],
  "operation-regex-guide": [
    rule("regex-guide-visible", "المقارنة المختارة تعبير نمطي", "Regular expression comparison is selected", "Regulärer Ausdruck als Vergleich gewählt", [[editor+"table/ColumnFilterOptions.tsx",'rule.operator === "regex"']]), none,
  ],
  "type-property-values-list": [
    rule("type-property-values-visible", "خصائص النوع معروضة وتوجد قيم مسموحة", "Type properties displayed and allowed values exist", "Typeigenschaften angezeigt und erlaubte Werte vorhanden", [[types,"!values.length"],[types,"displayValues"]]),
    none,
  ],
  "type-icon-picker": [
    rule("type-icon-picker-visible", "مربع إدارة الأنواع مفتوح", "Manage types dialog open", "Typverwaltung geöffnet", [[types,'modal !== "types"'],[types,"typeIconChoices"]]),
    idle(types,"type-management"),
  ],
  "operation-type-delete": [
    rule("type-workspace-owned", "شجرة خصائص نوع مضاف ومملوك وقابل للتعديل", "Editable property workspace of an owned custom type", "Bearbeitbarer Eigenschaftsbaum eines eigenen benutzerdefinierten Typs", [[editor+"tree-settings/TreeOpsDialog.tsx","managedTypeId && owned && canEdit"]]),
    idle(editor+"tree-settings/TreeOpsDialog.tsx","type-workspace"),
  ],
  "operation-filter-choices": [
    rule("choice-filter-type", "الخاصية ذات قيم محددة أو قيم محددة ونص", "Field uses allowed values or allowed values and text", "Feld mit vorgegebenen Werten oder vorgegebenen Werten und Text", [[editor+"toolbar/FilterControl.tsx","isChoiceFilter(type)"]]), none,
  ],
  "filter-choice-other": [
    rule("choice-other", "النوع قيم محددة ونص وخيار القيم الأخرى يطابق بحث القائمة", "Allowed values and text type; Other values matches the list search", "Vorgegebene Werte und Text; Andere Werte passt zur Listensuche", [[editor+"toolbar/MultiSelectFilter.tsx","allowOther && matches(t(messages.filterOtherValues))"]]), none,
  ],
  "filter-choice-entered-text": [
    rule("choice-entered-text", "توجد قيم نصية مدخلة أو محددة سابقًا تطابق بحث القائمة", "Entered or previously selected text values match the list search", "Eingegebene oder zuvor gewählte Textwerte passen zur Listensuche", [[editor+"toolbar/MultiSelectFilter.tsx","!!shownFree.length"]]), none,
  ],
  "filter-choice-show-more": [
    rule("choice-show-more", "توجد قيم نصية مطابقة لم تظهر بعد", "Matching text values remain to be shown", "Weitere passende Textwerte sind noch nicht angezeigt", [[editor+"toolbar/MultiSelectFilter.tsx","shownFree.length<freeMatches.length"]]), none,
  ],
  "operation-type-properties": [
    rule("types-open", "مربع إدارة الأنواع مفتوح والنوع ظاهر", "Manage types dialog open and type is displayed", "Typverwaltung geöffnet und Typ angezeigt", [[types,'modal !== "types"'],[types,"types.map"]]),
    idle(types,"type-management"),
  ],
  "node-field-save": [
    rule("node-save-visible", "مربع العقدة مفتوح ومسودة عقدة موجودة", "Node dialog open with a node draft", "Knotendialog mit Knotenentwurf geöffnet", [[node, 'modal === "node" && draft']]),
    rule("node-save-enabled", "غير مشغول ولا يوجد خطأ في القيم الافتراضية", "Not busy and no default-value error", "Nicht beschäftigt und kein Standardwertfehler", [[node, "busy || !!defaultError"]]),
  ],
  "exam-plan-resume": [
    rule("exam-resume-visible", "امتحان سابق غير مكتمل، ليس في إعداد جديد، وأسئلته ما زالت قابلة للاسترجاع", "Previous unfinished exam, not in new setup, and questions can be restored", "Nicht abgeschlossene frühere Prüfung, keine neue Konfiguration und Fragen wiederherstellbar", [[exam, "draft && !newSetup"], [exam, "restored"]]), none,
  ],
  "exam-plan-start": [
    rule("exam-start-visible", "وصل الامتحان إلى شاشة الإعداد وتوجد أسئلة متاحة", "Exam setup is shown and questions are available", "Prüfungskonfiguration sichtbar und Fragen vorhanden", [[exam, "pool.length > 0"]]),
    rule("exam-start-enabled", "البيانات جاهزة وإعداد الامتحان صالح", "Data ready and exam configuration valid", "Daten bereit und Prüfungskonfiguration gültig", [[exam, "!ready || !valid"]]),
  ],
  "exam-plan-finish": [
    rule("exam-finish-visible", "امتحان جارٍ وكل الأسئلة مجاب عنها", "Exam in progress and every question answered", "Prüfung läuft und alle Fragen beantwortet", [[exam, "active && attempt"], [exam, "!!attempt && firstUnanswered === undefined"], [exam, "complete"]]),
    rule("exam-finish-enabled", "البيانات جاهزة", "Data ready", "Daten bereit", [[exam, "!ready"]]),
  ],
  "activity-field-delete": [
    rule("activity-entry-visible", "سجل النشاط مفتوح بحساب فعّال وتوجد سجلات معروضة", "Activity log open with active account and displayed entries", "Aktivitätsverlauf mit aktivem Konto und angezeigten Einträgen geöffnet", [...activityVisible.evidence, [activity, "!!page.entries.length"]]),
    activityEnabled,
  ],
  "activity-field-clear": [activityVisible, activityEnabled],
  "system-picker-library": [systemPicker, pickerEnabled],
  "system-picker-interface": [systemPicker, pickerEnabled],
  "system-picker-operations": [systemPicker, pickerEnabled],
  "system-picker-code": [codePicker, pickerEnabled],
  "system-picker-users": [codePicker, pickerEnabled],
  "system-picker-tests": [systemPicker, pickerEnabled],
  "system-picker-properties": [systemPicker, pickerEnabled],
  "system-picker-permissions": [permissionPicker, pickerEnabled],
  "account-profile-photo": [
    photoVisible, rule("photo-enabled", "إعدادات الحساب جاهزة، ولا توجد عملية جارية، وحالة الصورة محمّلة", "Account settings ready, no operation running, photo status loaded", "Kontoeinstellungen bereit, kein laufender Vorgang, Fotostatus geladen", [[profile, "!ready || busy"], [profile, "disabled || working || storedPhoto === null"]]),
  ],
  "account-password-change": [
    rule("password-change-visible", "مربع الحساب مفتوح والمستخدم مسجل", "Account dialog open and user signed in", "Kontodialog geöffnet und Nutzer angemeldet", [[account, 'modal === "account"'] ,[account, "user"]]), none,
  ],
  "account-profile-discovery": [
    photoVisible, rule("discovery-enabled", "إعدادات الحساب جاهزة، ولا توجد عملية جارية، وحالة الظهور محمّلة", "Account settings ready, no operation running, visibility status loaded", "Kontoeinstellungen bereit, kein laufender Vorgang, Sichtbarkeitsstatus geladen", [[profile, "!ready || busy"], [profile, "disabled || working || storedVisibility === null"]]),
  ],
  "backups-field-create": [backupVisible, idle(backups, "backups")],
  "backups-field-restore": [
    rule("backup-restore-visible", "مربع النسخ الاحتياطية للمدير مفتوح ونسخة مختارة", "Administrator backup dialog open with selected backup", "Administratordialog für Sicherungen mit ausgewählter Sicherung geöffnet", [...backupVisible.evidence, [backups, "backup"]]),
    rule("backup-restore-enabled", "لا توجد عملية جارية؛ المعاينة تتطلب شجرة مختارة، والاستعادة تتطلب حفظ التغييرات أولاً ثم التأكيد", "No operation running; preview requires a selected tree, restore requires saving changes and confirmation", "Kein laufender Vorgang; Vorschau erfordert Baumauswahl, Wiederherstellung Speichern und Bestätigung", [[backups, "busy || !treeId"], [backups, "preview"], [backups, "dirty"], [backups, 'confirmAction($tr(messages.createANewPrivateCopyOfThis), false, { submitLabel: $tr(messages.restoreAsAPrivateCopy), })']]),
  ],
  "folder-action-new": [folderVisible, idle(folder, "folder")],
  "folder-action-edit": [folderVisible, idle(folder, "folder")],
  "folder-action-delete": [folderVisible, idle(folder, "folder")],
  "publication-action-approve": [approvalVisible, none],
  "publication-action-reject": [approvalVisible, none],
  "draft-action-restore": [draftVisible, idle(drafts, "draft")],
  "draft-action-delete": [draftVisible, idle(drafts, "draft")],
  "draft-action-unavailable": [rule("draft-unavailable", "قائمة المسودات العامة مفتوحة وفيها مسودات لا يمكن التحقق من الشجرة الأصلية لها", "General drafts list contains drafts whose original tree could not be verified", "Allgemeine Entwurfsliste enthält Entwürfe mit nicht überprüfbarem ursprünglichem Baum", [[drafts, "!!unavailable.length"]]), none],
  "leave-action-save": [leaveVisible, leaveEnabled],
  "leave-action-draft": [
    rule("leave-draft-visible", "مربع خيارات التغييرات غير المحفوظة مفتوح والشجرة مملوكة للمستخدم", "Unsaved changes options dialog open and tree owned by user", "Dialog für ungespeicherte Änderungen geöffnet, eigener Baum", [...leaveVisible.evidence, [leave, "owned"]]), leaveEnabled,
  ],
  "leave-action-discard": [leaveVisible, leaveEnabled],
  "operation-schema-apply": [
    rule("schema-apply-visible", "شجرة الخصائص مفتوحة والتحرير مسموح", "Property tree open and editing permitted", "Eigenschaftsbaum geöffnet und Bearbeitung erlaubt", [[schema, "propertySource"], [schema, "!owned || !user"]]), idle(schema, "schema"),
  ],
  "operation-permissions-revoke": [
    rule("permission-revoke-visible", "مربع مستخدمي المجموعة مفتوح، والمستخدم مالك، ويوجد عضو في المجموعة", "Group users dialog open, user is owner, and a group member exists", "Gruppenbenutzerdialog geöffnet, Nutzer ist Eigentümer und ein Gruppenmitglied vorhanden", [[permissionGroups, "Boolean(detail?.group.own)"], [permissionGroups, "membersTarget===groupId"], [permissionGroups, "detail.group.id===membersTarget"], [permissionGroups, "(detail.members??[]).map"]]), rule("permission-idle", "لا توجد عملية جارية على الصلاحيات", "No permission operation running", "Kein laufender Berechtigungsvorgang", [[permissionGroups, "working"]]),
  ],
  "operation-permissions-approve": [
    approvalReview, rule("permission-approve-enabled", "لا توجد عملية جارية أو تغييرات غير محفوظة والإصدار الأساسي للاقتراح مطابق", "No operation or unsaved changes and proposal base revision matches", "Kein laufender Vorgang oder ungespeicherte Änderungen, Basisversion des Vorschlags stimmt überein", [[permissions, "working || dirty || review.summary.baseVersion !== tree.version"]]),
  ],
  "operation-permissions-reject": [approvalReview, working],
  "operation-reset-quiz": [
    rule("quiz-reset-visible", "مربع نتائج شجرة أسئلة مفتوح", "Quiz-tree results dialog open", "Ergebnisdialog des Fragenbaums geöffnet", [[progress, 'dialog === "confirm"'], [progress, "state.quiz"]]),
    rule("quiz-reset-enabled", "بيانات الاختبار جاهزة وتوجد إجابات لإعادة ضبطها", "Quiz data ready and answers exist to reset", "Testdaten bereit und Antworten zum Zurücksetzen vorhanden", [[progress, "!state.ready || !Object.keys(state.answers).length"]]),
  ],
} satisfies Record<string, readonly [InterfaceCondition, InterfaceCondition]>;
