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
const progress = editor + "toolbar/TreeProgress.tsx";
type Evidence = InterfaceCondition["evidence"];
const rule = (key: string, ar: string, en: string, de: string, evidence: Evidence): InterfaceCondition =>
  ({ key: "dialog-" + key, ar, en, de, evidence });
const idle = (path: string, key: string) => rule("idle-" + key, "لا توجد عملية جارية", "No operation running", "Kein laufender Vorgang", [[path, "busy"]]);
const working = rule("permission-idle", "لا توجد عملية جارية على الصلاحيات", "No permission operation running", "Kein laufender Berechtigungsvorgang", [[permissions, "working"]]);
const none = rule("no-separate-disabled", "لا يوجد شرط تعطيل مستقل في العنصر", "No separate disable rule on the control", "Keine separate Deaktivierungsbedingung am Steuerelement", []);
const systemPicker = rule("system-picker", "مربع اختيار أشجار الأصول مفتوح", "Origin tree picker dialog open", "Auswahldialog für Stammbäume geöffnet", [[screen, 'modal === "appManagement"'], [picker, "systemTreeOptions.map"]]);
const pickerEnabled = rule("system-choice", "لا يوجد شرط تعطيل مستقل لخيارات مربع الاختيار", "Picker choices have no separate disable rule", "Auswahlmöglichkeiten ohne eigene Deaktivierungsbedingung", [[picker, 'id === "library" ? onLibrary() : onOpen(id)']]);
const folderVisible = rule("folder-open", "مربع عمليات المجلد مفتوح والمجلد موجود", "Folder operations dialog open with an existing folder", "Ordneraktionsdialog mit vorhandenem Ordner geöffnet", [[folder, 'modal !== "folderOps" || !folder']]);
const draftVisible = rule("draft-owned", "مربع المسودات مفتوح والمسودة للمستخدم الحالي وضمن الشجرة المطلوبة إن حددت", "Draft dialog open, draft belongs to current user and matches requested tree if specified", "Entwurfsdialog geöffnet, Entwurf des aktuellen Nutzers und ggf. passender Baum", [[drafts, "d.owner === user?.id && (!draftTreeId || d.treeId === draftTreeId)"], [drafts, "draftItems.map"]]);
const leaveVisible = rule("leave-open", "مربع خيارات التغييرات غير المحفوظة مفتوح", "Unsaved changes options dialog open", "Dialog für ungespeicherte Änderungen geöffnet", [[leave, "!leaveOpen"]]);
const leaveEnabled = rule("leave-idle", "لا توجد عملية خروج أو عملية أخرى جارية", "No leave or other operation in progress", "Kein laufender Wechsel oder anderer Vorgang", [[leave, "leaving || busy"]]);
const activityVisible = rule("activity-open", "سجل نشاط الشجرة مفتوح بحساب فعّال", "Tree activity log open with an active account", "Baumaktivitätsverlauf mit aktivem Konto geöffnet", [[dialogs, "!!user && !user.must_change"], [screen, '<TreeActivityDialog key={tree.id} />']]);
const activityEnabled = rule("activity-idle", "لا يوجد تحميل أو حذف جارٍ", "No loading or deletion in progress", "Kein laufender Ladevorgang oder Löschvorgang", [[activity, "busy || !!deleting"]]);
const photoVisible = rule("profile-remote", "مربع الحساب مفتوح وحساب المستخدم لا يطلب تغيير كلمة المرور وإعداداته غير معزولة", "Account dialog open; password change not required and settings not isolated", "Kontodialog geöffnet; kein erforderlicher Passwortwechsel und Einstellungen nicht isoliert", [[profile, 'modal !== "account" || !user'], [profile, "user.must_change || settings.isolated ? undefined : user.id"], [profile, "photoUserId"]]);
const approvalVisible = rule("publication-pending", "مربع طلبات النشر مفتوح وتوجد شجرة بطلب معلق", "Publication requests dialog open with a pending tree", "Veröffentlichungsanträge geöffnet, Baum mit offenem Antrag", [[publication, 'modal === "approvals"'], [publication, "trees.filter((t) => t.pending).length === 0"], [publication, "(t) => t.pending"]]);
const approvalReview = rule("permission-review", "مراجعة اقتراح تعديل مفتوحة والفروق متاحة", "An edit proposal review is open and differences available", "Änderungsvorschlag geöffnet und Unterschiede verfügbar", [[permissions, "review && changes"]]);
const backupVisible = rule("backup-admin", "مربع النسخ الاحتياطية مفتوح لحساب مدير", "Backup dialog open for an administrator", "Sicherungsdialog für Administratorkonto geöffnet", [[screen, 'modal === "backups" && dialog?.canRender'], [dialogs, 'user?.role === "admin"']]);

export const dialogConditions = {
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
  "system-picker-code": [systemPicker, pickerEnabled],
  "system-picker-tests": [systemPicker, pickerEnabled],
  "system-picker-properties": [systemPicker, pickerEnabled],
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
  "leave-action-save": [leaveVisible, leaveEnabled],
  "leave-action-draft": [
    rule("leave-draft-visible", "مربع خيارات التغييرات غير المحفوظة مفتوح والشجرة مملوكة للمستخدم", "Unsaved changes options dialog open and tree owned by user", "Dialog für ungespeicherte Änderungen geöffnet, eigener Baum", [...leaveVisible.evidence, [leave, "owned"]]), leaveEnabled,
  ],
  "leave-action-discard": [leaveVisible, leaveEnabled],
  "operation-schema-apply": [
    rule("schema-apply-visible", "شجرة الخصائص مفتوحة والتحرير مسموح", "Property tree open and editing permitted", "Eigenschaftsbaum geöffnet und Bearbeitung erlaubt", [[schema, "propertySource"], [schema, "!owned || !user"]]), idle(schema, "schema"),
  ],
  "operation-permissions-revoke": [
    rule("permission-revoke-visible", "تفاصيل الصلاحيات متاحة، والمستخدم مالك، وليست مراجعة اقتراح، وتوجد صلاحية ممنوحة", "Permission details available, user is owner, not in proposal review, and a grant exists", "Berechtigungen verfügbar, Eigentümer, keine Vorschlagsprüfung und Freigabe vorhanden", [[permissions, 'detail && mine === "owner" && !review'], [permissions, "detail.grants.map"]]), working,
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
