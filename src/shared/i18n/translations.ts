// All authored website copy lives here. Keep each Arabic, English and German
// translation together under its stable key: custom language packs use that key.
//
// Topic paths have up to three levels: Area > Feature > Subtopic.
// Search for a path or a key. Areas can recur because declaration order is stable:
// pack templates use it, and matching Arabic phrases keep their original precedence.
//
// Quick index: UI / Workspace / Help / Training / Examples
//              Library / Editing / Schema / Views / Search
//              Languages / Files / Transfer / Storage
//              Account / Collaboration / Admin / System trees / Assistant
const availableCopy = { ar: "متاح", en: "Available", de: "Verfügbar" };
const automaticCopy = { ar: "تلقائي", en: "Automatic", de: "Automatisch" };

export const catalog = {
  // Schema > Property tree
  propertyViewTableVisible: {"ar": "الجدول: ظهور", "en": "Table: visible", "de": "Tabelle: sichtbar"},
  propertyViewTablePinned: {"ar": "الجدول: تثبيت", "en": "Table: pinned", "de": "Tabelle: fixiert"},
  propertyViewTableOrder: {"ar": "الجدول: ترتيب", "en": "Table: order", "de": "Tabelle: Reihenfolge"},
  propertyViewGridFront: {"ar": "الشبكي: الوجه الأمامي", "en": "Grid: front face", "de": "Raster: Vorderseite"},
  propertyViewGridFrontName: {"ar": "الشبكي الأمامي: اسم الخاصية", "en": "Grid front: property name", "de": "Raster vorne: Eigenschaftsname"},
  propertyViewGridFrontOrder: {"ar": "الشبكي الأمامي: ترتيب", "en": "Grid front: order", "de": "Raster vorne: Reihenfolge"},
  propertyViewGridBack: {"ar": "الشبكي: الوجه الخلفي", "en": "Grid: back face", "de": "Raster: Rückseite"},
  propertyViewGridBackName: {"ar": "الشبكي الخلفي: اسم الخاصية", "en": "Grid back: property name", "de": "Raster hinten: Eigenschaftsname"},
  propertyViewGridBackOrder: {"ar": "الشبكي الخلفي: ترتيب", "en": "Grid back: order", "de": "Raster hinten: Reihenfolge"},
  propertyViewSlidesFront: {"ar": "الشرائح: الوجه الأمامي", "en": "Slides: front face", "de": "Folien: Vorderseite"},
  propertyViewSlidesFrontName: {"ar": "الشرائح الأمامي: اسم الخاصية", "en": "Slides front: property name", "de": "Folien vorne: Eigenschaftsname"},
  propertyViewSlidesFrontOrder: {"ar": "الشرائح الأمامي: ترتيب", "en": "Slides front: order", "de": "Folien vorne: Reihenfolge"},
  propertyViewSlidesBack: {"ar": "الشرائح: الوجه الخلفي", "en": "Slides: back face", "de": "Folien: Rückseite"},
  propertyViewSlidesBackName: {"ar": "الشرائح الخلفي: اسم الخاصية", "en": "Slides back: property name", "de": "Folien hinten: Eigenschaftsname"},
  propertyViewSlidesBackOrder: {"ar": "الشرائح الخلفي: ترتيب", "en": "Slides back: order", "de": "Folien hinten: Reihenfolge"},
  propertyViewSettings: { ar: "إعدادات عرض الخاصية", en: "Property view settings", de: "Anzeigeeinstellungen der Eigenschaft" },
  propertyViewLocked: { ar: "إعدادات الوجه مرتبطة بعرض آخر أو وضع الاستديو مفعّل.", en: "The face uses another view's settings or Studio is enabled.", de: "Die Seite verwendet die Einstellungen einer anderen Ansicht oder Studio ist aktiv." },
  treeTypeProperties: { ar: "خصائص مرتبطة بالنوع", en: "Tree-type properties", de: "Eigenschaften des Baumtyps" },
  systemPropertiesOfProperties: { ar: "خصائص الخصائص", en: "Properties of properties", de: "Eigenschaften der Eigenschaften" },
  propertyTreeFixedRows: { ar: "العناوين والخصائص الأساسية ثابتة ولا يمكن تعديل تعريفها.", en: "Core headings and properties have fixed definitions.", de: "Überschriften und allgemeine Eigenschaften sind fest definiert." },
  propertyTreeOnlyDefinitions: { ar: "أضف الخصائص المخصصة ضمن صنف الخصائص المضافة أو ضمن خاصية أخرى.", en: "Add custom properties inside the custom group or another property.", de: "Füge eigene Eigenschaften in der Gruppe eigener Eigenschaften oder einer anderen Eigenschaft hinzu." },
  propertyTreeReturn: { ar: "العودة إلى الشجرة الأصلية", en: "Return to the original tree", de: "Zum ursprünglichen Baum zurück" },
  propertyTreeBack: { ar: "رجوع", en: "Back", de: "Zurück" },
  propertyTreeYes: { ar: "نعم", en: "Yes", de: "Ja" },
  propertyTreeNo: { ar: "لا", en: "No", de: "Nein" },
  propertyTreeTranslatable: { ar: "قابلة للترجمة", en: "Translatable", de: "Übersetzbar" },
  propertyTreeShowcase: { ar: "نظم خصائص شجرتك", en: "Organize your tree's properties", de: "Organisiere die Eigenschaften deines Baums" },
  stemTreeType: { ar: "الأصول", en: "Origins", de: "Stamm" },
  stemTreeShowcase: { ar: "نظم البيانات الأساسية", en: "Organize core data", de: "Organisiere Stammdaten" },
  // Library > Tree activity
  treeActivity: { ar: "سجل النشاط", en: "Activity log", de: "Aktivitätsverlauf" },
  treeActivityToday: { ar: "اليوم", en: "Today", de: "Heute" },
  treeActivityWeek: { ar: "آخر ٧ أيام", en: "Last 7 days", de: "Letzte 7 Tage" },
  treeActivityMonth: { ar: "آخر ٣٠ يومًا", en: "Last 30 days", de: "Letzte 30 Tage" },
  treeActivityEmpty: { ar: "لا نشاط في هذه الفترة.", en: "No activity in this period.", de: "Keine Aktivität in diesem Zeitraum." },
  treeActivitySaved: { ar: "حفظ تغييرات", en: "Saved changes", de: "Änderungen gespeichert" },
  treeActivitySharing: { ar: "تغيير المشاركة", en: "Changed sharing", de: "Freigabe geändert" },
  treeActivityPermission: { ar: "تغيير الصلاحيات", en: "Changed permissions", de: "Berechtigungen geändert" },
  treeActivityAdded: { ar: "إضافة: {0}", en: "Added: {0}", de: "Hinzugefügt: {0}" },
  treeActivityEdited: { ar: "تعديل: {0}", en: "Edited: {0}", de: "Bearbeitet: {0}" },
  treeActivityMoved: { ar: "نقل: {0}", en: "Moved: {0}", de: "Verschoben: {0}" },
  treeActivityRemoved: { ar: "حذف: {0}", en: "Removed: {0}", de: "Entfernt: {0}" },
  treeActivityMoreNodes: { ar: "و{0} غيرها", en: "and {0} more", de: "und {0} weitere" },
  treeActivityRetry: { ar: "إعادة المحاولة", en: "Try again", de: "Erneut versuchen" },
  treeActivityDelete: { ar: "حذف النشاط", en: "Delete activity entry", de: "Aktivität löschen" },
  treeActivityDeleteConfirm: {
    ar: "حذف هذا النشاط من السجل؟ لن تتغيّر الشجرة.",
    en: "Delete this activity entry? The tree will not change.",
    de: "Diesen Eintrag löschen? Der Baum bleibt unverändert.",
  },
  treeActivityClear: { ar: "تفريغ السجل", en: "Clear activity log", de: "Aktivitätsverlauf leeren" },
  treeActivityClearConfirm: {
    ar: "حذف كل نشاطات هذه الشجرة، بما فيها المخفية بالفلتر؟ لا يمكن التراجع عن ذلك، ولن تتغيّر الشجرة.",
    en: "Delete every activity entry for this tree, including entries hidden by the filter? This cannot be undone. The tree will not change.",
    de: "Alle Aktivitäten dieses Baums löschen, auch die vom Filter ausgeblendeten? Das lässt sich nicht rückgängig machen. Der Baum bleibt unverändert.",
  },
  treeActivityPeriod: { ar: "الفترة", en: "Time range", de: "Zeitraum" },
  dragColumnHeader: {
    ar: "رتّب عمود {0} بالسحب أو بأسهم اليمين واليسار",
    en: "Reorder {0}: drag or use the left and right arrow keys",
    de: "{0} verschieben: ziehen oder Pfeiltasten links und rechts verwenden",
  },
  // Editing > Direct entry
  directEntry: { ar: "التعديل المباشر", en: "Inline editing", de: "Direkt bearbeiten" },
  directEntryNodeName: { ar: "اسم العقدة", en: "Node name", de: "Knotenname" },
  sortColumnBy: {
    ar: "فرز حسب {0}",
    en: "Sort by {0}",
    de: "Nach {0} sortieren",
  },
  directEntryNameRequired: {
    ar: "أدخل اسمًا للعقدة قبل حفظها.",
    en: "Enter a node name before saving.",
    de: "Gib vor dem Speichern einen Knotennamen ein.",
  },
  directEntryCannotAdd: {
    ar: "لا يمكن إضافة عقدة في هذا المستوى.",
    en: "A node cannot be added at this level.",
    de: "Auf dieser Ebene kann kein Knoten hinzugefügt werden.",
  },
  directEntryRemoveOnly: {
    ar: "حذف العقدة مع الاحتفاظ بأبنائها",
    en: "Remove node and keep its children",
    de: "Knoten entfernen und Unterknoten behalten",
  },
  directEntryRemoveOnlyQuestion: {
    ar: "هل تريد حذف «{0}» فقط؟ ستبقى عقدها الفرعية بنفس الترتيب.",
    en: "Remove only “{0}”? Its descendants keep their order.",
    de: "Nur „{0}“ entfernen? Die Unterknoten behalten ihre Reihenfolge.",
  },
  directEntryRemoveOnlyQuestionWithShortcuts: {
    ar: "هل تريد حذف «{0}» فقط؟ تبقى عقدها الفرعية بنفس الترتيب، وتصبح اختصاراتها عقدًا مستقلة.",
    en: "Remove only “{0}”? Its descendants keep their order and its shortcuts become standalone nodes.",
    de: "Nur „{0}“ entfernen? Die Unterknoten behalten ihre Reihenfolge. Verknüpfungen werden eigenständige Knoten.",
  },
  directEntryRemoveStale: {
    ar: "تغيّرت الشجرة أثناء التأكيد. أعد محاولة الحذف.",
    en: "The tree changed while you were confirming. Try removing the node again.",
    de: "Der Baum wurde während der Bestätigung geändert. Versuche erneut, den Knoten zu entfernen.",
  },
  directEntryRemoveLevelConflict: {
    ar: "إغلاق الفراغ بهذه الإزاحة سينشئ ترتيب مستويات غير مسموح، مثل وضع صنف تحت عنصر.",
    en: "Closing the gap would create an invalid hierarchy, such as a category under an item.",
    de: "Das Schließen der Lücke würde eine unzulässige Hierarchie erzeugen, etwa eine Kategorie unter einem Element.",
  },
  directEntryRemoveLinkConflict: {
    ar: "الأب الجديد لا يقبل رابط أحد الأبناء، أو أن الابن سيصل إلى الجذر بلا أب.",
    en: "The new parent rejects a child’s relationship, or a child with a relationship would reach the root.",
    de: "Der neue Elternknoten lässt eine Beziehung nicht zu oder ein Unterknoten mit Beziehung würde auf die oberste Ebene rücken.",
  },
  directEntryRemoveKeepRowOrder: {
    ar: "احذف مع إبقاء ترتيب السطور",
    en: "Remove and keep row order",
    de: "Entfernen und Zeilenreihenfolge behalten",
  },
  directEntryRemoveMixedOrderNotice: {
    ar: "بعد الإزاحة سيبقى عنصر قبل صنف في نفس المستوى. يمكنك إبقاء ترتيب السطور كما هو، أو الإبقاء على مستوى مؤقت.",
    en: "An item will remain before a category at the same level. Keep the existing row order or use a temporary parent.",
    de: "Ein Element bleibt auf derselben Ebene vor einer Kategorie. Behalte die Zeilenreihenfolge bei oder verwende einen temporären Elternknoten.",
  },
  directEntryRemoveGroupingConflict: {
    ar: "إغلاق الفراغ سيغيّر ترتيب السطور بسبب قاعدة عرض الأصناف قبل العناصر.",
    en: "Closing the gap would reorder rows because categories appear before items.",
    de: "Das Schließen der Lücke würde Zeilen neu sortieren, weil Kategorien vor Elementen angezeigt werden.",
  },
  directEntryRemoveBridgeNotice: {
    ar: "يمكنك حذف العقدة مع إبقاء مستوى مؤقت يحافظ على الشكل والروابط، أو إلغاء العملية.",
    en: "You can delete the row with a temporary parent to preserve the outline and relationships, or cancel.",
    de: "Du kannst die Zeile mit einem temporären Elternknoten entfernen oder den Vorgang abbrechen.",
  },
  directEntryRemoveWithBridge: {
    ar: "احذف مع مستوى مؤقت",
    en: "Remove with a temporary parent",
    de: "Mit temporärem Elternknoten entfernen",
  },
  directEntryWouldMoveRows: {
    ar: "لم تُنفّذ العملية لأنها ستغيّر ترتيب السطور.",
    en: "This action was blocked because it would change the row order.",
    de: "Die Aktion wurde blockiert, weil sie die Zeilenreihenfolge ändern würde.",
  },
  directEntryCannotIndent: {
    ar: "لا توجد عقدة سابقة يمكن وضع هذا السطر ضمنها.",
    en: "There is no preceding node that can contain this row.",
    de: "Es gibt keinen vorherigen Knoten, der diese Zeile aufnehmen kann.",
  },
  directEntryCannotOutdentInPlace: {
    ar: "لا يمكن رفع السطر مستوى مع إبقائه في موضعه وفق ترتيب العقد الحالي.",
    en: "This row cannot move up a level and stay in place with the current node order.",
    de: "Bei der aktuellen Knotenreihenfolge kann diese Zeile nicht an derselben Stelle ausgerückt werden.",
  },
  directEntryFinishRow: {
    ar: "احفظ السطر الجديد بـ Enter أو ألغِه بـ Esc.",
    en: "Press Enter to add the new row or Esc to cancel it.",
    de: "Füge die neue Zeile mit Enter hinzu oder brich mit Esc ab.",
  },
  directEntryGapName: {
    ar: "اسم العقدة لهذا المستوى",
    en: "Name the node at this level",
    de: "Knoten dieser Ebene benennen",
  },
  directEntryTemporaryNode: {
    ar: "عقدة مؤقتة {0}", en: "Temporary node {0}", de: "Temporärer Knoten {0}",
  },
  directEntryPermanentNode: {
    ar: "عقدة دائمة {0}", en: "Permanent node {0}", de: "Permanenter Knoten {0}",
  },
  directEntryTemporaryTitle: {
    ar: "العقد المؤقتة", en: "Temporary nodes", de: "Temporäre Knoten",
  },
  directEntryTemporaryQuestion: {
    ar: "كيف تريد التعامل مع العقد المؤقتة؟ إذا أزلتها، ترتفع العقد المرتبطة إلى أقرب مستوى صالح.",
    en: "What should happen to the temporary nodes? If you remove them, their children move up to the nearest valid level.",
    de: "Was soll mit den temporären Knoten geschehen? Beim Entfernen rücken ihre Unterknoten auf die nächste zulässige Ebene.",
  },
  directEntryKeepTemporary: {
    ar: "الاحتفاظ وتحويلها", en: "Keep as permanent", de: "Dauerhaft behalten",
  },
  directEntryKeepUnchanged: {
    ar: "الاحتفاظ دون تغييرها", en: "Keep unchanged", de: "Unverändert behalten",
  },
  nodeDirectChildCount: {
    ar: "عدد الأبناء المباشرين", en: "Direct children", de: "Direkte Unterknoten",
  },
  nodeDescendantCount: {
    ar: "إجمالي العقد التابعة", en: "Total descendants", de: "Alle Nachfahren",
  },
  directEntryTemporaryColumn: {
    ar: "حالة العقدة", en: "Node permanence", de: "Knotenbeständigkeit",
  },
  directEntryTemporaryStatus: {
    ar: "مؤقتة", en: "Temporary", de: "Temporär",
  },
  directEntryPermanentStatus: {
    ar: "دائمة", en: "Permanent", de: "Dauerhaft",
  },
  directEntryTemporaryHasContent: {
    ar: "إحدى العقد المؤقتة فيها بيانات. احتفظ بها أو حوّلها إلى دائمة حتى لا تفقدها.",
    en: "A temporary node contains data. Keep it unchanged or convert it to permanent to preserve it.",
    de: "Ein temporärer Knoten enthält Daten. Behalte ihn unverändert oder wandle ihn in einen dauerhaften Knoten um.",
  },
  directEntryTemporaryLinked: {
    ar: "لا يمكن إزالة عقدة مؤقتة لها اختصارات. يمكنك الاحتفاظ بها أو تحويلها إلى دائمة.",
    en: "A temporary node with shortcuts cannot be removed here. Keep it or convert it to permanent.",
    de: "Ein temporärer Knoten mit Verknüpfungen kann hier nicht entfernt werden. Behalte ihn oder wandle ihn in einen dauerhaften Knoten um.",
  },
  directEntryDropTemporary: {
    ar: "إزالة ورفع الأبناء", en: "Remove and move children up", de: "Entfernen und Unterknoten hochrücken",
  },
  directEntryFillGaps: {
    ar: "يمكنك تسمية العقدة المؤقتة أو تحديد مصيرها عند إنهاء التعديل.",
    en: "You can name the temporary row or decide what to do with it when you finish editing.",
    de: "Benenne die vorläufige Zeile oder entscheide beim Beenden der Bearbeitung, was damit geschieht.",
  },
  directEntryClearGap: {
    ar: "أفرغ العقدة المؤقتة أولاً حتى لا تضيع بياناتها عند تغيير المستوى.",
    en: "Clear this temporary row first so its contents aren’t lost when changing the level.",
    de: "Leere zuerst diese vorläufige Zeile, damit beim Ebenenwechsel nichts verloren geht.",
  },
  directEntryCompleteBeforeLeaving: {
    ar: "أنه التعديل المباشر من زر القلم قبل مغادرة الشجرة أو حفظها.",
    en: "Use the pencil to finish direct editing before leaving or saving the tree.",
    de: "Beende die Direktbearbeitung über das Stiftsymbol, bevor du den Baum verlässt oder speicherst.",
  },
  // Search > Logical filter > Editor and validation
  logicFilterTitle: {
    ar: "فلتر التعبيرات المنطقية",
    en: "Logical expression filter",
    de: "Filter mit logischen Ausdrücken",
  },
  logicFilterName: {
    ar: "اسم التعبير",
    en: "Expression name",
    de: "Name des Ausdrucks",
  },
  logicFilterExpression: {
    ar: "التعبير",
    en: "Expression",
    de: "Ausdruck",
  },
  logicFilterAdd: {
    ar: "إضافة تعبير",
    en: "Add expression",
    de: "Ausdruck hinzufügen",
  },
  logicFilterRemove: {
    ar: "حذف التعبير",
    en: "Remove expression",
    de: "Ausdruck entfernen",
  },
  logicFilterApply: {
    ar: "تطبيق النتيجة",
    en: "Apply result",
    de: "Ergebnis anwenden",
  },
  logicFilterDisable: {
    ar: "العودة إلى البحث العادي",
    en: "Use ordinary search",
    de: "Normale Suche verwenden",
  },
  logicFilterActive: {
    ar: "فلتر التعبيرات المنطقية مفعّل",
    en: "Logical expression filter is active",
    de: "Filter mit logischen Ausdrücken ist aktiv",
  },
  logicFilterInsert: {
    ar: "إدراج حقل أو تعبير سابق",
    en: "Insert field or earlier expression",
    de: "Feld oder früheren Ausdruck einfügen",
  },
  logicFilterHelp: {
    ar: "أدرج حقلًا من القائمة أو اكتب اسم تعبير سابق. استخدم AND وOR وNOT والأقواس، وCONTAINS للنص. للحساب استخدم + و- و* و/ و% (الباقي) و^ (الأس). مثال: السعر * الكمية > 100. يمكن أن يعطي التعبير المسمّى رقمًا، لكن النتيجة النهائية يجب أن تكون صحيحة أو خاطئة. عند التطبيق تحل النتيجة محل البحث العام، وتبقى فلاتر الأعمدة فعّالة.",
    en: "Insert a field or type the name of an earlier expression. Use AND, OR, NOT, parentheses, and CONTAINS for text. For arithmetic use +, -, *, /, % (remainder), and ^ (power). Example: Price * Quantity > 100. A named expression can return a number; the final result must be true or false. The result replaces general search; column filters still apply.",
    de: "Fügen Sie ein Feld ein oder geben Sie den Namen eines früheren Ausdrucks ein. Verwenden Sie AND, OR, NOT, Klammern und CONTAINS für Text. Rechnen Sie mit +, -, *, /, % (Rest) und ^ (Potenz). Beispiel: Preis * Menge > 100. Ein benannter Ausdruck kann eine Zahl liefern; das Endergebnis muss wahr oder falsch sein. Das Ergebnis ersetzt die allgemeine Suche; Spaltenfilter bleiben wirksam.",
  },
  logicFilterSyntax: {
    ar: "التعبير غير مكتمل أو فيه رمز غير مدعوم.",
    en: "The expression is incomplete or contains an unsupported symbol.",
    de: "Der Ausdruck ist unvollständig oder enthält ein nicht unterstütztes Zeichen.",
  },
  logicFilterBadName: {
    ar: "ابدأ الاسم بحرف، واستخدم الحروف والأرقام والشرطة السفلية والمسافات، وتجنّب الكلمات المحجوزة.",
    en: "Start with a letter and use letters, numbers, underscores or spaces. Avoid reserved words.",
    de: "Beginnen Sie mit einem Buchstaben und verwenden Sie Buchstaben, Zahlen, Unterstriche oder Leerzeichen. Vermeiden Sie reservierte Wörter.",
  },
  logicFilterDuplicate: {
    ar: "الاسم مستخدم في تعبير سابق أو في أحد الحقول.",
    en: "This name is already used by an earlier expression or field.",
    de: "Dieser Name wird bereits von einem früheren Ausdruck oder Feld verwendet.",
  },
  logicFilterReference: {
    ar: "المرجع غير متاح؛ اختر حقلًا موجودًا أو تعبيرًا سابقًا.",
    en: "This reference is unavailable; choose an existing field or an earlier expression.",
    de: "Diese Referenz ist nicht verfügbar. Wählen Sie ein vorhandenes Feld oder einen früheren Ausdruck.",
  },
  logicFilterBoolean: {
    ar: "يجب أن تكون النتيجة صحيحة أو خاطئة. اكتب مقارنة إذا كان المرجع حقل بيانات.",
    en: "The result must be true or false. Compare the value if the reference is a data field.",
    de: "Das Ergebnis muss wahr oder falsch sein. Vergleichen Sie den Wert bei einem Datenfeld.",
  },
  logicFilterNumber: {
    ar: "تحتاج العملية الحسابية إلى أرقام، لا إلى نتيجة صحيحة أو خاطئة.",
    en: "Arithmetic requires numbers, not true or false values.",
    de: "Rechenoperationen erfordern Zahlen, keine Wahrheitswerte.",
  },
  logicFilterLimit: {
    ar: "التعبير أو عدد التعبيرات تجاوز الحد المسموح.",
    en: "The expression or number of expressions exceeds the limit.",
    de: "Der Ausdruck oder die Anzahl der Ausdrücke überschreitet das Limit.",
  },
  // UI > Dialogs > Optional settings
  dialogAdvancedSettings: {
    ar: "إعدادات متقدمة",
    en: "Advanced settings",
    de: "Erweiterte Einstellungen",
  },
  dialogHideAdvancedSettings: {
    ar: "إخفاء الإعدادات المتقدمة",
    en: "Hide advanced settings",
    de: "Erweiterte Einstellungen ausblenden",
  },
  // Collaboration > Access and review > Validation
  collabAssigneeUnavailable: {
    ar: "لم يعد المسؤول متاحاً",
    en: "Assignee no longer available",
    de: "Zuständige Person nicht mehr verfügbar",
  },
  collabErrorRestricted: {
    ar: "ليس لديك صلاحية تنفيذ هذا الإجراء.",
    en: "You do not have permission to perform this action.",
    de: "Sie haben keine Berechtigung für diese Aktion.",
  },
  collabErrorTargetUnavailable: {
    ar: "هذا المستخدم غير متاح للمشاركة.",
    en: "This user is not available for sharing.",
    de: "Dieser Benutzer steht nicht zum Teilen zur Verfügung.",
  },
  collabErrorStale: {
    ar: "تغيّرت الشجرة بعد تقديم الاقتراح. اطلب من المساهم إعادة تقديمه بعد تحميل النسخة الحالية.",
    en: "The tree changed after this proposal was submitted. Ask the contributor to reload and resubmit.",
    de: "Der Baum wurde seit dem Vorschlag geändert. Bitten Sie um eine erneute Einreichung auf Basis der aktuellen Version.",
  },
  collabErrorRevoked: {
    ar: "لم يعد مُقدِّم الاقتراح يملك صلاحية تعديل هذه الشجرة.",
    en: "The contributor can no longer edit this tree.",
    de: "Die vorschlagende Person darf diesen Baum nicht mehr bearbeiten.",
  },
  collabErrorInvalid: {
    ar: "طلب مشاركة غير صالح.",
    en: "Invalid sharing request.",
    de: "Ungültige Freigabeanfrage.",
  },
  collabErrorInvalidAttachment: {
    ar: "لا يمكنك إرفاق ملف لا تملك صلاحية استخدامه.",
    en: "You cannot attach a file you do not have access to.",
    de: "Sie dürfen keine Datei anhängen, auf die Sie keinen Zugriff haben.",
  },
  collabErrorMissing: {
    ar: "اقتراح التعديل غير متاح.",
    en: "This edit proposal is unavailable.",
    de: "Dieser Änderungsvorschlag ist nicht verfügbar.",
  },
  collabErrorLarge: {
    ar: "حجم اقتراح التعديل يتجاوز الحد المسموح.",
    en: "The edit proposal exceeds the allowed size.",
    de: "Der Änderungsvorschlag überschreitet die zulässige Größe.",
  },

  // Collaboration > Shared trees > Library row
  collabSharedLibraryRow: {
    ar: "افتح الشجرة المشتركة لتعديل محتواها حسب صلاحيتك.",
    en: "Open the shared tree to edit its content according to your permissions.",
    de: "Öffne den freigegebenen Baum, um seinen Inhalt entsprechend deinen Rechten zu bearbeiten.",
  },
  // Collaboration > Task assignment > Type, assignee and notifications
  collabTaskFields: {
    ar: "نوع المهمة والمسؤول",
    en: "Task type and assignee",
    de: "Aufgabentyp und Zuständigkeit",
  },
  collabTaskType: { ar: "نوع المهمة", en: "Task type", de: "Aufgabentyp" },
  taskAssigneeColumnLabel: { ar: "متولّي المهمة", en: "Task assignee", de: "Zuständige Person" },
  collabTaskAssignee: { ar: "المسؤول", en: "Assignee", de: "Zuständig" },
  collabTaskUnnamed: { ar: "مستخدم بلا اسم", en: "Unnamed user", de: "Nutzer ohne Namen" },
  collabTaskNone: { ar: "بدون", en: "None", de: "Keine Angabe" },
  collabTaskAddType: { ar: "إضافة نوع", en: "Add type", de: "Typ hinzufügen" },
  collabTaskNotices: {
    ar: "إشعارات المهام",
    en: "Task notifications",
    de: "Aufgabenbenachrichtigungen",
  },
  collabTaskAssigned: {
    ar: "أُسندت إليك مهمة",
    en: "Task assigned to you",
    de: "Aufgabe zugewiesen",
  },
  collabTaskRemoved: {
    ar: "أُلغي إسناد المهمة إليك",
    en: "Task unassigned from you",
    de: "Aufgabenzuweisung aufgehoben",
  },
  collabTaskRead: { ar: "وضع علامة كمقروء", en: "Mark as read", de: "Als gelesen markieren" },

  // Collaboration > Grants > Library column
  collabReceivedColumn: {
    ar: "الصلاحيات المستلمة",
    en: "Access I received",
    de: "Erhaltene Rechte",
  },

  // Collaboration > Grants > People lookup
  collaborationClearPeopleSearch: {
    ar: "مسح بحث المستخدمين",
    en: "Clear user search",
    de: "Personensuche löschen",
  },
  // Collaboration > Grants > Permission labels and rules
  collaborationPermissions: {
    ar: "صلاحيات الشجرة",
    en: "Tree permissions",
    de: "Baumberechtigungen",
  },
  collaborationMyPermissions: {
    ar: "صلاحياتي على الأشجار",
    en: "My tree permissions",
    de: "Meine Baumberechtigungen",
  },
  collaborationRead: { ar: "قراءة", en: "Read", de: "Lesen" },
  collaborationPropose: {
    ar: "تعديل بموافقة",
    en: "Edit with approval",
    de: "Bearbeiten mit Genehmigung",
  },
  collaborationEdit: { ar: "تعديل مباشر", en: "Edit without approval", de: "Direkt bearbeiten" },
  collaborationPublic: {
    ar: "تبقى الشجرة العامة قابلة للقراءة للجميع. صلاحيات التعديل لا تُمنح إلا للمستخدمين المحددين.",
    en: "Public trees stay readable by everyone. Editing is granted only to selected users.",
    de: "Öffentliche Bäume bleiben für alle lesbar. Nur ausgewählte Personen erhalten Bearbeitungsrechte.",
  },
  // Collaboration > Grants > Incoming and outgoing grants
  collaborationNoGrants: {
    ar: "لا توجد صلاحيات ممنوحة بعد.",
    en: "No permissions granted yet.",
    de: "Noch keine Berechtigungen vergeben.",
  },
  collaborationNoIncoming: {
    ar: "لا توجد أشجار مُنحت صلاحية الوصول إليها بعد.",
    en: "No trees have been shared with you yet.",
    de: "Noch keine Bäume für dich freigegeben.",
  },
  collaborationIncoming: { ar: "الصلاحيات الواردة", en: "Granted to me", de: "An mich erteilt" },
  collaborationOutgoing: { ar: "الصلاحيات الممنوحة", en: "Granted by me", de: "Von mir erteilt" },
  collaborationGrant: { ar: "منح صلاحية", en: "Grant permission", de: "Berechtigung erteilen" },
  collaborationRevoke: {
    ar: "إلغاء الصلاحية",
    en: "Revoke permission",
    de: "Berechtigung entziehen",
  },
  // Collaboration > Edit proposals > Submission and states
  collaborationReview: { ar: "طلبات التعديل", en: "Edit proposals", de: "Änderungsvorschläge" },
  collaborationNoProposals: {
    ar: "لا توجد طلبات تعديل قيد المراجعة.",
    en: "No edit proposals awaiting review.",
    de: "Keine Änderungsvorschläge zur Prüfung.",
  },
  collaborationSubmit: { ar: "إرسال للمراجعة", en: "Submit for review", de: "Zur Prüfung senden" },
  collaborationSubmitted: {
    ar: "أُرسل التعديل للمراجعة. لن يظهر في الشجرة حتى تتم الموافقة عليه.",
    en: "Changes submitted for review. They will not appear in the tree until approved.",
    de: "Änderungen wurden zur Prüfung gesendet. Sie erscheinen erst nach Genehmigung im Baum.",
  },
  collaborationReviewDirty: {
    ar: "احفظ تغييراتك الحالية أو تخلَّ عنها قبل اعتماد الطلب.",
    en: "Save or discard your own changes before approving a proposal.",
    de: "Speichere oder verwirf deine Änderungen, bevor du den Vorschlag genehmigst.",
  },
  collaborationReviewStale: {
    ar: "تغيّرت الشجرة منذ إرسال هذا الطلب. لا يمكن اعتماده فوق النسخة الحالية.",
    en: "The tree changed after this proposal was submitted. It cannot replace the current revision.",
    de: "Der Baum hat sich seit dem Vorschlag geändert. Die aktuelle Version kann dadurch nicht ersetzt werden.",
  },
  // Collaboration > Edit proposals > Review comparison
  collaborationReviewOpen: { ar: "عرض التغييرات", en: "View changes", de: "Änderungen ansehen" },
  collaborationReviewApprove: {
    ar: "اعتماد التعديلات",
    en: "Approve changes",
    de: "Änderungen genehmigen",
  },
  collaborationReviewReject: {
    ar: "رفض طلب التعديل",
    en: "Reject proposal",
    de: "Vorschlag ablehnen",
  },
  collaborationBefore: { ar: "الحالي", en: "Current", de: "Aktuell" },
  collaborationAfter: { ar: "المقترح", en: "Proposed", de: "Vorgeschlagen" },
  collaborationNodeAddition: { ar: "إضافة عقدة", en: "Added", de: "Hinzugefügt" },
  collaborationNodeRemoval: { ar: "حذف عقدة", en: "Removed", de: "Entfernt" },
  collaborationNodeChange: { ar: "تعديل عقدة", en: "Changed", de: "Geändert" },
  collaborationStructure: { ar: "بنية الشجرة", en: "Tree structure", de: "Baumstruktur" },
  collaborationReviewEmpty: {
    ar: "لا توجد تغييرات في البيانات المعروضة.",
    en: "No changes in the displayed data.",
    de: "Keine Änderungen in den angezeigten Daten.",
  },
  // Collaboration > Edit proposals > Confirmations
  collaborationConfirmRevoke: {
    ar: "هل تريد إلغاء الصلاحية الممنوحة لهذا المستخدم؟ تبقى الشجرة العامة قابلة للقراءة.",
    en: "Revoke this user’s permission? A public tree will still be readable.",
    de: "Berechtigung dieser Person entziehen? Ein öffentlicher Baum bleibt lesbar.",
  },
  collaborationConfirmApprove: {
    ar: "هل تريد اعتماد التغييرات المقترحة؟",
    en: "Approve the proposed changes?",
    de: "Die vorgeschlagenen Änderungen genehmigen?",
  },
  collaborationConfirmReject: {
    ar: "هل تريد رفض هذا الطلب؟ لن تتغيّر الشجرة.",
    en: "Reject this proposal? The tree will not change.",
    de: "Diesen Vorschlag ablehnen? Der Baum bleibt unverändert.",
  },
  // Collaboration > Grants > People and roles
  collaborationNoPeople: {
    ar: "لا توجد نتائج متاحة لمنح الصلاحية.",
    en: "No available users match the search.",
    de: "Keine verfügbaren Personen passen zur Suche.",
  },
  collaborationUnnamed: {
    ar: "مستخدم بلا اسم عرض",
    en: "User without a display name",
    de: "Person ohne Anzeigenamen",
  },
  collaborationRole: { ar: "الصلاحية", en: "Permission", de: "Berechtigung" },
  // Library > Archive > Status, operations and listing
  libraryArchiveColumn: { ar: "الأرشفة", en: "Archive status", de: "Archivstatus" },
  libraryArchiveItem: { ar: "أرشفة", en: "Archive", de: "Archivieren" },
  libraryUnarchiveItem: { ar: "إلغاء الأرشفة", en: "Unarchive", de: "Aus Archiv holen" },
  libraryArchived: { ar: "مؤرشف", en: "Archived", de: "Archiviert" },
  libraryNotArchived: { ar: "غير مؤرشف", en: "Not archived", de: "Nicht archiviert" },
  libraryShowArchived: { ar: "عرض المؤرشف", en: "Show archived", de: "Archivierte anzeigen" },
  libraryArchivedTrees: { ar: "الأشجار المؤرشفة", en: "Archived trees", de: "Archivierte Bäume" },
  libraryArchivedTreesEmpty: {
    ar: "لا توجد أشجار مؤرشفة.",
    en: "No archived trees.",
    de: "Keine archivierten Bäume.",
  },
  libraryArchivedSearchEmpty: {
    ar: "لا توجد أشجار مؤرشفة مطابقة للبحث.",
    en: "No archived trees match your search.",
    de: "Keine archivierten Bäume passen zur Suche.",
  },
  libraryShowArchivedInSidebar: {
    ar: "إظهار المؤرشف في المكتبة الجانبية",
    en: "Show archived items in the sidebar",
    de: "Archivierte Elemente in der Seitenleiste anzeigen",
  },
  libraryTreeInArchivedFolder: {
    ar: "ضمن مجلد مؤرشف",
    en: "In an archived folder",
    de: "In einem archivierten Ordner",
  },
  // System trees > Profile discovery and archive > Catalog labels
  systemProfilePhoto: { ar: "الصورة الشخصية", en: "Profile photo", de: "Profilbild" },
  systemProfilePhotoDescription: {
    ar: "اختر الصورة الشخصية أو أزلها في أعلى إعدادات الحساب، ثم احفظ التغييرات.",
    en: "Choose or remove the profile photo at the top of account settings, then save changes.",
    de: "Oben in den Kontoeinstellungen ein Profilbild wählen oder entfernen und Änderungen speichern.",
  },
  systemProfileDiscovery: {
    ar: "الظهور في بحث المستخدمين",
    en: "Visibility in user search",
    de: "Sichtbarkeit in der Nutzersuche",
  },
  systemProfileDiscoveryDescription: {
    ar: "إظهار الحساب بالاسم للمستخدمين المسجّلين بعد تفعيل الخيار. لا يظهر بريد تسجيل الدخول.",
    en: "Opt in to being found by name by signed-in users. The sign-in email is not shown.",
    de: "Nach Zustimmung können angemeldete Personen das Konto anhand des Namens finden. Die Anmelde-E-Mail bleibt verborgen.",
  },
  // System trees > Profile discovery and archive > People and contacts
  systemFindPeople: { ar: "البحث عن المستخدمين", en: "Find users", de: "Nutzer suchen" },
  systemFindPeopleDescription: {
    ar: "البحث بالاسم عن الحسابات التي اختارت الظهور في البحث.",
    en: "Find accounts by name that have opted in to search.",
    de: "Nach Namen von Konten suchen, die der Sichtbarkeit zugestimmt haben.",
  },
  systemContactPeople: {
    ar: "التواصل داخل أغصان",
    en: "Contact in Aghsan",
    de: "Kontakt in Aghsan",
  },
  systemContactPeopleDescription: {
    ar: "إدارة طلبات التواصل والمراسلة داخل التطبيق بعد قبول الطلب.",
    en: "Manage connection requests and message within the app after acceptance.",
    de: "Kontaktanfragen verwalten und nach Annahme Nachrichten in der App senden.",
  },
  // System trees > Profile discovery and archive > Archive actions
  systemArchiveItems: {
    ar: "أرشفة المجلدات والأشجار",
    en: "Archive folders and trees",
    de: "Ordner und Bäume archivieren",
  },
  systemArchiveItemsDescription: {
    ar: "إخفاء العناصر من العرض المعتاد للمكتبة من دون حذفها أو تغيير صلاحيات مشاركتها.",
    en: "Hide items from the normal library view without deleting them or changing their sharing permissions.",
    de: "Elemente in der normalen Bibliotheksansicht ausblenden, ohne sie zu löschen oder ihre Freigaben zu ändern.",
  },
  systemArchivedVisibilityDescription: {
    ar: "افتح قائمة الأشجار المؤرشفة وابحث فيها، أو أظهر المؤرشف في المكتبة الجانبية.",
    en: "Browse and search archived trees, or show archived items in the sidebar.",
    de: "Archivierte Bäume durchsuchen oder archivierte Elemente in der Seitenleiste anzeigen.",
  },
  // Schema > Parent-child relations > Definitions
  relationTypes: {
    ar: "أنواع الروابط بين العقد",
    en: "Node relation types",
    de: "Beziehungstypen zwischen Knoten",
  },
  relationTypesHelp: {
    ar: "عرّف روابط لتوضيح علاقة العقدة بأبيها. اختيار الرابط غير إجباري.",
    en: "Define labels for a node’s relation to its parent. A relation is optional.",
    de: "Definiere Bezeichnungen für Beziehungen zum übergeordneten Knoten. Die Auswahl ist optional.",
  },
  relationTypeLabel: {
    ar: "اسم نوع الرابط",
    en: "Relation type name",
    de: "Name des Beziehungstyps",
  },
  addRelationType: {
    ar: "إضافة نوع رابط",
    en: "Add relation type",
    de: "Beziehungstyp hinzufügen",
  },
  // Views > Cards > Built-in fields
  cardBuiltInMetadata: {
    ar: "بيانات العقدة الإضافية",
    en: "Additional node details",
    de: "Weitere Knotendetails",
  },
  // Schema > Parent-child relations > Allowed and restricted links
  relationToParent: {
    ar: "الرابط مع الأب",
    en: "Relation to parent",
    de: "Beziehung zum übergeordneten Knoten",
  },
  noRelationType: { ar: "بدون رابط محدد", en: "No relation type", de: "Kein Beziehungstyp" },
  anyChildRelation: { ar: "كل الأنواع", en: "All types", de: "Alle Typen" },
  noTypedChildRelations: {
    ar: "لا أنواع مسموحة",
    en: "No types allowed",
    de: "Keine Typen erlaubt",
  },
  allowedParentRelations: {
    ar: "الروابط المسموحة مع الأب",
    en: "Allowed relations to the parent",
    de: "Erlaubte Beziehungen zum übergeordneten Knoten",
  },
  restrictParentRelations: {
    ar: "حصر روابط هذه العقدة مع الأب بالأنواع المحددة",
    en: "Restrict this node’s parent relation to the checked types",
    de: "Beziehungen zum übergeordneten Knoten auf die gewählten Typen beschränken",
  },
  childRejectsRelation: {
    ar: "هذه العقدة لا تقبل نوع الرابط الحالي مع الأب. غيّر الرابط أو اسمح بنوعه قبل الحفظ.",
    en: "This node does not allow its current parent relation. Change the relation or allow its type before saving.",
    de: "Dieser Knoten erlaubt seine aktuelle Beziehung nach oben nicht. Ändere die Beziehung oder erlaube ihren Typ vor dem Speichern.",
  },
  allowedChildRelations: {
    ar: "الروابط المسموحة للأبناء",
    en: "Allowed child relations",
    de: "Erlaubte Beziehungen für untergeordnete Knoten",
  },
  restrictChildRelations: {
    ar: "حصر روابط الأبناء بالأنواع المحددة",
    en: "Restrict children to the checked relation types",
    de: "Beziehungen untergeordneter Knoten auf die gewählten Typen beschränken",
  },
  // Schema > Parent-child relations > Validation
  invalidRelationType: {
    ar: "نوع الرابط غير صالح أو ما زال مستخدمًا في الشجرة.",
    en: "A relation type is invalid or still used in the tree.",
    de: "Ein Beziehungstyp ist ungültig oder wird im Baum noch verwendet.",
  },
  duplicateRelationType: {
    ar: "يجب أن تكون أسماء أنواع الروابط فريدة.",
    en: "Relation type names must be unique.",
    de: "Die Namen der Beziehungstypen müssen eindeutig sein.",
  },
  rootRelationNotAllowed: {
    ar: "أزل الرابط مع الأب قبل نقل العقدة إلى المستوى الرئيسي.",
    en: "Remove the parent relation before moving this node to the top level.",
    de: "Entferne vor dem Verschieben auf die oberste Ebene die Beziehung zum übergeordneten Knoten.",
  },
  parentRejectsRelation: {
    ar: "الأب لا يقبل نوع الرابط هذا. غيّر رابط الابن أولًا أو اسمح به عند الأب.",
    en: "The parent does not accept this relation. Change the child’s relation or allow it on the parent first.",
    de: "Der übergeordnete Knoten erlaubt diese Beziehung nicht. Ändere die Beziehung oder erlaube sie zuerst am übergeordneten Knoten.",
  },
  // Transfer > Export > Include shortcuts
  exportIncludeShortcuts: {
    ar: "تضمين الاختصارات",
    en: "Include shortcuts",
    de: "Verknüpfungen einschließen",
  },
  // Workspace > Interface modes > Simple and advanced
  interfaceMode: { ar: "وضع الواجهة", en: "Interface mode", de: "Oberflächenmodus" },
  simpleInterface: { ar: "بسيط", en: "Simple", de: "Einfach" },
  advancedInterface: { ar: "متقدم", en: "Advanced", de: "Erweitert" },
  customizeInterfaceModes: {
    ar: "تخصيص الوضعين",
    en: "Customize both modes",
    de: "Beide Modi anpassen",
  },
  restoreInterfaceModes: {
    ar: "استعادة الإعدادات الافتراضية للوضعين",
    en: "Restore defaults for both modes",
    de: "Standardeinstellungen für beide Modi wiederherstellen",
  },
  interfaceModeHint: {
    ar: "اختر ما يظهر في كل وضع. لا تتغير بيانات الأشجار أو الصلاحيات.",
    en: "Choose what appears in each mode. Tree data and permissions stay the same.",
    de: "Wähle, was in jedem Modus sichtbar ist. Baumdaten und Berechtigungen bleiben unverändert.",
  },
  // Workspace > Interface modes > Optional feature groups
  interfaceSchema: {
    ar: "أنواع الأشجار والمستويات والخصائص والروابط",
    en: "Tree types, levels, properties and relations",
    de: "Baumtypen, Ebenen, Eigenschaften und Beziehungen",
  },
  interfaceResults: {
    ar: "نتائج الاختبارات وتقدّم المهام",
    en: "Quiz results and task progress",
    de: "Quiz-Ergebnisse und Aufgabenfortschritt",
  },
  interfaceAdministration: {
    ar: "الإدارة المتقدمة وأدوات المدير",
    en: "Advanced management and admin tools",
    de: "Erweiterte Verwaltung und Administratorwerkzeuge",
  },
  // Editing > Drag and drop > Rejection feedback
  dropActionRejected: {
    ar: "لا يمكن الإفلات في هذا الموضع.",
    en: "You can’t drop here.",
    de: "Ablegen ist hier nicht möglich.",
  },
  dropCategoryOrder: {
    ar: "في المستوى نفسه، تظهر الأصناف قبل العناصر.",
    en: "At the same level, categories appear before items.",
    de: "Auf derselben Ebene stehen Kategorien vor Elementen.",
  },
  dropSamePosition: {
    ar: "العناصر موجودة بالفعل في هذا الموضع.",
    en: "The items are already in this position.",
    de: "Die Elemente befinden sich bereits an dieser Position.",
  },
  dropInterfaceLocation: {
    ar: "لا يمكن نقل عناصر الواجهة المحددة إلى هذه المجموعة.",
    en: "The selected interface controls cannot be moved to this group.",
    de: "Die ausgewählten Bedienelemente können nicht in diese Gruppe verschoben werden.",
  },
  dropOperationLocation: {
    ar: "ضع العمليات داخل مجموعة أو بمحاذاة عمليات أخرى، وأبقِ المجموعات في المستوى الرئيسي.",
    en: "Place operations in a group or next to other operations. Keep groups at the top level.",
    de: "Lege Aktionen in einer Gruppe oder neben anderen Aktionen ab. Gruppen bleiben auf der obersten Ebene.",
  },
  dropMixedLayoutTypes: {
    ar: "انقل العناصر من النوع نفسه معًا.",
    en: "Move items of the same type together.",
    de: "Verschiebe nur Elemente desselben Typs gemeinsam.",
  },
  dropTaskStageMissing: {
    ar: "مرحلة المهمة غير متاحة.",
    en: "The task stage is unavailable.",
    de: "Die Aufgabenphase ist nicht verfügbar.",
  },
  // Transfer > Export > Node scope, sorting and empty result
  exportNodeScope: { ar: "نطاق التصدير", en: "Export scope", de: "Exportumfang" },
  exportScopeAll: { ar: "الشجرة كاملة", en: "Entire tree", de: "Gesamter Baum" },
  exportScopeFiltered: {
    ar: "نتائج البحث والتصفية",
    en: "Search and filter results",
    de: "Such- und Filterergebnisse",
  },
  exportScopeView: { ar: "العرض الحالي", en: "Current view", de: "Aktuelle Ansicht" },
  exportScopeFavorites: { ar: "العقد المفضلة", en: "Favorite nodes", de: "Favorisierte Knoten" },
  exportScopeSelected: { ar: "العقد المحددة", en: "Selected nodes", de: "Ausgewählte Knoten" },
  exportApplySort: {
    ar: "استخدم الفرز الحالي",
    en: "Apply current sorting",
    de: "Aktuelle Sortierung übernehmen",
  },
  exportNoScopedNodes: {
    ar: "لا توجد عقد ضمن النطاق المختار.",
    en: "No nodes in the selected export scope.",
    de: "Der gewählte Exportumfang enthält keine Knoten.",
  },
  // Editing > Node shortcuts > Remove and confirm
  shortcutRemove: { ar: "حذف الاختصار", en: "Delete shortcut", de: "Verknüpfung löschen" },
  shortcutRemoveQuestion: {
    ar: "هل تريد حذف هذا الاختصار فقط؟ لن تُحذف العقدة الأصلية.",
    en: "Delete this shortcut only? The original node will not be deleted.",
    de: "Nur diese Verknüpfung löschen? Der ursprüngliche Knoten wird nicht gelöscht.",
  },
  // Editing > Node shortcuts > Display modes
  nodeShortcutDisplay: {
    ar: "عرض الاختصارات",
    en: "Shortcut display",
    de: "Verknüpfungen anzeigen",
  },
  withNodeShortcuts: { ar: "مع الاختصارات", en: "With shortcuts", de: "Mit Verknüpfungen" },
  nodeShortcutsWithOriginals: {
    ar: "الاختصارات مع أصولها",
    en: "Shortcuts with their original nodes",
    de: "Verknüpfungen mit ihren Originalknoten",
  },
  onlyNodeShortcuts: { ar: "الاختصارات فقط", en: "Shortcuts only", de: "Nur Verknüpfungen" },
  withoutNodeShortcuts: { ar: "بدون اختصارات", en: "Without shortcuts", de: "Ohne Verknüpfungen" },
  hideNodeShortcuts: {
    ar: "إخفاء اختصارات العقد",
    en: "Hide node shortcuts",
    de: "Knotenverknüpfungen ausblenden",
  },
  // Editing > Node shortcuts > List, chooser, search and pagination
  noNodeShortcuts: {
    ar: "لا توجد اختصارات في هذه الشجرة.",
    en: "There are no shortcuts in this tree.",
    de: "Dieser Baum enthält keine Verknüpfungen.",
  },
  nodeShortcutsToOriginal: {
    ar: "اختصارات هذه العقدة",
    en: "Shortcuts to this node",
    de: "Verknüpfungen zu diesem Knoten",
  },
  chooseShortcutOriginal: {
    ar: "اختيار العقدة الأصلية",
    en: "Choose the original node",
    de: "Ursprünglichen Knoten auswählen",
  },
  shortcutMatches: { ar: "نتائج بحث العقد", en: "Matching nodes", de: "Passende Knoten" },
  shortcutNoMatches: {
    ar: "لا توجد عقد مطابقة",
    en: "No matching nodes",
    de: "Keine passenden Knoten",
  },
  shortcutPreviousPage: { ar: "السابق", en: "Previous", de: "Zurück" },
  shortcutNextPage: { ar: "التالي", en: "Next", de: "Weiter" },
  // Editing > Node shortcuts > Creation, original and validation
  nodeShortcut: { ar: "اختصار لعقدة", en: "Node shortcut", de: "Knotenverknüpfung" },
  nodeShortcutCreate: {
    ar: "إضافة كاختصار لعقدة موجودة",
    en: "Add as a shortcut to an existing node",
    de: "Als Verknüpfung zu einem vorhandenen Knoten hinzufügen",
  },
  nodeShortcutTarget: { ar: "العقدة الأصلية", en: "Original node", de: "Ursprünglicher Knoten" },
  nodeShortcutOpen: {
    ar: "فتح العقدة الأصلية",
    en: "Open original node",
    de: "Ursprünglichen Knoten öffnen",
  },
  shortcutOriginalUnavailable: {
    ar: "الأصل غير موجود",
    en: "Original unavailable",
    de: "Original nicht vorhanden",
  },
  nodeShortcutMissing: {
    ar: "العقدة الأصلية غير موجودة في هذه الشجرة.",
    en: "The original node is no longer in this tree.",
    de: "Der ursprüngliche Knoten ist nicht mehr in diesem Baum vorhanden.",
  },
  invalidNodeShortcut: {
    ar: "اختر عقدة أصلية من هذه الشجرة، وليس اختصارًا آخر.",
    en: "Choose an original node from this tree, not another shortcut.",
    de: "Wähle einen ursprünglichen Knoten aus diesem Baum, keine andere Verknüpfung.",
  },
  nodeShortcutNoChildren: {
    ar: "لا يمكن إضافة فروع تحت اختصار.",
    en: "Shortcuts cannot contain child nodes.",
    de: "Verknüpfungen können keine untergeordneten Knoten enthalten.",
  },
  // Schema > Properties by level > Scope and required values
  propertyAppliesTo: { ar: "تنطبق على", en: "Applies to", de: "Gilt für" },
  propertyAllLevels: { ar: "كل المستويات", en: "All levels", de: "Alle Ebenen" },
  propertySelectedLevels: { ar: "مستويات محددة", en: "Selected levels", de: "Ausgewählte Ebenen" },
  propertyRequiredValue: { ar: "قيمة إجبارية", en: "Required value", de: "Pflichtwert" },
  invalidPropertyLevels: {
    ar: "اختر مستوى صالحًا واحدًا على الأقل لكل خاصية. لا يمكن حذف مستوى مرتبط بخاصية.",
    en: "Choose at least one valid level per property. A level linked to a property cannot be removed.",
    de: "Wähle mindestens eine gültige Ebene je Eigenschaft. Verknüpfte Ebenen können nicht entfernt werden.",
  },
  requiredPropertiesMissing: {
    ar: "أدخل قيم الخصائص الإجبارية للعقدة.",
    en: "Enter the required property values for the node.",
    de: "Fülle die Pflichtwerte des Knotens aus.",
  },
  requiredPropertiesNamed: {
    ar: "أدخل قيم الخصائص الإجبارية: {0}",
    en: "Enter values for these required properties: {0}",
    de: "Fülle diese Pflichtwerte aus: {0}",
  },
  propertyNotApplicable: {
    ar: "لا تنطبق على هذا المستوى",
    en: "Not applicable at this level",
    de: "Auf dieser Ebene nicht verfügbar",
  },
  // Schema > Node levels > Naming, ordering and validation
  nodeLevels: { ar: "مستويات العقد", en: "Node levels", de: "Knotenebenen" },
  nodeLevelName: { ar: "اسم المستوى", en: "Level name", de: "Ebenenname" },
  addNodeLevel: { ar: "إضافة مستوى", en: "Add level", de: "Ebene hinzufügen" },
  deleteNodeLevel: { ar: "حذف المستوى", en: "Remove level", de: "Ebene entfernen" },
  nodeLevelsHelp: {
    ar: "الترتيب من الأعلى إلى الأدنى. في أشجار المهام، تبدأ لوحة التقدم من مستوى العنصر وما دونه.",
    en: "Order levels from highest to lowest. In task trees, the board starts at the item level and includes lower levels.",
    de: "Ordne die Ebenen von oben nach unten. In Aufgabenbäumen beginnt das Aufgabenboard auf der Elementebene.",
  },
  invalidParentLevel: {
    ar: "لا يمكن وضع عقدة من مستوى أعلى تحت عقدة من مستوى أدنى.",
    en: "A higher-level node cannot go under a lower-level node.",
    de: "Eine höhere Ebene darf nicht unter einer niedrigeren liegen.",
  },
  invalidNodeLevel: {
    ar: "المستوى مستخدم أو غير موجود أو غير متوافق في هذه الشجرة.",
    en: "The level is in use, missing, or incompatible with this tree.",
    de: "Die Ebene wird verwendet, fehlt oder ist mit diesem Baum nicht kompatibel.",
  },
  invalidLevels: {
    ar: "عدد مستويات العقد غير صالح.",
    en: "Invalid number of node levels.",
    de: "Ungültige Anzahl von Knotenebenen.",
  },
  invalidLevelId: {
    ar: "معرّف مستوى العقدة غير صالح أو مكرر.",
    en: "A level identifier is invalid or duplicated.",
    de: "Eine Ebenenkennung ist ungültig oder doppelt.",
  },
  invalidLevelName: {
    ar: "أدخل اسمًا صالحًا لكل مستوى.",
    en: "Enter a valid name for each level.",
    de: "Gib einen gültigen Namen für jede Ebene ein.",
  },
  invalidBaseOrder: {
    ar: "يجب أن يبقى مستوى الصنف أعلى من مستوى العنصر.",
    en: "The category level must remain above the item level.",
    de: "Die Kategorieebene muss oberhalb der Elementebene bleiben.",
  },
  // Workspace > Desktop menu > File opening and recent trees
  desktopMenu: { ar: "قائمة التطبيق", en: "Application menu", de: "Anwendungsmenü" },
  desktopOpen: { ar: "فتح", en: "Open", de: "Öffnen" },
  browseTrees: { ar: "استعراض الأشجار", en: "Browse trees", de: "Bäume durchsuchen" },
  recentTrees: {
    ar: "آخر الأشجار المفتوحة",
    en: "Recently opened trees",
    de: "Zuletzt geöffnete Bäume",
  },
  noRecentTrees: {
    ar: "لا توجد أشجار مفتوحة مؤخرًا.",
    en: "No recently opened trees.",
    de: "Keine kürzlich geöffneten Bäume.",
  },
  // Workspace > Desktop menu > Menu groups
  desktopEdit: { ar: "تحرير", en: "Edit", de: "Bearbeiten" },
  desktopSelection: { ar: "تحديد", en: "Selection", de: "Auswahl" },
  desktopView: { ar: "عرض", en: "View", de: "Ansicht" },
  desktopTools: { ar: "أدوات", en: "Tools", de: "Werkzeuge" },
  desktopHelp: { ar: "مساعدة", en: "Help", de: "Hilfe" },
  // Workspace > Desktop menu > Commands and help
  desktopDuplicate: { ar: "تكرار الفرع", en: "Duplicate branch", de: "Zweig duplizieren" },
  desktopPaste: { ar: "لصق", en: "Paste", de: "Einfügen" },
  desktopSettingsOpen: { ar: "جميع الإعدادات", en: "All settings", de: "Alle Einstellungen" },
  desktopExpandCollapse: {
    ar: "فتح أو إغلاق كل الفروع",
    en: "Expand or collapse all branches",
    de: "Alle Zweige aus- oder einklappen",
  },
  desktopViewFormat: {
    ar: "تنسيق العرض الحالي",
    en: "Format current view",
    de: "Aktuelle Ansicht gestalten",
  },
  desktopNodeDelete: { ar: "حذف العقدة", en: "Delete node", de: "Knoten löschen" },
  desktopImportIntoTree: {
    ar: "استيراد إلى الشجرة الحالية",
    en: "Import into current tree",
    de: "In aktuellen Baum importieren",
  },
  desktopMenuDescription: {
    ar: "قوائم العمليات والإعدادات على سطح المكتب، مع الاختصارات المفعّلة.",
    en: "Desktop menus for commands and settings, with active keyboard shortcuts.",
    de: "Desktopmenüs für Aktionen und Einstellungen mit aktiven Tastenkürzeln.",
  },
  desktopTreeSettings: { ar: "إعدادات الشجرة", en: "Tree settings", de: "Baumeinstellungen" },
  // System trees > Layout > Profiles and ordering
  systemLayoutProfile: {
    ar: "واجهة الترتيب",
    en: "Layout to edit",
    de: "Zu bearbeitende Oberfläche",
  },
  systemOperationsOrderHint: {
    ar: "انقل العمليات بين مجموعاتها أو غيّر ترتيبها، ثم احفظ. هذا يغيّر تنظيم الشجرة فقط، لا طريقة تنفيذ العمليات.",
    en: "Move or reorder operations, then save. This changes their organization in this tree, not how the operations run.",
    de: "Verschiebe oder sortiere die Vorgänge und speichere. Das ändert nur die Anordnung in diesem Baum, nicht die Ausführung.",
  },
  systemLayoutDragHint: {
    ar: "اسحب الصف أو البطاقة لتغيير موضعها، أو حدّد عناصر متوافقة وانقلها معًا. على شاشة اللمس، اضغط مطوّلًا قبل السحب. لا تُطبّق التغييرات إلا بعد الحفظ.",
    en: "Drag a row or card to move it, or select compatible items to move them together. On touchscreens, press and hold before dragging. Changes take effect after saving.",
    de: "Ziehe eine Zeile oder Karte an die gewünschte Position oder verschiebe passende Elemente gemeinsam. Auf Touchscreens vor dem Ziehen gedrückt halten. Änderungen gelten erst nach dem Speichern.",
  },
  systemLayoutPrimary: {
    ar: "أدوات العرض الأساسية",
    en: "Primary view tools",
    de: "Primäre Ansichtswerkzeuge",
  },
  systemLayoutSecondary: {
    ar: "أدوات العرض الإضافية",
    en: "Additional view tools",
    de: "Weitere Ansichtswerkzeuge",
  },
  systemLayoutToPrimary: {
    ar: "نقل إلى أدوات العرض الأساسية",
    en: "Move to primary view tools",
    de: "Zu primären Ansichtswerkzeugen verschieben",
  },
  systemLayoutToSecondary: {
    ar: "نقل إلى أدوات العرض الإضافية",
    en: "Move to additional view tools",
    de: "Zu weiteren Ansichtswerkzeugen verschieben",
  },
  // System trees > Layout > Edits, visibility and movement
  systemLayoutPending: {
    ar: "تغييرات ترتيب غير محفوظة",
    en: "Unsaved layout changes",
    de: "Nicht gespeicherte Anordnungsänderungen",
  },
  systemLayoutDiscard: {
    ar: "تجاهل تغييرات الترتيب",
    en: "Discard layout changes",
    de: "Anordnungsänderungen verwerfen",
  },
  systemLayoutHideControl: {
    ar: "إخفاء من الواجهة",
    en: "Hide from the interface",
    de: "Auf der Oberfläche ausblenden",
  },
  systemLayoutShowControl: {
    ar: "إظهار في الواجهة",
    en: "Show in the interface",
    de: "Auf der Oberfläche anzeigen",
  },
  systemLayoutHiddenControl: {
    ar: "مخفي في الواجهة",
    en: "Hidden in the interface",
    de: "Auf der Oberfläche ausgeblendet",
  },
  systemLayoutMoveEarlier: {
    ar: "نقل إلى موضع سابق",
    en: "Move earlier",
    de: "Nach oben verschieben",
  },
  systemLayoutMoveLater: {
    ar: "نقل إلى موضع لاحق",
    en: "Move later",
    de: "Nach unten verschieben",
  },
  // System trees > Layout > Edit, restore and save
  systemEditPositions: {
    ar: "ترتيب عناصر الواجهة",
    en: "Arrange interface elements",
    de: "Oberflächenelemente anordnen",
  },
  systemLayoutHint: {
    ar: "غيّر ترتيب الأزرار ضمن مجموعاتها. لا يسري الترتيب على الواجهة إلا بعد الحفظ.",
    en: "Reorder controls within their groups. The interface only changes after you save.",
    de: "Ordne Steuerelemente innerhalb ihrer Gruppen neu. Die Oberfläche ändert sich erst beim Speichern.",
  },
  systemLayoutRestore: {
    ar: "استعادة المواضع الافتراضية",
    en: "Restore default positions",
    de: "Standardpositionen wiederherstellen",
  },
  systemLayoutEarlier: {
    ar: "قدّم {0} موضعاً",
    en: "Move {0} one position earlier",
    de: "{0} eine Position nach oben verschieben",
  },
  systemLayoutLater: {
    ar: "أخّر {0} موضعاً",
    en: "Move {0} one position later",
    de: "{0} eine Position nach unten verschieben",
  },
  systemLayoutSaved: {
    ar: "حُفظ ترتيب الواجهة.",
    en: "Interface layout saved.",
    de: "Oberflächenanordnung gespeichert.",
  },
  // System trees > Layout > Toolbar surfaces
  systemLayoutToolbarGroups: {
    ar: "مجموعات شريط العمليات (سطح المكتب)",
    en: "Action bar groups (desktop)",
    de: "Aktionsleistengruppen (Desktop)",
  },
  systemLayoutDesktopTools: {
    ar: "أدوات العرض (سطح المكتب)",
    en: "View tools (desktop)",
    de: "Ansichtswerkzeuge (Desktop)",
  },
  systemLayoutCompactTools: {
    ar: "أدوات العرض (الشاشات الصغيرة)",
    en: "View tools (compact screens)",
    de: "Ansichtswerkzeuge (schmale Bildschirme)",
  },
  // Semantic representations of the virtual, read-only interface tree.
  interfaceConditionVisibility: { ar: "الظهور", en: "Visibility", de: "Sichtbarkeit" },
  interfaceVisibilityKind: { ar: "نوع شرط الظهور", en: "Visibility condition type", de: "Typ der Sichtbarkeitsbedingung" },
  interfaceVisibilityDescription: { ar: "وصف شرط الظهور", en: "Visibility condition description", de: "Beschreibung der Sichtbarkeitsbedingung" },
  interfaceActivationKind: { ar: "نوع شرط التفعيل", en: "Activation condition type", de: "Typ der Aktivierungsbedingung" },
  interfaceActivationDescription: { ar: "وصف شرط التفعيل", en: "Activation condition description", de: "Beschreibung der Aktivierungsbedingung" },
  conditionVisibilityVisible: { ar: "ظاهر", en: "Visible", de: "Sichtbar" },
  conditionVisibilityHidden: { ar: "مخفي", en: "Hidden", de: "Ausgeblendet" },
  interfaceConditionVisibilityHint: {
    ar: "تصنيف موثّق وليس حالة العرض اللحظية: ظاهر عند تحقق الشرط، ومخفي في تخطيط الواجهة المحدد عند إخفائه بإعداداتها. الفراغ يعني أن شرط الظهور غير مدقّق أو لا ينطبق.",
    en: "Documented classification, not live visibility: visible when the condition holds; hidden when explicitly hidden in the selected interface layout. Blank means not audited or not applicable.",
    de: "Dokumentierte Einordnung, kein Live-Zustand: sichtbar bei erfüllter Bedingung, ausgeblendet bei expliziter Ausblendung im gewählten Layout. Leer bedeutet ungeprüft oder nicht zutreffend.",
  },
  conditionKindPermission: { ar: "الصلاحيات", en: "Permissions", de: "Berechtigungen" },
  conditionKindAccount: { ar: "الحساب والمصادقة", en: "Account and authentication", de: "Konto und Anmeldung" },
  conditionKindTreeState: { ar: "حالة الشجرة", en: "Tree state", de: "Baumzustand" },
  conditionKindViewLayout: { ar: "العرض والتنسيق", en: "View and layout", de: "Ansicht und Layout" },
  conditionKindSelection: { ar: "التحديد", en: "Selection", de: "Auswahl" },
  conditionKindEditingBusy: { ar: "التحرير والانشغال", en: "Editing and busy state", de: "Bearbeitung und Auslastung" },
  conditionKindProfileSetting: { ar: "الإعدادات ونمط الواجهة", en: "Settings and interface profile", de: "Einstellungen und Oberflächenprofil" },
  conditionKindContext: { ar: "سياق العملية", en: "Operation context", de: "Aktionskontext" },
  conditionKindDataReady: { ar: "جاهزية البيانات", en: "Data readiness", de: "Datenbereitschaft" },
  conditionKindValidation: { ar: "التحقق", en: "Validation", de: "Validierung" },
  conditionKindHistory: { ar: "السجل", en: "History", de: "Verlauf" },
  conditionKindUnverified: { ar: "غير مدقّق", en: "Not audited", de: "Nicht geprüft" },
  conditionKindNoRule: { ar: "لا شرط مستقل", en: "No separate condition", de: "Keine eigene Bedingung" },
  conditionKindNotApplicable: { ar: "لا ينطبق", en: "Not applicable", de: "Nicht zutreffend" },
  interfaceVisibilityCondition: { ar: "شرط الظهور", en: "Visibility condition", de: "Sichtbarkeitsbedingung" },
  interfaceActivationCondition: { ar: "شرط التفعيل", en: "Activation condition", de: "Aktivierungsbedingung" },
  interfacePartLevel: { ar: "جزء من الواجهة", en: "Interface part", de: "Oberflächenteil" },
  interfaceOperationLevel: { ar: "عملية", en: "Operation", de: "Aktion" },
  interfaceOperationDialogLevel: { ar: "مربع حوار للعمليات", en: "Operation dialog", de: "Aktionsdialog" },
  interfaceConfirmationDialogLevel: { ar: "مربع حوار للتأكيد", en: "Confirmation dialog", de: "Bestätigungsdialog" },
  interfaceInformationDialogLevel: { ar: "مربع حوار للمعلومات", en: "Information dialog", de: "Informationsdialog" },
  interfaceSelectionDialogLevel: { ar: "مربع حوار للاختيار", en: "Selection dialog", de: "Auswahldialog" },
  interfaceSuccessMessageLevel: { ar: "رسالة نجاح", en: "Success message", de: "Erfolgsmeldung" },
  interfaceErrorMessageLevel: { ar: "رسالة خطأ", en: "Error message", de: "Fehlermeldung" },
  interfaceWarningMessageLevel: { ar: "رسالة تنبيه", en: "Warning message", de: "Warnmeldung" },
  interfaceInfoMessageLevel: { ar: "رسالة معلومة", en: "Information message", de: "Informationsmeldung" },
  // System trees > Interface > Dialogs
  systemDialogs: { ar: "مربعات الحوار", en: "Dialogs", de: "Dialoge" },
  systemDialogsDescription: {
    ar: "محتوى النوافذ التي يراها المستخدم، مرتّب حسب النافذة والحقول داخلها.",
    en: "User-facing dialog contents, grouped by dialog and its fields.",
    de: "Sichtbare Dialoginhalte, gegliedert nach Dialogen und ihren Feldern.",
  },
  // System trees > Interface > Tree creation fields
  systemDialogTreeDescription: {
    ar: "يحدد اسم الشجرة ونوعها وموقعها ومحتواها الأولي.",
    en: "Sets the tree name, type, location and initial content.",
    de: "Legt Baumname, Typ, Ort und Anfangsinhalt fest.",
  },
  systemTreeTypeFieldDescription: {
    ar: "يحدد نوع البيانات والخصائص المتاحة للشجرة.",
    en: "Determines the data type and the properties available for the tree.",
    de: "Bestimmt den Datentyp und die verfügbaren Eigenschaften.",
  },
  systemExampleField: { ar: "إدراج مثال", en: "Insert an example", de: "Beispiel einfügen" },
  systemExampleFieldDescription: {
    ar: "يملأ الشجرة عند إنشائها بمثال جاهز من نوعها.",
    en: "Fills the new tree with an example for its type.",
    de: "Befüllt den neuen Baum mit einem typgerechten Beispiel.",
  },
  systemFolderFieldDescription: {
    ar: "يحدد مكان العنصر في المكتبة الرئيسية.",
    en: "Sets the item’s location in the main library.",
    de: "Legt den Ort des Elements in der Hauptbibliothek fest.",
  },
  systemTranslationFieldDescription: {
    ar: "يتيح إدخال أسماء مختلفة حسب لغة البيانات.",
    en: "Allows different names for each data language.",
    de: "Erlaubt unterschiedliche Namen je Datensprache.",
  },
  // System trees > Interface > Folders and nodes
  systemDialogFolderDescription: {
    ar: "يحدد اسم المجلد ومكانه ولونه.",
    en: "Sets the folder name, location and color.",
    de: "Legt Name, Ort und Farbe des Ordners fest.",
  },
  systemDialogNodeDescription: {
    ar: "يعرض الحقول الأساسية والخصائص الخاصة بنوع الشجرة.",
    en: "Presents basic fields and properties specific to the tree type.",
    de: "Zeigt Grundfelder und baumtypspezifische Eigenschaften.",
  },
  systemFieldDescription: {
    ar: "حقل يعرض القيمة الحالية ويتيح إدخالها أو تعديلها حسب الإجراء.",
    en: "Shows the current value and accepts input or changes when applicable.",
    de: "Zeigt den aktuellen Wert und ermöglicht je nach Vorgang Eingaben oder Änderungen.",
  },
  systemAttachmentFieldDescription: {
    ar: "يختار الملف المرتبط بالبيانات؛ وقد يعرض التطبيق معاينته حسب نوعه.",
    en: "Selects the data’s file; the app can preview supported file types.",
    de: "Wählt die zugehörige Datei; unterstützte Dateitypen können angezeigt werden.",
  },
  systemNodeFieldsDescription: {
    ar: "يعرض الحقول الخاصة بنوع العقدة والشجرة.",
    en: "Displays fields for the node and tree type.",
    de: "Zeigt Felder für Knoten- und Baumtyp.",
  },
  // System trees > Interface > Properties and card faces
  systemSchemaDescription: {
    ar: "ينظّم أسماء الخصائص وأنواعها وقيمها الافتراضية.",
    en: "Manages property names, types and default values.",
    de: "Verwaltet Namen, Typen und Standardwerte von Eigenschaften.",
  },
  systemDefaultFieldDescription: {
    ar: "يحدد كيفية تعبئة الخاصية مبدئيًا، مثل إدخال قيمة ثابتة أو حسابها.",
    en: "Sets how the property is populated, such as a fixed or calculated value.",
    de: "Legt fest, wie die Eigenschaft vorbelegt wird, etwa mit einem festen oder berechneten Wert.",
  },
  systemCardFacesDescription: {
    ar: "يحدد الحقول التي تظهر على كل وجه من البطاقة.",
    en: "Sets which fields appear on each card face.",
    de: "Legt fest, welche Felder auf jeder Kartenseite erscheinen.",
  },
  // System trees > Interface > Tree operation, transfer and settings dialogs
  systemTreeOpsDescription: {
    ar: "يجمع إجراءات البيانات والنقل والعرض والإدارة.",
    en: "Groups data, transfer, display and administration actions.",
    de: "Gruppiert Daten-, Übertragungs-, Ansichts- und Verwaltungsaktionen.",
  },
  systemImportDialogDescription: {
    ar: "يحدد المصدر وكيف تُطابق حقوله مع حقول الشجرة قبل المعاينة.",
    en: "Sets the source and how its fields are mapped before preview.",
    de: "Legt die Quelle und die Feldzuordnung vor der Vorschau fest.",
  },
  systemExportDialogDescription: {
    ar: "يحدد صيغة الملف ولغته وتنسيق البيانات الناتجة.",
    en: "Sets the format, language and layout of the exported data.",
    de: "Legt Format, Sprache und Gestaltung der exportierten Daten fest.",
  },
  systemSettingsDialogDescription: {
    ar: "يجمع تفضيلات العرض والمكتبة والإدارة المتقدمة.",
    en: "Groups display, library and advanced management preferences.",
    de: "Bündelt Einstellungen für Anzeige, Bibliothek und erweiterte Verwaltung.",
  },
  // System trees > Interface > Account, backup and help dialogs
  systemLoginDialogDescription: {
    ar: "يحتوي حقول الدخول وخيارات إنشاء الحساب واستعادة الدخول.",
    en: "Contains sign-in fields and options to create or recover an account.",
    de: "Enthält Anmeldefelder sowie Optionen zur Kontoerstellung und Wiederherstellung.",
  },
  systemRecoveryDialogDescription: {
    ar: "يتيح طلب استعادة الوصول إلى الحساب أو متابعة ضبط كلمة المرور.",
    en: "Allows a user to request recovery or continue setting a new password.",
    de: "Ermöglicht eine Wiederherstellungsanfrage oder das Zurücksetzen des Passworts.",
  },
  systemUsersDialogDescription: {
    ar: "يعرض بيانات الحسابات وإجراءات الإدارة حسب الصلاحية.",
    en: "Displays accounts and management actions according to permissions.",
    de: "Zeigt Konten und Verwaltungsaktionen entsprechend den Berechtigungen.",
  },
  systemBackupDialogDescription: {
    ar: "ينشئ نسخة احتياطية أو يختار بيانات منها للاستعادة.",
    en: "Creates a backup or selects backed-up data to restore.",
    de: "Erstellt eine Sicherung oder wählt Daten zur Wiederherstellung aus.",
  },
  systemHelpDialogDescription: {
    ar: "يعرض تعريفًا بالتطبيق وطريقة استخدام ميزاته.",
    en: "Introduces the app and how to use its features.",
    de: "Stellt die App und die Nutzung ihrer Funktionen vor.",
  },
  // System trees > Operations > Action groups
  systemHistoryGroup: {
    ar: "سجل التغييرات والحفظ",
    en: "Change history and persistence",
    de: "Änderungsverlauf und Speicherung",
  },
  systemNodeChangesGroup: {
    ar: "إنشاء العقد وتعديلها",
    en: "Node creation and editing",
    de: "Knoten erstellen und bearbeiten",
  },
  systemOrganizeGroup: { ar: "تنظيم الفروع", en: "Branch organization", de: "Zweige organisieren" },
  systemFindGroup: {
    ar: "العثور على العقد وتحديدها",
    en: "Finding and selecting nodes",
    de: "Knoten finden und auswählen",
  },
  systemPresentationGroup: {
    ar: "إعدادات العرض واللغة",
    en: "View and language preferences",
    de: "Ansichts- und Spracheinstellungen",
  },
  systemProcessingGroup: {
    ar: "متابعة التقدّم ونتائج الاختبارات",
    en: "Progress and quiz results",
    de: "Fortschritt und Testergebnisse",
  },
  systemAccessGroup: { ar: "الحساب والوصول", en: "Accounts and access", de: "Konten und Zugriff" },
  // System trees > Workspace > Tree chooser and navigation
  advancedManagementTrees: {
    ar: "أشجار الأصول",
    en: "Origin trees",
    de: "Stammbäume",
  },
  systemDataTransfer: { ar: "نقل البيانات", en: "Data transfer", de: "Datenübertragung" },
  systemLibraryTree: {
    ar: "شجرة المكتبة الرئيسية",
    en: "Main library tree",
    de: "Baum der Hauptbibliothek",
  },
  systemSettingsOperations: {
    ar: "شجرة الإعدادات والعمليات",
    en: "Settings and operations tree",
    de: "Einstellungs- und Aktionsbaum",
  },
  systemTreesLabel: { ar: "أشجار النظام", en: "System trees", de: "Systembäume" },
  systemReturn: {
    ar: "العودة لمساحة العمل",
    en: "Return to workspace",
    de: "Zurück zum Arbeitsbereich",
  },
  // System trees > Workspace > Item settings and source references
  systemNodeSettings: {
    ar: "تعديل الإعداد المرتبط",
    en: "Edit linked setting",
    de: "Verknüpfte Einstellung bearbeiten",
  },
  systemNodeShortcut: { ar: "الاختصار", en: "Shortcut", de: "Tastenkombination" },
  systemNodeValue: { ar: "القيمة الحالية", en: "Current value", de: "Aktueller Wert" },
  systemSourceCheckLabel: { ar: "حالة الملف", en: "File status", de: "Dateistatus" },
  systemSourceUnavailable: {
    ar: "الملف غير متاح في فهرس هذه النسخة",
    en: "File is unavailable in this build’s index",
    de: "Datei fehlt im Index dieser Version",
  },
  systemSourcesNeedReview: {
    ar: "ملفات غير متاحة في فهرس هذه النسخة: {0}",
    en: "Files unavailable in this build’s index: {0}",
    de: "Dateien fehlen im Index dieser Version: {0}",
  },
  systemCatalogUpdate: {
    ar: "نُشرت نسخة أحدث من الأشجار الإدارية. حدّث التطبيق بعد حفظ تعديلاتك.",
    en: "A newer version of the management trees is available. Refresh after saving your changes.",
    de: "Die Verwaltungsbäume wurden aktualisiert. Lade die Anwendung nach dem Speichern deiner Änderungen neu.",
  },
  // System trees > Code tree > File paths and roles
  systemNodePath: { ar: "مسار الملف", en: "File path", de: "Dateipfad" },
  systemFileRole: { ar: "النوع في المشروع", en: "File role", de: "Dateikategorie" },
  systemFileRoleInfrastructure: { ar: "بنية تحتية", en: "Infrastructure", de: "Infrastruktur" },
  systemFileRoleSettings: { ar: "ملف إعدادات", en: "Configuration", de: "Konfiguration" },
  systemFileRoleInterface: { ar: "واجهة", en: "Interface", de: "Oberfläche" },
  systemFileRoleShared: { ar: "مشترك", en: "Shared", de: "Gemeinsam" },
  systemFileRoleDomain: { ar: "قواعد التطبيق", en: "Domain logic", de: "Fachlogik" },
  systemFileRoleServer: {
    ar: "عمليات الخادم وواجهات API",
    en: "Server and APIs",
    de: "Server und APIs",
  },
  systemFileRoleDatabase: { ar: "قاعدة البيانات", en: "Database", de: "Datenbank" },
  systemFileRoleTests: { ar: "ملف اختبارات", en: "Tests", de: "Tests" },
  systemFileRoleDocs: { ar: "توثيق", en: "Documentation", de: "Dokumentation" },
  systemFileRoleAssets: { ar: "وسائط وموارد", en: "Assets", de: "Ressourcen" },
  systemFileRoleTools: {
    ar: "أدوات التطوير",
    en: "Development tools",
    de: "Entwicklungswerkzeuge",
  },
  systemFileRoleFeature: { ar: "منطق المزايا", en: "Feature logic", de: "Funktionslogik" },
  systemFileRoleOther: { ar: "نوع آخر", en: "Other", de: "Sonstige" },
  // System trees > Code tree > File preview and viewer controls
  systemFileNoPreview: {
    ar: "لا تتوفر معاينة لهذا الملف. يمكنك تنزيله وفتحه على جهازك.",
    en: "This file cannot be previewed. Download it to open it on your device.",
    de: "Keine Vorschau verfügbar. Lade die Datei herunter, um sie auf deinem Gerät zu öffnen.",
  },
  systemFileWordPreview: {
    ar: "قد يختلف ترتيب الصفحات وبعض التفاصيل عن ملف Word الأصلي.",
    en: "Pagination and some details may differ from the original Word file.",
    de: "Seitenumbrüche und einzelne Details können von der Word-Datei abweichen.",
  },
  systemFileSheetPreview: {
    ar: "المعاينة تعرض أول 100 سطر و25 عمودًا لكل ورقة.",
    en: "Preview shows up to 100 rows and 25 columns per sheet.",
    de: "Die Vorschau zeigt bis zu 100 Zeilen und 25 Spalten je Blatt.",
  },
  systemFilePreviousPage: { ar: "صفحة PDF السابقة", en: "Previous page", de: "Vorherige Seite" },
  systemFileNextPage: { ar: "صفحة PDF التالية", en: "Next page", de: "Nächste Seite" },
  systemFileZoomIn: { ar: "تكبير", en: "Zoom in", de: "Vergrößern" },
  systemFileZoomOut: { ar: "تصغير", en: "Zoom out", de: "Verkleinern" },
  systemFileFitWidth: { ar: "ملاءمة العرض", en: "Fit width", de: "An Breite anpassen" },
  // System trees > Code tree > File opening and access
  systemFileExtension: { ar: "اللاحقة", en: "File extension", de: "Dateiendung" },
  systemOpenFile: { ar: "فتح الملف داخل أغصان", en: "Open in Aghsan", de: "In Aghsan öffnen" },
  systemNoSelection: {
    ar: "اختر عقدة لمشاهدة بياناتها.",
    en: "Select a node to see its details.",
    de: "Wähle einen Knoten, um seine Details zu sehen.",
  },
  systemLockedStructure: {
    ar: "عقد النظام ثابتة. يمكنك تعديل الإعداد المرتبط في العقد التي تدعم التعديل.",
    en: "System nodes are fixed. Editable nodes let you change their linked setting.",
    de: "Systemknoten sind fest. Bei bearbeitbaren Knoten kannst du die verknüpfte Einstellung ändern.",
  },
  systemCodeRestricted: {
    ar: "معاينة ملفات الكود متاحة لمدير الموقع فقط.",
    en: "Source files are visible to the site administrator only.",
    de: "Quelldateien sind nur für die Website-Verwaltung sichtbar.",
  },
  // System trees > Code tree > Catalog entry types
  systemCodeCatalog: {
    ar: "المجلدات والملفات في نسخة التطبيق المنشورة.",
    en: "Folders and files in the published application build.",
    de: "Ordner und Dateien des veröffentlichten Anwendungs-Builds.",
  },
  systemCodeFolder: {
    ar: "مجلد يجمع ملفات {0}.",
    en: "Folder containing the files for {0}.",
    de: "Ordner mit den Dateien für {0}.",
  },
  systemCodeModule: {
    ar: "وحدة {0} ضمن {1}. افتح الملف لقراءة التنفيذ.",
    en: "The {0} module within {1}. Open the file to read its implementation.",
    de: "Das Modul {0} in {1}. Öffne die Datei, um die Implementierung zu lesen.",
  },
  systemCodeComponent: {
    ar: "مكوّن {0} في واجهة {1}.",
    en: "The {0} component in the {1} UI.",
    de: "Die Komponente {0} in der Oberfläche {1}.",
  },
  systemCodeHook: {
    ar: "منطق React الخاص بـ{0} ضمن {1}.",
    en: "React logic for {0} within {1}.",
    de: "React-Logik für {0} in {1}.",
  },
  systemCodeTests: {
    ar: "اختبارات {0} التي تتحقق من سلوك التطبيق.",
    en: "Tests for {0} that check the application's behavior.",
    de: "Tests für {0}, die das Verhalten der Anwendung prüfen.",
  },
  systemCodeStyle: {
    ar: "قواعد التنسيق والعرض لـ{0}.",
    en: "Layout and styling rules for {0}.",
    de: "Layout- und Stilregeln für {0}.",
  },
  systemCodeDocs: {
    ar: "وثائق المشروع المتعلقة بـ{0}.",
    en: "Project documentation for {0}.",
    de: "Projektdokumentation für {0}.",
  },
  systemCodeApi: {
    ar: "تعريف مسار الخادم الخاص بـ{0}.",
    en: "Server route definition for {0}.",
    de: "Definition der Serverroute für {0}.",
  },
  systemCodeSql: {
    ar: "تعريف أو ترحيل مخطط قاعدة البيانات لـ{0}.",
    en: "Database schema definition or migration for {0}.",
    de: "Datenbankschema oder Migration für {0}.",
  },
  // System trees > Operations > Command descriptions
  systemOpAdd: {
    ar: "ينشئ عقدة في المستوى الحالي.",
    en: "Creates a node at the current level.",
    de: "Erstellt einen Knoten auf der aktuellen Ebene.",
  },
  systemOpSave: {
    ar: "يحفظ تغييرات الشجرة الحالية.",
    en: "Saves changes to the current tree.",
    de: "Speichert Änderungen des aktuellen Baums.",
  },
  systemOpUndo: {
    ar: "يتراجع عن التغيير الأخير؛ والتقدّم يعيده.",
    en: "Undoes the last change; redo reapplies it.",
    de: "Macht die letzte Änderung rückgängig; Wiederholen stellt sie wieder her.",
  },
  systemOpSearch: {
    ar: "يصفّي العقد حسب النص والخصائص المطابقة.",
    en: "Filters nodes by matching text and properties.",
    de: "Filtert Knoten nach passendem Text und passenden Eigenschaften.",
  },
  systemOpDuplicate: {
    ar: "ينشئ نسخة من العقدة وفروعها.",
    en: "Creates a copy of the node and its branches.",
    de: "Kopiert den Knoten und seine Zweige.",
  },
  systemOpSelect: {
    ar: "يحدد العقد الظاهرة للعمل عليها معًا.",
    en: "Selects visible nodes so you can work on them together.",
    de: "Wählt sichtbare Knoten zur gemeinsamen Bearbeitung aus.",
  },
  systemOpMenu: {
    ar: "يفتح الإجراءات المتاحة للعقدة.",
    en: "Opens the available actions for the node.",
    de: "Öffnet die verfügbaren Aktionen für den Knoten.",
  },
  systemOpClip: {
    ar: "ينسخ أو يقص أو يلصق الفروع المحددة.",
    en: "Copies, cuts or pastes the selected branches.",
    de: "Kopiert, schneidet oder fügt ausgewählte Zweige ein.",
  },
  systemOpTransfer: {
    ar: "ينقل بيانات الشجرة بين أغصان وملفات خارجية.",
    en: "Transfers tree data between Aghsan and external files.",
    de: "Überträgt Baumdaten zwischen Aghsan und externen Dateien.",
  },
  systemOpFavorite: {
    ar: "يبدّل عرض العقد المفضّلة مع مراعاة الفلترة الحالية.",
    en: "Toggles favorite nodes while retaining the current filter.",
    de: "Schaltet Favoriten um, ohne den aktuellen Filter zu verlieren.",
  },
  systemOpViews: {
    ar: "يحفظ إعدادات العرض لتسترجعها لاحقًا.",
    en: "Saves view settings for later reuse.",
    de: "Speichert Ansichtseinstellungen zur späteren Wiederverwendung.",
  },
  systemOpTranslation: {
    ar: "يُظهر في الجدول الحقول التي تحتاج إلى ترجمة.",
    en: "Shows table fields that need translation.",
    de: "Zeigt Tabellenfelder mit fehlender Übersetzung.",
  },
  systemOpResults: {
    ar: "يعرض نتيجة الاختبار أو تقدّم المهام حسب نوع الشجرة.",
    en: "Shows quiz results or task progress for the tree type.",
    de: "Zeigt je nach Baumtyp Testergebnisse oder Aufgabenfortschritt.",
  },
  systemOpFull: {
    ar: "يوسّع منطقة العرض ويعيدها لحجمها العادي.",
    en: "Expands the view and restores its normal size.",
    de: "Vergrößert die Ansicht und stellt die normale Größe wieder her.",
  },
  systemOpMove: {
    ar: "ينقل العقدة بين الآباء أو يعيد ترتيبها.",
    en: "Moves a node to another parent or reorders it.",
    de: "Verschiebt einen Knoten zu einem anderen Elternknoten oder ordnet ihn neu.",
  },
  systemOpEdit: {
    ar: "يعدل بيانات العقدة دون تغيير موضعها.",
    en: "Edits node data without moving it.",
    de: "Bearbeitet Knotendaten, ohne den Knoten zu verschieben.",
  },
  systemOpDelete: {
    ar: "يحذف العقدة والفروع التي تحتويها بعد التأكيد.",
    en: "Deletes the node and its branches after confirmation.",
    de: "Löscht nach Bestätigung den Knoten und seine Zweige.",
  },
  // System trees > Interface > Workspace regions
  systemDescriptionWorkspace: {
    ar: "يجمع رأس العمل وشريط العمليات والعرض ولوحة الغرض الحالي.",
    en: "Groups the heading, action bar, view and current object panel.",
    de: "Bündelt Kopfzeile, Aktionsleiste, Ansicht und aktuellen Objektbereich.",
  },
  systemDescriptionHeader: {
    ar: "يعرض هوية التطبيق ويتيح الوصول للسمة واللغة والمعلومات.",
    en: "Shows the app identity and gives access to theme, language and help.",
    de: "Zeigt die App-Identität und bietet Zugriff auf Erscheinungsbild, Sprache und Hilfe.",
  },
  systemDescriptionSidebar: {
    ar: "يعرض المكتبة والمجلدات والأشجار والحساب.",
    en: "Shows the library, folders, trees and account.",
    de: "Zeigt Bibliothek, Ordner, Bäume und Konto.",
  },
  systemDescriptionToolbar: {
    ar: "يضم طرق العرض وأدوات التحديد والفلترة والتحرير.",
    en: "Holds views and selection, filtering and editing tools.",
    de: "Enthält Ansichten und Werkzeuge zum Auswählen, Filtern und Bearbeiten.",
  },
  systemDescriptionDisplay: {
    ar: "يستعمل نفس البيانات في الشجرة والجدول والشبكة والشرائح.",
    en: "Uses the same data in the outline, table, grid and slides.",
    de: "Verwendet dieselben Daten in Baum, Tabelle, Raster und Folien.",
  },
  systemDescriptionObject: {
    ar: "يعرض خصائص العقدة التي تختارها.",
    en: "Shows the properties of the node you select.",
    de: "Zeigt die Eigenschaften des ausgewählten Knotens.",
  },
  // System trees > Interface > Appearance, controls and permissions
  systemDescriptionTheme: {
    ar: "يغيّر ألوان واجهة التطبيق لحسابك.",
    en: "Changes the interface colors for your account.",
    de: "Ändert die Oberflächenfarben für dein Konto.",
  },
  systemDescriptionLocale: {
    ar: "يغيّر لغة عناصر الواجهة دون تعديل بيانات الشجرة.",
    en: "Changes interface language without modifying tree content.",
    de: "Ändert die Oberflächensprache, ohne Bauminhalte zu ändern.",
  },
  systemDescriptionMotion: {
    ar: "يضبط حركة عناصر الواجهة أو يوقفها.",
    en: "Adjusts or turns off interface animations.",
    de: "Passt Oberflächenanimationen an oder schaltet sie aus.",
  },
  systemDescriptionGrouping: {
    ar: "يحدد طريقة ترتيب الأشجار في المكتبة الجانبية.",
    en: "Sets how trees are grouped in the sidebar library.",
    de: "Legt fest, wie Bäume in der Seitenbibliothek gruppiert werden.",
  },
  systemDescriptionGroup: {
    ar: "يحدد ترتيب هذه المجموعة في شريط سطح المكتب.",
    en: "Sets this group's position in the desktop bar.",
    de: "Legt die Position dieser Gruppe in der Desktop-Leiste fest.",
  },
  systemDescriptionUtility: {
    ar: "يضبط موضع الأداة وظهورها حسب نموذج الشاشة.",
    en: "Sets this tool's position and visibility for each display layout.",
    de: "Legt Position und Sichtbarkeit des Werkzeugs je Layout fest.",
  },
  systemDescriptionAccount: {
    ar: "يفتح إعدادات الاسم والبريد والحساب.",
    en: "Opens name, email and account settings.",
    de: "Öffnet Einstellungen für Name, E-Mail und Konto.",
  },
  systemDescriptionAdvanced: {
    ar: "يعرض المكتبة كشجرة من المجلدات والأشجار.",
    en: "Shows the library as a tree of folders and trees.",
    de: "Zeigt die Bibliothek als Baum aus Ordnern und Bäumen.",
  },
  systemPosition: { ar: "الموضع", en: "Position", de: "Position" },
  systemEditable: {
    ar: "مرتبط بإعداد قابل للتعديل",
    en: "Linked to an editable preference",
    de: "Mit bearbeitbarer Einstellung verknüpft",
  },
  systemReadOnly: { ar: "للقراءة فقط", en: "Read only", de: "Schreibgeschützt" },

  // Admin > App setup > Entry points
  appManagement: { ar: "إدارة التطبيق", en: "App management", de: "App-Verwaltung" },
  manageInterface: { ar: "شجرة الواجهات", en: "Interface tree", de: "Oberflächenbaum" },
  manageOperations: { ar: "شجرة العمليات", en: "Operations tree", de: "Aktionsbaum" },
  manageSettings: { ar: "شجرة الإعدادات", en: "Settings tree", de: "Einstellungsbaum" },
  manageCode: { ar: "شجرة الكود", en: "Code tree", de: "Codebaum" },
  manageTests: { ar: "شجرة الاختبارات", en: "Test tree", de: "Testbaum" },
  systemTestCatalog: {
    ar: "الاختبارات المعرّفة في إصدار التطبيق الحالي، للقراءة فقط. لا يعرض هذا السجل نتائج تشغيل الاختبارات.",
    en: "Read-only catalog of tests defined in the current release. This catalog does not report test results.",
    de: "Schreibgeschützter Katalog der im aktuellen Release definierten Tests. Dieser Katalog zeigt keine Testergebnisse.",
  },
  systemTestSuite: { ar: "ملف الاختبارات: {0}", en: "Test file: {0}", de: "Testdatei: {0}" },
  systemTestLegacy: { ar: "مجموعة اختبارات الملف", en: "File-level test suite", de: "Testsuite auf Dateiebene" },
  systemTestCase: { ar: "حالة اختبار: {0}", en: "Test case: {0}", de: "Testfall: {0}" },
  manageAccountScope: {
    ar: "التغييرات تخص واجهتك؛ لا تغيّر بيانات الأشجار أو إعدادات المستخدمين الآخرين.",
    en: "Changes affect your interface, not tree data or other users’ settings.",
    de: "Änderungen betreffen deine Oberfläche, nicht Baumdaten oder Einstellungen anderer Nutzer.",
  },
  // Admin > App setup > Workspace regions and controls
  manageSelection: {
    ar: "التحديد والتنقل",
    en: "Selection and navigation",
    de: "Auswahl und Navigation",
  },
  manageViews: { ar: "طرق العرض", en: "Views", de: "Ansichten" },
  manageEdit: { ar: "عمليات التحرير", en: "Editing actions", de: "Bearbeitungsaktionen" },
  manageToolbar: { ar: "شريط العمليات", en: "Action bar", de: "Aktionsleiste" },
  manageSidebar: { ar: "الشريط الجانبي", en: "Sidebar", de: "Seitenleiste" },
  manageHeader: { ar: "رأس الصفحة", en: "Page header", de: "Seitenkopf" },
  manageViewTools: { ar: "أدوات العرض", en: "View tools", de: "Ansichtswerkzeuge" },
  manageDisplayArea: { ar: "منطقة عرض الشجرة", en: "Tree display area", de: "Baumansicht" },
  // Admin > App setup > Visibility, responsive layouts and order
  manageShow: { ar: "إظهار", en: "Show", de: "Anzeigen" },
  manageCompact: { ar: "موبايل / شاشة مدمجة", en: "Mobile / compact", de: "Mobil / kompakt" },
  manageDesktop: { ar: "سطح المكتب", en: "Desktop", de: "Desktop" },
  manageToolbarPreview: {
    ar: "معاينة شريط العمليات",
    en: "Action bar preview",
    de: "Vorschau der Aktionsleiste",
  },
  manageGroupOrder: {
    ar: "ترتيب المجموعات على سطح المكتب",
    en: "Desktop group order",
    de: "Gruppenreihenfolge am Desktop",
  },
  manageUtilityOrder: {
    ar: "ترتيب أدوات العرض وإظهارها",
    en: "View tool order and visibility",
    de: "Reihenfolge und Sichtbarkeit der Ansichtswerkzeuge",
  },
  manageMoveEarlier: { ar: "تقديم {0}", en: "Move {0} earlier", de: "{0} nach vorne verschieben" },
  manageMoveLater: { ar: "تأخير {0}", en: "Move {0} later", de: "{0} nach hinten verschieben" },
  // Admin > App setup > Feature options and shortcuts
  manageFavorites: { ar: "المفضلة", en: "Favorites", de: "Favoriten" },
  manageResults: {
    ar: "النتائج وتقدّم المهام",
    en: "Results and task progress",
    de: "Ergebnisse und Aufgabenfortschritt",
  },
  manageResultsContext: {
    ar: "تظهر النتائج فقط في أشجار الأسئلة أو المهام.",
    en: "Results only appear in quiz or task trees.",
    de: "Ergebnisse erscheinen nur in Quiz- oder Aufgabenbäumen.",
  },
  manageShortcuts: {
    ar: "اختصارات لوحة المفاتيح",
    en: "Keyboard shortcuts",
    de: "Tastenkombinationen",
  },
  // Admin > App setup > Capability filters
  systemCapabilities: { ar: "إمكانات العنصر", en: "Element capabilities", de: "Elementfunktionen" },
  systemCapabilityAvailable: availableCopy,
  systemCapabilityUnavailable: { ar: "غير متاح", en: "Unavailable", de: "Nicht verfügbar" },
  systemCapabilityHide: { ar: "يمكن إخفاؤه", en: "Can be hidden", de: "Kann ausgeblendet werden" },
  systemCapabilityShortcut: {
    ar: "يمكن تعيين اختصار له",
    en: "Can have a shortcut",
    de: "Tastenkürzel zuweisbar",
  },
  systemCapabilityMove: { ar: "يمكن نقله", en: "Can be moved", de: "Kann verschoben werden" },
  systemCapabilityEdit: {
    ar: "يمكن تعديل إعداده",
    en: "Has an editable setting",
    de: "Einstellung kann geändert werden",
  },
  systemCapabilityFile: {
    ar: "يمكن فتح ملفه",
    en: "Source file can be opened",
    de: "Quelldatei kann geöffnet werden",
  },
  systemCapabilityFilterHint: {
    ar: "اختر ما يجب أن يكون ممكناً في العنصر. ستظهر العناصر التي تحقق كل الخيارات المحددة.",
    en: "Choose what the element must support. Results must match every selected option.",
    de: "Wähle die Funktionen, die ein Element unterstützen soll. Die Ergebnisse müssen alle ausgewählten Optionen erfüllen.",
  },
  systemCapabilityCount: {
    ar: "عدد الخيارات المحددة: {0}",
    en: "Selected options: {0}",
    de: "Ausgewählte Optionen: {0}",
  },
  systemClearCapabilitySelection: {
    ar: "مسح الاختيارات",
    en: "Clear selection",
    de: "Auswahl leeren",
  },
  // Admin > App setup > Shortcut assignment
  systemEditShortcut: {
    ar: "تعيين اختصار لوحة المفاتيح",
    en: "Assign keyboard shortcut",
    de: "Tastenkombination zuweisen",
  },
  manageShortcutDefault: { ar: "الافتراضي: {0}", en: "Default: {0}", de: "Standard: {0}" },
  manageShortcutOff: { ar: "بدون اختصار", en: "No shortcut", de: "Keine Tastenkombination" },
  manageShortcutUsed: { ar: "مخصص لـ{0}", en: "Used by {0}", de: "Belegt durch {0}" },
  manageShortcutNote: {
    ar: "تغيير الاختصار لا يغيّر الزر. أثناء الكتابة تبقى أولوية الاختصارات لحقل النص.",
    en: "Changing a shortcut does not change its button. Text controls retain keyboard priority while typing.",
    de: "Eine geänderte Tastenkombination ändert nicht die Schaltfläche. Beim Schreiben haben Textfelder weiterhin Vorrang.",
  },
  // Admin > App setup > Source browser
  manageCodeNote: {
    ar: "بنية ملفات المشروع من نسخة البناء الحالية، للقراءة فقط. لا تُعرض محتويات الملفات.",
    en: "Project paths from the current build, read-only. File contents are not displayed.",
    de: "Projektpfade aus dem aktuellen Build, schreibgeschützt. Dateiinhalte werden nicht angezeigt.",
  },
  manageFilterFiles: {
    ar: "بحث في مسارات الملفات",
    en: "Search file paths",
    de: "Dateipfade suchen",
  },
  manageFileMatches: { ar: "{0} ملف", en: "{0} files", de: "{0} Dateien" },
  manageSourceFile: { ar: "الملف المصدري", en: "Source file", de: "Quelldatei" },
  manageSourceLoading: {
    ar: "جارٍ تحميل محتوى الملف…",
    en: "Loading file contents…",
    de: "Dateiinhalt wird geladen…",
  },
  manageSourceUnavailable: {
    ar: "تعذّر فتح الملف المصدري.",
    en: "Could not open the source file.",
    de: "Die Quelldatei konnte nicht geöffnet werden.",
  },
  manageSourceEmpty: {
    ar: "هذا الملف فارغ.",
    en: "This file is empty.",
    de: "Diese Datei ist leer.",
  },
  manageNoFiles: {
    ar: "لا توجد ملفات مطابقة.",
    en: "No matching files.",
    de: "Keine passenden Dateien.",
  },
  // Admin > App setup > Apply, protect and duplicate
  manageApply: { ar: "تطبيق التغييرات", en: "Apply changes", de: "Änderungen anwenden" },
  manageReset: { ar: "استعادة الافتراضي", en: "Restore defaults", de: "Standard wiederherstellen" },
  manageApplied: {
    ar: "تم تطبيق إعدادات إدارة التطبيق.",
    en: "App management settings applied.",
    de: "App-Verwaltungseinstellungen übernommen.",
  },
  manageCancelNote: {
    ar: "لا تُطبّق المعاينة أي تغيير قبل الحفظ.",
    en: "Previewing does not apply changes before saving.",
    de: "Die Vorschau übernimmt keine Änderungen vor dem Speichern.",
  },
  manageOperationMenu: {
    ar: "قائمة عمليات العقدة",
    en: "Node actions menu",
    de: "Knotenaktionsmenü",
  },
  manageDuplicate: { ar: "تكرار العقدة", en: "Duplicate node", de: "Knoten duplizieren" },
  manageCopyNode: { ar: "نسخ العقدة", en: "Copy node", de: "Knoten kopieren" },
  manageCutNode: { ar: "قص العقدة", en: "Cut node", de: "Knoten ausschneiden" },
  managePasteNode: { ar: "لصق العقدة", en: "Paste node", de: "Knoten einfügen" },
  manageProtected: {
    ar: "خيارات القراءة فقط لا تغيّر الصلاحيات أو البيانات.",
    en: "Read-only entries do not change permissions or data.",
    de: "Schreibgeschützte Einträge ändern keine Berechtigungen oder Daten.",
  },

  // Training > Tour > Launch, skip and progress
  trainingTour: { ar: "جولة تدريبية", en: "Guided tour", de: "Geführte Tour" },
  trainingExit: { ar: "إنهاء الجولة", en: "Exit tour", de: "Tour beenden" },
  trainingSkip: { ar: "تخطّي الخطوة", en: "Skip step", de: "Schritt überspringen" },
  trainingBegin: { ar: "ابدأ التدريب", en: "Start training", de: "Training starten" },
  trainingProgress: { ar: "الخطوة {0} من {1}", en: "Step {0} of {1}", de: "Schritt {0} von {1}" },
  // Training > Tour > Introduction and basic exercises
  trainingIntroTitle: {
    ar: "جرّب أغصان بأمان",
    en: "Try Aghsan safely",
    de: "Aghsan sicher ausprobieren",
  },
  trainingIntro: {
    ar: "هذه شجرة تدريب منفصلة. جرّب فيها أدوات العرض والتحرير من دون تغيير مكتبتك أو حفظ أي بيانات.",
    en: "This is a practice tree. Try the views and editing tools without changing your library or saving any data.",
    de: "Dies ist ein Übungsbaum. Probiere Ansichten und Werkzeuge aus, ohne deine Bibliothek zu ändern oder Daten zu speichern.",
  },
  trainingExpand: { ar: "وسّع الفرع", en: "Expand a branch", de: "Zweig öffnen" },
  trainingExpandHint: {
    ar: "اضغط سهم الفتح بجانب «{0}» لتظهر العقد الموجودة داخله.",
    en: "Open the arrow next to “{0}” to see its child nodes.",
    de: "Öffne den Pfeil neben „{0}“, um die untergeordneten Knoten anzuzeigen.",
  },
  trainingAdd: { ar: "أضف فرعًا", en: "Add a branch", de: "Zweig hinzufügen" },
  trainingAddHint: {
    ar: "اضغط زر الإضافة (+)، اكتب اسمًا، ثم اضغط «{0}».",
    en: "Press Add (+), enter a name, then select “{0}”.",
    de: "Klicke auf Hinzufügen (+), gib einen Namen ein und wähle „{0}“.",
  },
  trainingMove: { ar: "انقل عقدة", en: "Move a node", de: "Knoten verschieben" },
  trainingMoveHint: {
    ar: "اسحب «{0}» إلى منتصف سطر «{1}» ثم أفلتها. على الهاتف، اضغط مطوّلًا ثم اسحب. يمكنك أيضًا استخدام زر الإدخال والإخراج.",
    en: "Drag “{0}” to the middle of the “{1}” row and release. On a phone, press and hold, then drag. You can also use the indent/outdent button.",
    de: "Ziehe „{0}“ in die Mitte der Zeile „{1}“ und lasse los. Halte den Knoten am Handy zuerst gedrückt. Alternativ kannst du die Schaltfläche zum Ein- und Ausrücken nutzen.",
  },
  trainingViews: { ar: "بدّل بين طرق العرض", en: "Switch between views", de: "Ansichten wechseln" },
  trainingViewsHint: {
    ar: "جرّب الجدول والشبكة والشرائح بأي ترتيب. كل عرض يريك نفس بيانات الشجرة بطريقة مختلفة.",
    en: "Try Table, Grid and Slides in any order. Each view shows the same tree data differently.",
    de: "Probiere Tabelle, Raster und Folien in beliebiger Reihenfolge aus. Jede Ansicht zeigt dieselben Baumdaten anders.",
  },
  trainingSearch: { ar: "ابحث عن عقدة", en: "Find a node", de: "Knoten suchen" },
  trainingSearchHint: {
    ar: "اكتب «{0}» في حقل البحث لترى كيف يصفّي أغصان العقد.",
    en: "Enter “{0}” in the search field to see how Aghsan filters nodes.",
    de: "Gib „{0}“ ins Suchfeld ein, um zu sehen, wie Aghsan die Knoten filtert.",
  },
  // Training > Tour > Completion and restart
  trainingDone: { ar: "انتهت الجولة", en: "Tour complete", de: "Tour abgeschlossen" },
  trainingDoneHint: {
    ar: "يمكنك مواصلة التجربة على هذه الشجرة، أو إنهاء الجولة للعودة إلى مكانك السابق.",
    en: "Keep exploring this practice tree, or exit the tour to return to where you were.",
    de: "Du kannst den Übungsbaum weiter erkunden oder die Tour beenden und zur vorherigen Ansicht zurückkehren.",
  },
  trainingRestart: { ar: "أعد الجولة", en: "Restart tour", de: "Tour neu starten" },
  // Training > Tour > Demonstration tree
  trainingDemoTitle: { ar: "رحلة نهاية الأسبوع", en: "Weekend trip", de: "Wochenendausflug" },
  trainingPlan: { ar: "الخطة", en: "Plan", de: "Planung" },
  trainingPacking: { ar: "التجهيزات", en: "Packing", de: "Packliste" },
  trainingBreakfast: { ar: "الفطور", en: "Breakfast", de: "Frühstück" },
  trainingTrail: { ar: "المشي", en: "Walk", de: "Wanderung" },
  trainingCamera: { ar: "الكاميرا", en: "Camera", de: "Kamera" },
  trainingMap: { ar: "الخريطة", en: "Map", de: "Karte" },
  trainingWater: { ar: "الماء", en: "Water", de: "Wasser" },
  trainingDemoNote: {
    ar: "عنصر تجريبي يمكنك تغييره في الجولة.",
    en: "A practice item you can edit during the tour.",
    de: "Diesen Übungseintrag kannst du während der Tour bearbeiten.",
  },

  // Training > Chapters > Step and group navigation
  trainingGroupProgress: {
    ar: "المجموعة {0} من {1} · الخطوة {2} من {3}",
    en: "Group {0} of {1} · Step {2} of {3}",
    de: "Gruppe {0} von {1} · Schritt {2} von {3}",
  },
  trainingPreviousStep: { ar: "الخطوة السابقة", en: "Previous step", de: "Vorheriger Schritt" },
  trainingNextStep: { ar: "الخطوة التالية", en: "Next step", de: "Nächster Schritt" },
  trainingPreviousGroup: { ar: "المجموعة السابقة", en: "Previous group", de: "Vorherige Gruppe" },
  trainingSkipGroup: { ar: "تخطّي المجموعة", en: "Skip group", de: "Gruppe überspringen" },
  trainingReview: {
    ar: "مراجعة خطوة سبق إنجازها",
    en: "Reviewing a completed step",
    de: "Abgeschlossenen Schritt wiederholen",
  },
  // Training > Chapters > Group labels
  trainingGroupLibrary: {
    ar: "المكتبة والتعرّف على أغصان",
    en: "Library and orientation",
    de: "Bibliothek und Orientierung",
  },
  trainingGroupEditing: { ar: "تحرير الشجرة", en: "Editing your tree", de: "Baum bearbeiten" },
  trainingGroupDisplay: {
    ar: "طرق العرض والفلترة",
    en: "Views and filters",
    de: "Ansichten und Filter",
  },
  trainingGroupSpecial: {
    ar: "أنواع الأشجار والمحتوى",
    en: "Tree types and content",
    de: "Baumtypen und Inhalte",
  },
  trainingGroupData: {
    ar: "الملفات والمشاركة",
    en: "Files and sharing",
    de: "Dateien und Freigabe",
  },
  trainingGroupAccount: {
    ar: "الحساب وإدارة التطبيق",
    en: "Account and app management",
    de: "Konto und App-Verwaltung",
  },
  // Training > Chapters > Library, tree types and workspace
  trainingLibraryTitle: {
    ar: "المكتبة والمجلدات",
    en: "Library and folders",
    de: "Bibliothek und Ordner",
  },
  trainingLibraryHint: {
    ar: "في التطبيق تظهر المكتبة في الشريط الجانبي. جرّب هنا إنشاء شجرة أو مجلد، والبحث وتغيير طريقة عرض المكتبة. هذه مساحة تجريبية ولا تغيّر مكتبتك.",
    en: "In the app, the library lives in the sidebar. Here you can practice adding a tree or folder, searching, and changing the library view without touching your library.",
    de: "In der App befindet sich die Bibliothek in der Seitenleiste. Übe hier, einen Baum oder Ordner anzulegen, zu suchen und die Ansicht zu ändern. Deine echte Bibliothek bleibt unverändert.",
  },
  trainingTypesTitle: { ar: "اختر نوع الشجرة", en: "Choose a tree type", de: "Baumtyp wählen" },
  trainingTypesHint: {
    ar: "اختر المحتوى لتنظيم المواد، والمهام لتتبّع العمل، والأسئلة والأجوبة للاختبارات، والمعرفة لترتيب الأفكار. عند إنشاء شجرة يمكنك البدء بمثال مناسب لنوعها.",
    en: "Use Content for materials, Tasks for tracking work, Questions & answers for quizzes, and Knowledge for ideas. A new tree can start with an example for its type.",
    de: "Nutze Inhalte für Materialien, Aufgaben für Arbeitsabläufe, Fragen und Antworten für Quizze und Wissen für Ideen. Ein neuer Baum kann mit einem Beispiel für seinen Typ beginnen.",
  },
  trainingWorkspaceTitle: {
    ar: "تعرّف على مساحة العمل",
    en: "Get to know the workspace",
    de: "Arbeitsbereich kennenlernen",
  },
  trainingWorkspaceHint: {
    ar: "في أعلى الشجرة اسمها وأدواتها. أسفل الأدوات يظهر مسار العقدة الحالية للرجوع إلى مستوياتها. في العرض الشجري والجدول تبقى بقية الشجرة ظاهرة.",
    en: "The tree name and controls are at the top. The current node’s path lets you go back through levels. In tree and table views the rest of the tree stays visible.",
    de: "Oben stehen Baumname und Werkzeuge. Der Pfad des aktuellen Knotens führt zu den übergeordneten Ebenen zurück. In Baum- und Tabellenansicht bleibt der übrige Baum sichtbar.",
  },
  // Training > Chapters > Selection, editing and history
  trainingSelectionTitle: { ar: "حدّد عقدة", en: "Select a node", de: "Knoten markieren" },
  trainingSelectionHint: {
    ar: "اضغط مربع التحديد بجانب إحدى العقد. يمكنك تحديد عدة عقد أو استخدام مربع تحديد الكل؛ إجراءات التحديد تختلف عن مجرد فتح تفاصيل العقدة.",
    en: "Check the box beside a node. You can select several or use Select all; selecting is separate from opening node details.",
    de: "Markiere das Kästchen neben einem Knoten. Du kannst mehrere Knoten oder alle markieren. Die Markierung ist unabhängig vom Öffnen der Knotendetails.",
  },
  trainingEditTitle: {
    ar: "عدّل عقدة موجودة",
    en: "Edit an existing node",
    de: "Vorhandenen Knoten bearbeiten",
  },
  trainingEditHint: {
    ar: "افتح قائمة النقاط عند أي عقدة واختر «{0}». غيّر الوصف ثم اضغط «{1}».",
    en: "Open the dots menu on any node and choose “{0}”. Change its description, then select “{1}”.",
    de: "Öffne das Punktmenü eines Knotens und wähle „{0}“. Ändere die Beschreibung und bestätige mit „{1}“.",
  },
  trainingHistoryTitle: {
    ar: "جرّب التراجع والإعادة",
    en: "Try undo and redo",
    de: "Rückgängig und Wiederholen ausprobieren",
  },
  trainingHistoryHint: {
    ar: "اضغط «تراجع» لإلغاء آخر تعديل. «إعادة» تعيد التعديل الملغى. لا تُحفظ تمارين الجولة في حسابك.",
    en: "Press Undo to reverse the last edit. Redo restores that edit. No tour exercises are saved to your account.",
    de: "Klicke auf Rückgängig, um die letzte Änderung zurückzunehmen. Wiederholen stellt sie wieder her. Übungen werden nicht in deinem Konto gespeichert.",
  },
  // Training > Chapters > Branches and display modes
  trainingBranchesTitle: {
    ar: "عمليات العقد والفروع",
    en: "Node and branch actions",
    de: "Knoten- und Zweigaktionen",
  },
  trainingBranchesHint: {
    ar: "تضم قائمة العقدة عمليات مثل إضافة شقيق، أو نسخ فرع ونقله، أو حذفه. عند تحديد عدة عقد انتبه لنطاق العملية؛ حذف الفرع يحذف أبناءه أيضًا.",
    en: "The node menu includes actions such as adding a sibling, copying or moving a branch, and deleting. When several nodes are checked, pay attention to the scope. Removing a branch also removes its descendants.",
    de: "Das Knotenmenü bietet etwa das Hinzufügen eines Geschwisterknotens, Kopieren, Verschieben und Löschen. Achte bei Mehrfachauswahl auf den Umfang: Beim Löschen eines Zweigs werden auch seine Unterknoten gelöscht.",
  },
  trainingTableTitle: { ar: "استخدم الجدول", en: "Use the table", de: "Tabelle verwenden" },
  trainingTableHint: {
    ar: "انتقل إلى الجدول. اضغط اسم أحد الأعمدة للفرز. من خيارات الجدول يمكنك إظهار الأعمدة أو تثبيتها وتغيير ترتيبها.",
    en: "Switch to Table. Click a column name to sort. Table options let you show, pin or reorder columns.",
    de: "Wechsle zur Tabelle. Klicke auf einen Spaltennamen, um zu sortieren. In den Tabellenoptionen kannst du Spalten anzeigen, fixieren und neu anordnen.",
  },
  trainingGridTitle: {
    ar: "جرّب الشبكة ووجهي البطاقة",
    en: "Try the grid and card faces",
    de: "Raster und Kartenseiten ausprobieren",
  },
  trainingGridHint: {
    ar: "افتح الشبكة، ثم اضغط عبارة الوجه على بطاقة لقلبها. إعداد تنسيق الشبكة يحدد عدد البطاقات في السطر.",
    en: "Open Grid and press a card’s face label to flip it. Grid formatting controls how many cards fit in a row.",
    de: "Öffne das Raster und klicke auf die Seitenbeschriftung einer Karte, um sie umzudrehen. In der Rasterformatierung stellst du die Karten pro Zeile ein.",
  },
  trainingSlidesTitle: {
    ar: "تنقّل بين الشرائح",
    en: "Navigate through slides",
    de: "Zwischen Folien wechseln",
  },
  trainingSlidesHint: {
    ar: "جرّب زر الشريحة التالية، أو اسحب جانبًا على الهاتف. في الشبكة والشرائح يمكنك دخول الفروع والعودة إلى المستوى السابق.",
    en: "Press Next slide, or swipe sideways on a phone. In Grid and Slides you can enter branches and go back up a level.",
    de: "Klicke auf Nächste Folie oder wische am Handy seitwärts. Im Raster und in den Folien kannst du in Zweige wechseln und eine Ebene zurückgehen.",
  },
  // Training > Chapters > Favorites, saved views and appearance
  trainingFavoriteTitle: {
    ar: "علّم المفضلة واعرضها",
    en: "Mark and filter favorites",
    de: "Favoriten markieren und filtern",
  },
  trainingFavoriteHint: {
    ar: "اضغط نجمة بجانب عقدة، ثم نجمة «المفضلة فقط» فوق الشجرة. يمكن الجمع بين المفضلة وفلتر البحث.",
    en: "Star a node, then use the Favorites only star above the tree. Favorites can be combined with a search filter.",
    de: "Markiere einen Knoten mit dem Stern und aktiviere danach Nur Favoriten über dem Baum. Favoriten lassen sich mit einem Suchfilter kombinieren.",
  },
  trainingSavedTitle: { ar: "احفظ طريقة العرض", en: "Save a view", de: "Ansicht speichern" },
  trainingSavedHint: {
    ar: "افتح «طرق العرض المحفوظة»، سمِّ العرض الحالي واحفظه. يمكن استرجاع إعدادات العرض دون تغيير بيانات الشجرة.",
    en: "Open Saved views, give the current view a name, and save it. Reapplying a view leaves the tree data unchanged.",
    de: "Öffne Gespeicherte Ansichten, benenne die aktuelle Ansicht und speichere sie. Das Anwenden einer Ansicht verändert keine Baumdaten.",
  },
  trainingFormatTitle: {
    ar: "تنسيق العرض وملء الشاشة",
    en: "View formatting and full screen",
    de: "Ansichtsformat und Vollbild",
  },
  trainingFormatHint: {
    ar: "لكل عرض خياراته في شريط الأدوات. زر ملء الشاشة في مساحة العمل يوسّع العرض؛ للخروج اضغط زر التصغير أو Esc من لوحة المفاتيح.",
    en: "Each view has its own format controls. Full screen in the workspace expands the view; use the exit button or Esc to leave.",
    de: "Jede Ansicht hat eigene Formatoptionen. Vollbild im Arbeitsbereich vergrößert die Ansicht; beende es per Schaltfläche oder Esc.",
  },
  // Training > Chapters > Tasks & quiz
  trainingTasksTitle: { ar: "أشجار المهام", en: "Task trees", de: "Aufgabenbäume" },
  trainingTasksHint: {
    ar: "لكل مهمة حالة مثل قيد التنفيذ أو مكتملة أو متوقفة. في الجدول تظهر الحالة في عمودها، ومن رمز التقدّم تستطيع مراجعة إجمالي المهام.",
    en: "A task has a status such as In progress, Done or Blocked. The table shows a status column, and the progress control summarizes the tasks.",
    de: "Eine Aufgabe hat einen Status wie In Arbeit, Erledigt oder Blockiert. Die Tabelle zeigt eine Statusspalte; die Fortschrittsanzeige fasst Aufgaben zusammen.",
  },
  trainingQuizTitle: {
    ar: "أشجار الأسئلة والأجوبة",
    en: "Question and answer trees",
    de: "Fragen- und Antwortbäume",
  },
  trainingQuizHint: {
    ar: "يمكنك إنشاء سؤال بقيمة أو اختيار واحد أو عدة اختيارات. أجب على الوجه الأمامي للبطاقة، واعرض الحل على الوجه الخلفي والنتائج من أداة النتائج.",
    en: "Create an entered-answer, single-choice or multiple-choice question. Answer on the front, review the solution on the back, and open the results tool for scores.",
    de: "Erstelle Fragen mit freier Eingabe, Einfach- oder Mehrfachauswahl. Antworte vorn auf der Karte, prüfe die Lösung hinten und öffne das Ergebniswerkzeug für die Punkte.",
  },
  // Training > Chapters > Files, translations and transfer
  trainingMediaTitle: {
    ar: "الملفات والخصائص",
    en: "Files and properties",
    de: "Dateien und Eigenschaften",
  },
  trainingMediaHint: {
    ar: "يمكن للعقدة أن تتضمن وصفًا وملفًا مثل صورة أو PDF. تُعرَّف خصائص الشجرة مرة واحدة ثم تدخل قيمها لكل عقدة. رفع الملفات معطّل هنا حتى لا يخرج شيء من التدريب.",
    en: "A node can include a description and a file such as an image or PDF. Define tree properties once, then enter values per node. Uploads are disabled in this tour.",
    de: "Ein Knoten kann eine Beschreibung und eine Datei wie ein Bild oder PDF enthalten. Definiere Baumeigenschaften einmal und fülle ihre Werte je Knoten aus. Uploads sind in dieser Tour deaktiviert.",
  },
  trainingTranslationsTitle: {
    ar: "لغة الواجهة ولغة البيانات",
    en: "Interface language and data language",
    de: "Oberflächen- und Datensprache",
  },
  trainingTranslationsHint: {
    ar: "تغيير لغة التطبيق يترجم الأزرار والقوائم. لإضافة ترجمة لاسم أو وصف، افتح رمز ترجمة البيانات داخل مربع التحرير. الترجمة غير المتوفرة ترجع إلى النص الأصلي.",
    en: "Changing the app language translates the controls. Open the data translation icon in an edit dialog to translate a name or description. Missing translations fall back to the original text.",
    de: "Die App-Sprache übersetzt Bedienelemente. Das Übersetzungssymbol im Bearbeitungsdialog übersetzt einen Namen oder eine Beschreibung. Ohne Übersetzung erscheint der Originaltext.",
  },
  trainingImportTitle: {
    ar: "استيراد شجرة أو مكتبة",
    en: "Import a tree or library",
    de: "Baum oder Bibliothek importieren",
  },
  trainingImportHint: {
    ar: "من عمليات الشجرة افتح الاستيراد واختر الملف. راجع المعاينة ومطابقة الحقول قبل التأكيد. لاستيراد ZIP يضم مجلدات وأشجارًا، استخدم عمليات الشجرة في الإدارة المتقدمة.",
    en: "Open Import from tree actions, choose a file, and review the preview and field mapping before confirming. For a ZIP of folders and trees, use tree actions in Advanced management.",
    de: "Öffne Importieren in den Baumaktionen, wähle eine Datei und prüfe Vorschau und Feldzuordnung. Nutze für ZIP-Dateien mit Ordnern und Bäumen die Baumaktionen in der erweiterten Verwaltung.",
  },
  trainingExportTitle: {
    ar: "تصدير شجرة أو مجلدات",
    en: "Export a tree or folders",
    de: "Baum oder Ordner exportieren",
  },
  trainingExportHint: {
    ar: "اختر الصيغة من قائمة التصدير: JSON أو YAML لإعادة الاستخدام، وWord أو PDF للقراءة. في الإدارة المتقدمة يمكن تصدير الأشجار أو المجلدات المحددة أو المكتبة كاملة إلى ZIP.",
    en: "Choose a format in Export: JSON or YAML for reuse, Word or PDF for reading. Advanced management can export selected trees or folders, or the whole library, as a ZIP.",
    de: "Wähle im Export JSON oder YAML zur Wiederverwendung oder Word bzw. PDF zum Lesen. Die erweiterte Verwaltung exportiert ausgewählte Bäume und Ordner oder die gesamte Bibliothek als ZIP.",
  },
  // Training > Chapters > Sharing, settings and privacy
  trainingSharingTitle: {
    ar: "المشاركة والرؤية",
    en: "Sharing and visibility",
    de: "Freigabe und Sichtbarkeit",
  },
  trainingSharingHint: {
    ar: "زر المشاركة يرسل رابط الشجرة وليس بيانات حسابك. انتبه لرؤية الشجرة: نسخ الرابط لا يمنح المستلم صلاحية جديدة، ولا يجعل شجرة خاصة عامة.",
    en: "Share sends a tree link, not your account details. Check the tree’s visibility: copying a link does not grant access or make a private tree public.",
    de: "Teilen sendet einen Baumlink, keine Kontodaten. Prüfe die Sichtbarkeit: Das Kopieren des Links gewährt keinen Zugriff und macht einen privaten Baum nicht öffentlich.",
  },
  trainingAccountHint: {
    ar: "اضغط مكان اسم حسابك أسفل المكتبة لتصل إلى إعدادات الاسم والبريد والأمان. يمكنك استخدام استعادة كلمة المرور عند الحاجة. هذه الجولة لا تغيّر حسابك.",
    en: "Select your account area below the library to open name, email and security settings. Use password recovery if needed. The tour never changes your account.",
    de: "Wähle den Kontobereich unter der Bibliothek für Name, E-Mail und Sicherheit. Bei Bedarf nutze die Passwortwiederherstellung. Die Tour verändert dein Konto nicht.",
  },
  trainingPreferencesTitle: {
    ar: "الإعدادات والاختصارات",
    en: "Preferences and shortcuts",
    de: "Einstellungen und Tastenkürzel",
  },
  trainingPreferencesHint: {
    ar: "من الإعدادات يمكنك تغيير اللغة والمظهر وحركة الواجهة. على الكمبيوتر، تتيح اختصارات لوحة المفاتيح البحث والتعديل، ويمكن تخصيص الاختصارات المتاحة من شجرة العمليات.",
    en: "Settings lets you set language, appearance and motion. On desktop, keyboard shortcuts help you search and edit; available shortcuts can be customized in the operations tree.",
    de: "In den Einstellungen passt du Sprache, Darstellung und Animationen an. Am Desktop helfen Tastenkürzel bei Suche und Bearbeitung. Verfügbare Kürzel lassen sich im Aktionsbaum anpassen.",
  },
  trainingAdvancedTitle: {
    ar: "الإدارة المتقدمة",
    en: "Advanced management",
    de: "Erweiterte Verwaltung",
  },
  trainingAdvancedHint: {
    ar: "من الإعدادات افتح «أشجار الأصول»، ثم اختر «شجرة المكتبة الرئيسية» لترى الأشجار والمجلدات معًا. في التطبيق الفعلي، راجع ما حددته قبل تنفيذ أي عملية.",
    en: "In Settings, open Origin trees and choose Main library tree to see folders and trees together. In the actual app, check the selection before making changes.",
    de: "Öffne in den Einstellungen die Stammbäume und wähle den Baum der Hauptbibliothek. Überprüfe in der echten App vor Änderungen deine Auswahl.",
  },
  trainingSystemTitle: {
    ar: "أشجار إدارة التطبيق",
    en: "App management trees",
    de: "Bäume der App-Verwaltung",
  },
  trainingSystemHint: {
    ar: "تضم «أشجار الأصول» المكتبة الرئيسية والواجهات والإعدادات والعمليات والكود والاختبارات وخصائص الخصائص. تستطيع تعديل الإعدادات المدعومة، أما شجرة الكود فتعرض البنية للقراءة فقط.",
    en: "Origin trees include the main library, interface, settings and operations, code, tests, and properties of properties. Supported settings can be edited. The code tree is read-only.",
    de: "Die Stammbäume umfassen Hauptbibliothek, Oberfläche, Einstellungen und Aktionen, Code, Tests und Eigenschaften der Eigenschaften. Unterstützte Einstellungen lassen sich ändern. Der Codebaum ist schreibgeschützt.",
  },
  trainingPrivacyTitle: {
    ar: "الخصوصية والنسخ الاحتياطي",
    en: "Privacy and backup",
    de: "Datenschutz und Sicherung",
  },
  trainingPrivacyHint: {
    ar: "راجع سياسة الخصوصية قبل مشاركة البيانات الشخصية. من خيارات الحساب والبيانات راجع النسخ المتاحة، أو استخدم تصدير المكتبة للنسخة المحلية. لا تخلط بين حذف عقدة وحذف الحساب.",
    en: "Review the privacy policy before sharing personal data. Check the backups available in account and data settings, or export the library for a local copy. Deleting a node is not the same as deleting an account.",
    de: "Lies die Datenschutzerklärung, bevor du persönliche Daten teilst. Prüfe verfügbare Sicherungen in den Konto- und Dateneinstellungen oder exportiere die Bibliothek lokal. Einen Knoten zu löschen ist nicht dasselbe wie das Konto zu löschen.",
  },

  // UI > Common labels and feedback
  actions: { ar: "العمليات", en: "Actions", de: "Aktionen" },
  anErrorOccurred: { ar: "حدث خطأ.", en: "An error occurred.", de: "Ein Fehler ist aufgetreten." },
  apply: { ar: "تطبيق", en: "Apply", de: "Anwenden" },
  backToPreviousForm: {
    ar: "رجوع للنموذج السابق",
    en: "Back to previous form",
    de: "Zurück zum vorherigen Formular",
  },
  cancel: { ar: "إلغاء", en: "Cancel", de: "Abbrechen" },
  category: { ar: "صنف", en: "Category", de: "Kategorie" },
  close: { ar: "إغلاق", en: "Close", de: "Schließen" },
  color: { ar: "اللون", en: "Color", de: "Farbe" },
  complete: { ar: "إنجاز ", en: "Complete ", de: "Abschließen: " },
  copy: { ar: " — نسخة", en: " — copy", de: " — Kopie" },
  couldNotCompleteTheOperation: {
    ar: "تعذّر تنفيذ العملية.",
    en: "Could not complete the operation.",
    de: "Der Vorgang konnte nicht abgeschlossen werden.",
  },
  defaultFill: { ar: "التعبئة الافتراضية", en: "Default fill", de: "Standardbelegung" },
  description: { ar: "الوصف", en: "Description", de: "Beschreibung" },
  dismissMessage: { ar: "إغلاق الرسالة", en: "Dismiss message", de: "Meldung schließen" },
  g: { ar: "ز", en: "G", de: "G" },
  invalidOperation: { ar: "عملية غير صالحة.", en: "Invalid operation.", de: "Ungültiger Vorgang." },
  item: { ar: "عنصر", en: "Item", de: "Element" },
  jsonRequestRequired: {
    ar: "طلب JSON مطلوب.",
    en: "A JSON request is required.",
    de: "Eine JSON-Anfrage ist erforderlich.",
  },
  name: { ar: "الاسم", en: "Name", de: "Name" },
  nodes: { ar: "عقدة", en: "nodes", de: "Knoten" },
  nodes2: { ar: " عقدة", en: " nodes", de: " Knoten" },
  operationInProgress: {
    ar: "جارٍ تنفيذ العملية…",
    en: "Operation in progress…",
    de: "Vorgang wird ausgeführt…",
  },
  options: { ar: "خيارات", en: "Options", de: "Optionen" },
  private: { ar: "خاصة", en: "Private", de: "Privat" },
  public: { ar: "عامة", en: "Public", de: "Öffentlich" },
  representation: { ar: "التمثيل", en: "Representation", de: "Darstellung" },
  requestFailed: {
    ar: "تعذّر تنفيذ الطلب.",
    en: "The request could not be completed.",
    de: "Die Anfrage konnte nicht ausgeführt werden.",
  },
  requestTooLarge: {
    ar: "الطلب أكبر من الحد المسموح.",
    en: "The request exceeds the size limit.",
    de: "Die Anfrage überschreitet die zulässige Größe.",
  },
  save: { ar: "حفظ", en: "Save", de: "Speichern" },
  saveChanges: { ar: "حفظ التغييرات", en: "Save changes", de: "Änderungen speichern" },
  select: { ar: "تحديد ", en: "Select ", de: "Auswählen " },
  type: { ar: "النوع", en: "Type", de: "Typ" },
  value: { ar: "القيمة", en: "Value", de: "Wert" },
  visibility: { ar: "الرؤية", en: "Visibility", de: "Sichtbarkeit" },
  youCanSaveAPrivateCopyOf2: {
    ar: "يمكنك حفظ نسخة خاصة من الأشجار العامة",
    en: "You can save a private copy of public trees",
    de: "Du kannst eine private Kopie öffentlicher Bäume speichern",
  },

  // Help > Product overview > Introduction and card faces
  aboutAghsanIntro: {
    ar: "أغصان ينظّم أفكارك ومشاريعك في أشجار. قسّم كل موضوع إلى فروع، واعرض البيانات نفسها كشجرة أو جدول أو بطاقات أو شرائح.",
    en: "Aghsan organizes your ideas and projects in trees. Break each topic into branches and see the same data as a tree, table, cards or slides.",
    de: "Mit Aghsan organisierst du Ideen und Projekte in Bäumen. Gliedere Themen in Zweige und zeige dieselben Daten als Baum, Tabelle, Karten oder Folien an.",
  },
  aboutAghsanTitle: { ar: "عن أغصان", en: "About Aghsan", de: "Über Aghsan" },
  downloadUserGuide: {
    ar: "تنزيل دليل الاستخدام (PDF)",
    en: "Download the user guide (PDF)",
    de: "Benutzerhandbuch herunterladen (PDF)",
  },
  userGuideDownloadFailed: {
    ar: "تعذّر تنزيل الدليل. حاول مرة أخرى.",
    en: "Could not download the guide. Try again.",
    de: "Das Handbuch konnte nicht heruntergeladen werden. Versuch es erneut.",
  },
  aboutCardFaces: {
    ar: "خصّص وجهَي البطاقة، واعرض الشرائح بملء الشاشة.",
    en: "Customize both sides of a card and show slides in full screen.",
    de: "Gestalte beide Kartenseiten und zeige Folien im Vollbild an.",
  },
  // Help > Product overview > Workspace
  resizeLibrary: {
    ar: "تغيير عرض الشريط الجانبي",
    en: "Resize the sidebar",
    de: "Breite der Seitenleiste ändern",
  },
  // Help > Product overview > Card settings and modal confirmations
  cardLinkViewSettings: {
    ar: "استخدام إعدادات البطاقات من عرض {0}",
    en: "Use card settings from {0}",
    de: "Karteneinstellungen aus {0} verwenden",
  },
  viewTabSettingsGesture: {
    ar: "الإعدادات: ضغط مطوّل أو نقرتان، أو Alt+Enter",
    en: "Settings: long press, double-click, or Alt+Enter",
    de: "Einstellungen: lange drücken, doppelklicken oder Alt+Enter",
  },
  cardFrontTemplate: {
    ar: "نص الوجه الأمامي", en: "Front text", de: "Text der Vorderseite",
  },
  cardBackTemplate: {
    ar: "نص الوجه الخلفي", en: "Back text", de: "Text der Rückseite",
  },
  cardRestoreDefaults: {
    ar: "استعادة إعدادات البطاقات الافتراضية",
    en: "Restore default card settings",
    de: "Standard-Karteneinstellungen wiederherstellen",
  },
  cardDefaultsRestored: {
    ar: "تمت استعادة إعدادات البطاقات الافتراضية.",
    en: "Default card settings restored.",
    de: "Standard-Karteneinstellungen wiederhergestellt.",
  },
  cardStudio: { ar: "الاستديو", en: "Studio", de: "Studio" },
  cardStudioTap: { ar: "نقرة", en: "Single tap", de: "Einmal tippen" },
  cardStudioHold: { ar: "ضغط مطوّل", en: "Long press", de: "Gedrückt halten" },
  cardStudioDouble: { ar: "نقرتان", en: "Double tap", de: "Doppelt tippen" },
  cardStudioFlip: { ar: "قلب البطاقة", en: "Flip card", de: "Karte umdrehen" },
  cardStudioOpen: { ar: "فتح الملف كاملاً", en: "Open full file", de: "Datei vollständig öffnen" },
  cardStudioNoFile: { ar: "لا يوجد ملف", en: "No file", de: "Keine Datei" },
  cardShowTitle: { ar: "إظهار عنوان البطاقة", en: "Show card title", de: "Kartentitel anzeigen" },
  cardCopySideFrom: { ar: "نسخ من {0}", en: "Copy from {0}", de: "Kopieren von: {0}" },
  cardSideSettingsCopied: {
    ar: "تم نسخ إعدادات الوجه.", en: "Face settings copied.", de: "Seiteneinstellungen kopiert.",
  },
  cardNoSelectedFields: {
    ar: "لم يتم اختيار حقول.", en: "No fields selected.", de: "Keine Felder ausgewählt.",
  },
  cardFacesHelp: { ar: "إعداد وجهي البطاقة", en: "Card face setup", de: "Kartenseiten einrichten" },
  cardFacesHelpSeparate: {
    ar: "اضبط حقول كل وجه ورتّبها، أو انسخ إعدادات وجه إلى الآخر ثم عدّلها.",
    en: "Choose and order each face’s fields, or copy one face to the other and customize it.",
    de: "Wähle die Felder jeder Seite und ihre Reihenfolge oder kopiere die Einstellungen und passe sie an.",
  },
  confirmCloseAghsan: { ar: "بدّك تسكّر أغصان؟", en: "Close Aghsan?", de: "Aghsan schließen?" },
  appConfirmTitle: { ar: "تأكيد", en: "Confirm", de: "Bestätigen" },
  exportOtherOptions: {
    ar: "خيارات التصدير الأخرى",
    en: "Other export options",
    de: "Weitere Exportoptionen",
  },
  // Help > Articles > Fields, language and documents
  aboutColumnWidths: {
    ar: "اضبط عرض أعمدة الجدول بالسحب لتوسيع التفاصيل المهمة أو توفير المساحة.",
    en: "Drag to resize table columns and give important details more room.",
    de: "Passe die Breite der Tabellenspalten durch Ziehen an und gib wichtigen Details mehr Platz.",
  },
  aboutCustomFields: {
    ar: "أضف حقولًا مخصّصة مثل السعر أو الكمية، واحسب المجموع تلقائيًا من العناصر الفرعية.",
    en: "Add custom fields such as price or quantity, and automatically total values from child items.",
    de: "Ergänze eigene Felder wie Preis oder Menge und summiere Werte aus untergeordneten Elementen automatisch.",
  },
  aboutDataTranslation: {
    ar: "أضف ترجمات لأسماء المجلدات والأشجار وللنصوص والخصائص عند الإضافة أو التعديل أو استيراد البيانات، من دون تغيير النص الأصلي.",
    en: "Add translations for folder and tree names, text and properties while creating, editing or importing data, without changing the original.",
    de: "Übersetze Ordner- und Baumnamen, Texte und Eigenschaften beim Erstellen, Bearbeiten oder Importieren, ohne das Original zu verändern.",
  },
  aboutDetails: {
    ar: "أعطِ كل عنصر التفاصيل التي يحتاجها",
    en: "Give each item the details it needs",
    de: "Ergänze die passenden Details",
  },
  aboutExport: {
    ar: "صدّر محتواك إلى Word أو PDF أو ملف نصّي، واحفظ نسخة احتياطية لاستعادتها لاحقًا.",
    en: "Export content to Word, PDF or a text file, and keep a backup you can restore later.",
    de: "Exportiere Inhalte als Word-, PDF- oder Textdatei und erstelle eine Sicherung, die du später wiederherstellen kannst.",
  },
  // Help > Articles > Views, import, library and attachments
  aboutFourViews: {
    ar: "الشجرة لفهم العلاقات، والشبكة لتصفّح البطاقات، والجدول لمقارنة التفاصيل، والشرائح للتركيز على بطاقة واحدة.",
    en: "Use the tree to see relationships, the grid to browse cards, the table to compare details, or slides to focus on one card.",
    de: "Die Baumansicht zeigt Zusammenhänge, das Raster zeigt Karten, die Tabelle erleichtert den Vergleich, und in der Folienansicht steht eine Karte im Mittelpunkt.",
  },
  aboutImport: {
    ar: "استورد البيانات وعاينها قبل إضافتها، وحدّد أين يذهب كل حقل.",
    en: "Import data, preview it before adding it, and choose where each field goes.",
    de: "Importiere Daten, prüfe sie in der Vorschau und ordne jedes Feld dem passenden Ziel zu.",
  },
  aboutLanguages: {
    ar: "شارك أشجارك أو انشرها، واستخدم الواجهة بالعربية أو الألمانية أو الإنجليزية، مع إمكانية إضافة لغات أخرى.",
    en: "Share or publish trees, and use the interface in Arabic, German or English, with the option to add more languages.",
    de: "Teile oder veröffentliche deine Bäume und nutze die Oberfläche auf Arabisch, Deutsch oder Englisch. Weitere Sprachen kannst du hinzufügen.",
  },
  aboutLibrary: {
    ar: "جمّع أشجارك في مجلدات، وأعد ترتيبها بالسحب والإفلات.",
    en: "Group trees in folders and reorder them by dragging and dropping.",
    de: "Sammle Bäume in Ordnern und sortiere sie per Drag-and-drop.",
  },
  aboutMedia: {
    ar: "أرفق صورًا وفيديوهات وملفات صوتية وPDF.",
    en: "Attach images, videos, audio files and PDFs.",
    de: "Hänge Bilder, Videos, Audiodateien und PDFs an.",
  },
  // Help > Articles > Organization, tracking and search
  aboutOrganize: {
    ar: "نظّم ما يهمّك",
    en: "Organize what matters",
    de: "Ordne, was dir wichtig ist",
  },
  aboutProgress: {
    ar: "تابع تقدّمك واختبر معرفتك",
    en: "Track progress and test your knowledge",
    de: "Verfolge deinen Fortschritt und prüfe dein Wissen",
  },
  aboutQuestionTypes: {
    ar: "أنشئ أسئلة بإجابة مكتوبة، أو خيار صحيح واحد، أو أكثر من خيار صحيح.",
    en: "Create questions with a written answer, one correct choice or several correct choices.",
    de: "Erstelle Fragen mit Freitextantwort, einer richtigen Auswahl oder mehreren richtigen Antworten.",
  },
  aboutQuizResults: {
    ar: "راجع التصحيح والتعليل، وشاهد مجموع العلامات والنجاح حسب كل قسم وعلى مستوى الاختبار كاملًا.",
    en: "Review corrections and explanations, and see scores and pass results for each section and the full quiz.",
    de: "Prüfe Korrekturen und Erklärungen und sieh die Punktzahl sowie das Bestehen je Abschnitt und für das gesamte Quiz.",
  },
  aboutSearchAndFavorites: {
    ar: "ابحث وفرز وصفِّ النتائج، واحفظ طريقة العرض وأضف العناصر المهمة إلى المفضّلة.",
    en: "Search, sort and filter results, save views, and add important items to favorites.",
    de: "Durchsuche, sortiere und filtere Ergebnisse, speichere Ansichten und markiere wichtige Elemente als Favoriten.",
  },
  // Help > Articles > Sharing, templates and view settings
  aboutSharing: {
    ar: "خذ محتواك معك وشاركه",
    en: "Take your content with you and share it",
    de: "Nimm deine Inhalte mit und teile sie",
  },
  aboutTaskTracking: {
    ar: "اعرف ما لم يبدأ، وما هو قيد التنفيذ، وما اكتمل أو تعثّر.",
    en: "See which tasks are to do, in progress, done or blocked.",
    de: "Sieh, welche Aufgaben offen, in Arbeit, erledigt oder blockiert sind.",
  },
  aboutTemplates: {
    ar: "ابدأ من الصفر أو اختر مثالًا جاهزًا يناسب نوع الشجرة.",
    en: "Start from scratch or choose an example for your tree type.",
    de: "Beginne mit einem leeren Baum oder wähle ein passendes Beispiel.",
  },
  aboutTranslationReview: {
    ar: "اختر لغة في مكان العمل لتظهر النصوص غير المترجمة بالرمادي داخل الجدول فقط، بما فيه جدول الإدارة المتقدمة.",
    en: "Choose a language in the workspace to see untranslated text in gray only within the table, including in Advanced Management.",
    de: "Wähle im Arbeitsbereich eine Sprache, um fehlende Übersetzungen nur in der Tabelle grau hervorzuheben, auch in der erweiterten Verwaltung.",
  },
  aboutTreeTypes: {
    ar: "أنشئ أشجارًا للملاحظات أو المهام أو المعرفة أو الاختبارات.",
    en: "Create trees for notes, tasks, knowledge or quizzes.",
    de: "Erstelle Bäume für Notizen, Aufgaben, Wissen oder Quizfragen.",
  },
  aboutViews: {
    ar: "شاهد نفس المحتوى بأربع طرق",
    en: "See the same content four ways",
    de: "Betrachte dieselben Inhalte in vier Ansichten",
  },
  aboutViewSync: {
    ar: "تنقّل بين العروض من دون أن تفقد العنصر الذي كنت تتصفّحه.",
    en: "Switch views without losing track of the selected item.",
    de: "Wechsle die Ansicht, ohne das ausgewählte Element aus dem Blick zu verlieren.",
  },
  // Help > Home > Product identity and getting started
  aghsan: { ar: "أغصان", en: "Aghsan", de: "Aghsan" },
  closeInformation: {
    ar: "إغلاق المعلومات",
    en: "Close information",
    de: "Informationen schließen",
  },
  connectYourKnowledge: {
    ar: "اربط فروع معرفتك",
    en: "Connect your knowledge",
    de: "Wissen miteinander verbinden",
  },
  createYourFirstTree: {
    ar: "أنشئ شجرتك الأولى",
    en: "Create your first tree",
    de: "Ersten Baum erstellen",
  },
  discoverObjectDetails: {
    ar: "اكتشف تفاصيل الأشياء",
    en: "Discover object details",
    de: "Objektdetails entdecken",
  },
  editsRemainLocalUntilSaveUndoRedo: {
    ar: "التعديلات محلية إلى أن تضغط حفظ. التراجع والتقدم يعملان داخل جلسة التحرير حتى 50 خطوة. حفظ باسم ينشئ شجرة خاصة مستقلة؛ وحفظ بفلتر يحفظ العقد الظاهرة وأسلافها.",
    en: "Edits remain local until Save. Undo/redo is available within the editing session; large trees retain fewer history entries. Save as creates a private copy; filtered copies preserve matching nodes and ancestors.",
    de: "Änderungen bleiben bis zum Speichern lokal. Rückgängig/Wiederholen gilt innerhalb der Sitzung; große Bäume behalten weniger Verlaufseinträge. Speichern unter erstellt eine private Kopie; gefilterte Kopien behalten passende Knoten und deren Vorfahren.",
  },
  editsRemainLocalUntilSaveUndoRedo2: {
    ar: "التعديلات محلية إلى أن تضغط حفظ. التراجع والتقدم يعملان داخل جلسة التحرير، مع تقليل سجل الخطوات للأشجار الكبيرة. حفظ باسم ينشئ شجرة خاصة مستقلة؛ وحفظ بفلتر يحفظ العقد المطابقة وأسلافها.",
    en: "Edits remain local until Save. Undo/redo is available within the editing session; large trees retain fewer history entries. Save as creates a private copy; filtered copies preserve matching nodes and ancestors.",
    de: "Änderungen bleiben bis zum Speichern lokal. Rückgängig/Wiederholen gilt innerhalb der Sitzung; große Bäume behalten weniger Verlaufseinträge. Speichern unter erstellt eine private Kopie; gefilterte Kopien behalten passende Knoten und deren Vorfahren.",
  },
  enterDataManuallyUseChatOrImport: {
    ar: "الكتابة اليدوية، المحادثة، أو الاستيراد من ملف. ستتم معاينة البيانات قبل حفظها.",
    en: "Enter data manually, use chat, or import a file. Data is previewed before saving.",
    de: "Daten manuell eingeben, den Chat verwenden oder eine Datei importieren. Vor dem Speichern erscheint eine Vorschau.",
  },
  everyIdeaStartsWithABranch: {
    ar: "كل فكرة تبدأ بغصن",
    en: "Every idea starts with a branch",
    de: "Jede Idee beginnt mit einem Zweig",
  },
  expandCategoriesToShowDescendantsInThe: {
    ar: "افتح الأصناف لإظهار فروعها في الجدول.",
    en: "Expand categories to show descendants in the table.",
    de: "Klappe Kategorien auf, um Unterknoten in der Tabelle zu sehen.",
  },
  giveYourIdeas: { ar: "امنح أفكارك", en: "Give your ideas", de: "Gib deinen Ideen" },
  // Help > Home > Workspace guidance and tree creation
  home: { ar: "الصفحة الرئيسية", en: "Home", de: "Startseite" },
  homeTreeSummary: {
    ar: "نظّم المحتوى والمهام والأسئلة والمعرفة في أشجار مترابطة.",
    en: "Organize content, tasks, questions, and knowledge in connected trees.",
    de: "Organisiere Inhalte, Aufgaben, Fragen und Wissen in verbundenen Bäumen.",
  },
  howToUseAghsan: {
    ar: "كيف تستخدم أغصان؟",
    en: "How to use Aghsan",
    de: "So verwendest du Aghsan",
  },
  layersOpensTheNextLevelSettingsShows: {
    ar: "الطبقات تدخل إلى العمق التالي، والإعدادات تعرض خصائص الغرض، والنقاط تفتح العمليات. اسحب عقدة فوق أخرى لنقلها إلى داخلها، واستخدم «نقل أو إعادة ترتيب» للتحكم الدقيق أو العودة إلى الجذر.",
    en: "Layers opens the next level, settings shows object properties, and dots opens operations. Drag a node onto another to nest it, or use Move or reorder for precise control.",
    de: "Ebenen öffnet die nächste Ebene, Einstellungen zeigt Objekteigenschaften und Punkte öffnet Aktionen. Ziehe einen Knoten auf einen anderen oder nutze Verschieben oder umsortieren für präzise Kontrolle.",
  },
  moveFromTheBigPictureToThe: {
    ar: "انتقل من الصورة الكبيرة إلى أدق التفاصيل.",
    en: "Move from the big picture to the smallest details.",
    de: "Wechsle vom Überblick bis ins kleinste Detail.",
  },
  organizeTasksContentPropertiesAndKnowledgeInto: {
    ar: "نظّم المهام والمحتوى والخصائص والمعرفة في أشجار مترابطة.",
    en: "Organize tasks, content, properties and knowledge into connected trees.",
    de: "Organisiere Aufgaben, Inhalte, Eigenschaften und Wissen in verbundenen Bäumen.",
  },
  putEveryItemInItsPlace: {
    ar: "ضع كل عنصر في مكانه",
    en: "Put every item in its place",
    de: "Jedes Element an seinen Platz bringen",
  },
  // Help > Home > Feature summaries and guide
  roomToGrow: { ar: "مساحة لتنمو.", en: "room to grow.", de: "Raum zum Wachsen." },
  savingAndEditing: {
    ar: "الحفظ والتحرير",
    en: "Saving and editing",
    de: "Speichern und Bearbeiten",
  },
  siteTitle: {
    ar: "أغصان | التمثيل الشجري للبيانات",
    en: "Aghsan | Tree Data Representation",
    de: "Aghsan | Baumdarstellung von Daten",
  },
  startWithANewTree: {
    ar: "ابدأ بشجرة جديدة.",
    en: "Start with a new tree.",
    de: "Beginne mit einem neuen Baum.",
  },
  startWithATasksContentPropertiesOr: {
    ar: "ابدأ بشجرة من نوع مهام أو محتوى أو خصائص أو معرفة. كل شجرة خاصة بحسابك إلى أن يوافق الأدمن على نشرها.",
    en: "Start with a Tasks, Content, Properties or Knowledge tree. Trees stay private until an administrator approves publication.",
    de: "Beginne mit einem Aufgaben-, Inhalts-, Eigenschaften- oder Wissensbaum. Bäume bleiben privat, bis ein Administrator die Veröffentlichung genehmigt.",
  },
  theThreeButtons: { ar: "الأزرار الثلاثة", en: "The three buttons", de: "Die drei Schaltflächen" },
  treeCreationExampleInfo: {
    ar: "يمكنك البدء بشجرة فارغة، أو إضافة مثال جاهز وتخصيصه، أو استيراد شجرة من ملف.",
    en: "Start with an empty tree, add and customize a sample, or import a tree from a file.",
    de: "Beginne mit einem leeren Baum, passe ein Beispiel an oder importiere einen Baum aus einer Datei.",
  },
  treeCreationInfo: {
    ar: "معلومات إنشاء الشجرة",
    en: "About creating a tree",
    de: "Informationen zur Baumerstellung",
  },
  turnGoalsIntoSteps: {
    ar: "حوّل الأهداف إلى خطوات",
    en: "Turn goals into steps",
    de: "Ziele in Schritte verwandeln",
  },
  userGuide: { ar: "دليل الاستخدام", en: "User guide", de: "Anleitung" },

  // Examples > Samples > Content, tasks and knowledge vocabulary
  exampleAdapters: { ar: "محولات", en: "Adapters", de: "Adapter" },
  exampleAddCategoryProgrammingOrAddItem: {
    ar: "مثال: أضف صنف «البرمجة» أو أضف عنصر «Java» تحت «البرمجة».",
    en: "Example: add category “Programming” or add item “Java” under “Programming”.",
    de: "Beispiel: erstelle Kategorie „Programmierung“ oder füge Element „Java“ unter „Programmierung“ hinzu.",
  },
  exampleArrival: {
    ar: "الوصول إلى المحطة",
    en: "Arrive at the station",
    de: "Ankunft am Bahnhof",
  },
  exampleArrivalNote: {
    ar: "اختاروا نقطة لقاء عند باب المحطة قبل بدء الجولة.",
    en: "Pick a meeting point at the station entrance before the walk.",
    de: "Vereinbart vor dem Rundgang einen Treffpunkt am Bahnhofseingang.",
  },
  exampleBackupNote: {
    ar: "إذا أمطرت، استبدل الجولة الخارجية بزيارة المتحف.",
    en: "If it rains, swap the outdoor walk for a museum visit.",
    de: "Bei Regen den Spaziergang durch einen Museumsbesuch ersetzen.",
  },
  exampleBackupPlan: { ar: "الخطة البديلة", en: "Backup plan", de: "Ausweichplan" },
  exampleBlockedNote: {
    ar: "بانتظار الموافقة على النص النهائي.",
    en: "Waiting for approval of the final copy.",
    de: "Wartet auf die Freigabe des endgültigen Textes.",
  },
  exampleCables: { ar: "كابلات", en: "Cables", de: "Kabel" },
  exampleCommunication: { ar: "تبادل البيانات", en: "Data exchange", de: "Datenaustausch" },
  // Examples > Samples > Template hints and initial nodes
  exampleContentHint: {
    ar: "رحلة ليوم واحد، فيها تسع شرائح مصوّرة ضمن فرع واحد. بدون تحديد تبدأ بشجرة فارغة.",
    en: "A day trip with nine illustrated slides in one branch. Leave unchecked to start empty.",
    de: "Ein Tagesausflug mit neun bebilderten Folien in einem Zweig. Ohne Häkchen startest du mit einem leeren Baum.",
  },
  exampleCss: { ar: "CSS", en: "CSS", de: "CSS" },
  exampleCssNote: {
    ar: "يحدد المظهر والتخطيط، مثل الألوان والمسافات.",
    en: "Controls appearance and layout, including colors and spacing.",
    de: "Bestimmt das Aussehen und Layout, etwa Farben und Abstände.",
  },
  exampleDrawer: { ar: "درج", en: "Drawer", de: "Schublade" },
  exampleElectronics: { ar: "الإلكترونيات", en: "Electronics", de: "Elektronik" },
  exampleFrontend: {
    ar: "بنية الصفحة ومظهرها",
    en: "Page structure and appearance",
    de: "Seitenstruktur und Gestaltung",
  },
  exampleGarden: { ar: "تمشاية في الحديقة", en: "Garden walk", de: "Spaziergang im Garten" },
  exampleGardenNote: {
    ar: "اتبعوا الممر الدائري حتى ترجعوا لنقطة البداية.",
    en: "Follow the loop trail back to the entrance.",
    de: "Folgt dem Rundweg zurück zum Eingang.",
  },
  exampleHtml: { ar: "HTML", en: "HTML", de: "HTML" },
  exampleHtmlNote: {
    ar: "يحدد بنية محتوى الصفحة مثل العناوين والفقرات.",
    en: "Structures page content, such as headings and paragraphs.",
    de: "Strukturiert Seiteninhalte wie Überschriften und Absätze.",
  },
  exampleHttp: { ar: "HTTP", en: "HTTP", de: "HTTP" },
  exampleHttpNote: {
    ar: "ينقل الطلبات والردود بين المتصفح والخادم.",
    en: "Carries requests and responses between the browser and the server.",
    de: "Überträgt Anfragen und Antworten zwischen Browser und Server.",
  },
  exampleInventory: { ar: "جرد المستلزمات", en: "Supply inventory", de: "Materialinventar" },
  exampleJson: { ar: "JSON", en: "JSON", de: "JSON" },
  exampleJsonNote: {
    ar: "صيغة نصية لتبادل البيانات المنظّمة.",
    en: "A text format for exchanging structured data.",
    de: "Ein Textformat für den Austausch strukturierter Daten.",
  },
  // Examples > Samples > Knowledge and trip nodes
  exampleKnowledgeHint: {
    ar: "ملاحظات عن أساسيات الويب مرتبة حسب الموضوع. بدون تحديد تبدأ بشجرة فارغة.",
    en: "Web basics organized by topic. Leave unchecked to start empty.",
    de: "Nach Themen geordnete Notizen zu Web-Grundlagen. Ohne Häkchen startest du mit einem leeren Baum.",
  },
  exampleLaunch: {
    ar: "المراجعة والنشر",
    en: "Review and launch",
    de: "Prüfung und Veröffentlichung",
  },
  exampleLayout: { ar: "صمّم تخطيط الصفحة", en: "Design the layout", de: "Layout entwerfen" },
  exampleLookout: {
    ar: "إطلالة آخر النهار",
    en: "Late afternoon lookout",
    de: "Aussicht am späten Nachmittag",
  },
  exampleLookoutNote: {
    ar: "خلّوا آخر وقفة بمكان مفتوح يطلّ على المدينة.",
    en: "Make the last stop somewhere with an open view of town.",
    de: "Plant den letzten Halt an einem Ort mit freiem Blick auf die Stadt.",
  },
  exampleLunch: { ar: "استراحة الغداء", en: "Lunch break", de: "Mittagspause" },
  exampleLunchNote: {
    ar: "اترك وقتًا كافيًا بين الزيارة والعودة.",
    en: "Leave enough time between the visit and the return trip.",
    de: "Plane genug Zeit zwischen dem Besuch und der Rückfahrt ein.",
  },
  exampleMap: { ar: "خريطة بدون إنترنت", en: "Offline map", de: "Offline-Karte" },
  exampleMuseum: { ar: "زيارة المتحف", en: "Museum visit", de: "Museumsbesuch" },
  exampleMuseumNote: {
    ar: "اختاروا قاعة واحدة إذا كان الوقت ضيّق.",
    en: "Pick one gallery if time is short.",
    de: "Wenn die Zeit knapp ist, wählt einen Ausstellungsraum aus.",
  },
  exampleNotebooks: { ar: "دفاتر", en: "Notebooks", de: "Notizbücher" },
  exampleOfficeSupplies: { ar: "مستلزمات المكتب", en: "Office supplies", de: "Büromaterial" },
  exampleOldTown: {
    ar: "جولة في المدينة القديمة",
    en: "Old town walk",
    de: "Rundgang durch die Altstadt",
  },
  exampleOldTownNote: {
    ar: "ابدؤوا بالساحة الرئيسية ولفّوا بالأزقة المحيطة.",
    en: "Start at the main square and explore the surrounding lanes.",
    de: "Beginnt am Hauptplatz und erkundet die umliegenden Gassen.",
  },
  examplePacking: { ar: "قائمة الأغراض", en: "Packing list", de: "Packliste" },
  examplePens: { ar: "أقلام", en: "Pens", de: "Stifte" },
  examplePlan: { ar: "برنامج الرحلة", en: "Itinerary", de: "Tagesplan" },
  examplePreparation: { ar: "التحضير", en: "Preparation", de: "Vorbereitung" },
  // Examples > Samples > Properties, publishing and trip notes
  examplePropertiesHint: {
    ar: "جرد بسيط مع كمية تُجمع تلقائيًا وقائمة لأماكن التخزين. بدون تحديد تبدأ بشجرة فارغة.",
    en: "An inventory with automatic quantity totals and a storage dropdown. Leave unchecked to start empty.",
    de: "Eine Inventarliste mit automatischen Mengensummen und einer Auswahlliste für Lagerorte. Ohne Häkchen startest du mit einem leeren Baum.",
  },
  examplePublish: { ar: "انشر الصفحة", en: "Publish the page", de: "Seite veröffentlichen" },
  exampleQuantity: { ar: "الكمية", en: "Quantity", de: "Menge" },
  exampleReturn: { ar: "قطار العودة", en: "Train home", de: "Rückfahrt mit dem Zug" },
  exampleReturnNote: {
    ar: "ارجعوا للمحطة قبل موعد القطار بوقت كافي.",
    en: "Get back to the station before the train is due.",
    de: "Kehrt rechtzeitig vor der Abfahrt zum Bahnhof zurück.",
  },
  exampleReview: {
    ar: "اختبر العرض على الهاتف",
    en: "Check the mobile layout",
    de: "Darstellung auf dem Handy prüfen",
  },
  exampleRiver: { ar: "الجسر والنهر", en: "Bridge and river", de: "Brücke und Fluss" },
  exampleRiverNote: {
    ar: "خذوا استراحة قصيرة عند النهر والتقطوا صورة للجسر.",
    en: "Pause by the river and take a photo of the bridge.",
    de: "Macht am Fluss eine kurze Pause und fotografiert die Brücke.",
  },
  exampleScope: {
    ar: "حدّد محتوى الصفحة",
    en: "Define the page content",
    de: "Seiteninhalte festlegen",
  },
  exampleShelf: { ar: "رف", en: "Shelf", de: "Regal" },
  exampleStorage: { ar: "مكان التخزين", en: "Storage location", de: "Lagerort" },
  exampleTasksHint: {
    ar: "مشروع صغير فيه مهام بالحالات الأربع. بدون تحديد تبدأ بشجرة فارغة.",
    en: "A small project with tasks in all four states. Leave unchecked to start empty.",
    de: "Ein kleines Projekt mit Aufgaben in allen vier Statusstufen. Ohne Häkchen startest du mit einem leeren Baum.",
  },
  exampleTrain: { ar: "القطار", en: "Train", de: "Zugfahrt" },
  exampleTrainNote: {
    ar: "قارن مواعيد الذهاب والعودة قبل تثبيت الخطة.",
    en: "Compare departure and return times before settling on a plan.",
    de: "Vergleiche Hin- und Rückfahrt, bevor du den Plan festlegst.",
  },
  exampleTrip: { ar: "رحلة ليوم واحد", en: "Day trip", de: "Tagesausflug" },
  exampleWater: { ar: "زجاجة ماء", en: "Water bottle", de: "Wasserflasche" },
  exampleWeb: { ar: "أساسيات الويب", en: "Web basics", de: "Web-Grundlagen" },
  // Examples > More samples > Travel and planning
  exampleTickets: { ar: "تذاكر القطار", en: "Train tickets", de: "Zugtickets" },
  exampleRaincoat: { ar: "معطف المطر", en: "Raincoat", de: "Regenjacke" },
  exampleIndoorStop: {
    ar: "محطة داخلية عند المطر",
    en: "Indoor stop in case of rain",
    de: "Indoor-Stopp bei Regen",
  },
  exampleEarlierTrain: {
    ar: "قطار أبكر عند الحاجة",
    en: "Earlier train if needed",
    de: "Bei Bedarf einen früheren Zug wählen",
  },
  exampleMeetingPoint: { ar: "نقطة الالتقاء", en: "Meeting point", de: "Treffpunkt" },
  exampleAudience: {
    ar: "حدّد الجمهور",
    en: "Identify the target audience",
    de: "Zielgruppe festlegen",
  },
  exampleSketch: { ar: "ارسم مخطط الصفحة", en: "Sketch the page", de: "Seite skizzieren" },
  exampleChecklist: {
    ar: "جهّز قائمة الإطلاق",
    en: "Prepare the launch checklist",
    de: "Checkliste für die Veröffentlichung vorbereiten",
  },
  // Examples > More samples > Site construction and release
  exampleBuildPhase: { ar: "التنفيذ", en: "Implementation", de: "Umsetzung" },
  exampleNavigation: {
    ar: "ابنِ قائمة التنقل",
    en: "Build the navigation",
    de: "Navigation erstellen",
  },
  exampleContactForm: {
    ar: "طوّر نموذج الاتصال",
    en: "Build the contact form",
    de: "Kontaktformular erstellen",
  },
  exampleAssets: { ar: "حسّن أحجام الصور", en: "Optimize the images", de: "Bilder optimieren" },
  exampleTranslations: {
    ar: "أضف الترجمات",
    en: "Add translations",
    de: "Übersetzungen hinzufügen",
  },
  examplePermissions: {
    ar: "انتظر موافقة النشر",
    en: "Wait for publishing approval",
    de: "Auf die Freigabe zur Veröffentlichung warten",
  },
  exampleAccessibility: { ar: "إمكانية الوصول", en: "Accessibility", de: "Barrierefreiheit" },
  exampleTestForms: {
    ar: "اختبر إرسال النموذج",
    en: "Test form submission",
    de: "Formularversand testen",
  },
  exampleArchive: { ar: "احفظ نسخة احتياطية", en: "Create a backup", de: "Sicherung erstellen" },
  exampleFeedback: {
    ar: "اجمع ملاحظات المستخدمين",
    en: "Collect user feedback",
    de: "Feedback sammeln",
  },
  exampleMonitor: {
    ar: "راقب الأخطاء بعد النشر",
    en: "Monitor errors after launch",
    de: "Fehler nach der Veröffentlichung beobachten",
  },
  // Examples > More samples > Web concepts and quality
  exampleJavaScript: { ar: "جافاسكربت", en: "JavaScript", de: "JavaScript" },
  exampleJavaScriptNote: {
    ar: "تضيف جافاسكربت التفاعل إلى الصفحة.",
    en: "JavaScript adds interactivity to the page.",
    de: "JavaScript macht die Seite interaktiv.",
  },
  exampleSemantics: {
    ar: "بنية الصفحة الدلالية",
    en: "Semantic page structure",
    de: "Semantische Seitenstruktur",
  },
  exampleResponsive: { ar: "تصميم متجاوب", en: "Responsive design", de: "Responsives Design" },
  exampleHeaders: { ar: "ترويسات HTTP", en: "HTTP headers", de: "HTTP-Header" },
  exampleStatusCodes: { ar: "رموز الحالة", en: "Status codes", de: "Statuscodes" },
  exampleCaching: { ar: "التخزين المؤقت", en: "Caching", de: "Caching" },
  exampleQuality: { ar: "الجودة والاختبار", en: "Quality and testing", de: "Qualität und Tests" },
  exampleKeyboard: {
    ar: "التنقل بلوحة المفاتيح",
    en: "Keyboard navigation",
    de: "Tastaturnavigation",
  },
  exampleUnitTests: { ar: "اختبارات الوحدات", en: "Unit tests", de: "Unit-Tests" },
  exampleIntegration: { ar: "اختبارات التكامل", en: "Integration tests", de: "Integrationstests" },
  examplePerformance: { ar: "قياس الأداء", en: "Performance measurement", de: "Leistungsmessung" },
  examplePrivacy: { ar: "خصوصية البيانات", en: "Data privacy", de: "Datenschutz" },
  // Examples > More samples > Inventory and packing
  examplePaper: { ar: "رزم الورق", en: "Paper packs", de: "Papierpackungen" },
  exampleEnvelopes: { ar: "المغلفات", en: "Envelopes", de: "Umschläge" },
  exampleLabels: { ar: "الملصقات", en: "Labels", de: "Etiketten" },
  exampleKeyboards: { ar: "لوحات المفاتيح", en: "Keyboards", de: "Tastaturen" },
  exampleMice: { ar: "فأرات الحاسوب", en: "Computer mice", de: "Computermäuse" },
  exampleBatteries: { ar: "البطاريات", en: "Batteries", de: "Batterien" },
  exampleChargers: { ar: "الشواحن", en: "Chargers", de: "Ladegeräte" },
  exampleBoxes: { ar: "الصناديق", en: "Boxes", de: "Kartons" },
  exampleTape: { ar: "شريط لاصق", en: "Adhesive tape", de: "Klebeband" },
  exampleBubbleWrap: { ar: "غلاف فقاعي", en: "Bubble wrap", de: "Luftpolsterfolie" },
  exampleScissors: { ar: "المقصّات", en: "Scissors", de: "Scheren" },
  exampleBags: { ar: "الأكياس", en: "Bags", de: "Tüten" },
  // Examples > Quiz > Calculation and measurement prompts
  quizExampleCalculate: { ar: "احسب: {0}", en: "Calculate: {0}", de: "Berechne: {0}" },
  quizExampleDay: {
    ar: "كم ساعةً في اليوم الواحد؟",
    en: "How many hours are in one day?",
    de: "Wie viele Stunden hat ein Tag?",
  },
  quizExampleWeek: {
    ar: "كم يومًا في الأسبوع الواحد؟",
    en: "How many days are in one week?",
    de: "Wie viele Tage hat eine Woche?",
  },
  quizExampleCentimeter: {
    ar: "كم مليمترًا في السنتيمتر الواحد؟",
    en: "How many millimeters are in one centimeter?",
    de: "Wie viele Millimeter hat ein Zentimeter?",
  },
  quizExampleCentimeterWhy: {
    ar: "السنتيمتر الواحد يساوي ١٠ مليمترات.",
    en: "One centimeter equals 10 millimeters.",
    de: "Ein Zentimeter entspricht 10 Millimetern.",
  },
  quizExampleTenMultiples: {
    ar: "اختر كل الأعداد التي تقبل القسمة على ١٠.",
    en: "Select all the multiples of ten.",
    de: "Wähle alle Vielfachen von zehn aus.",
  },
  treeExampleAdd: {
    ar: "أضف مثالًا من ٢٠ عقدة",
    en: "Add a 20-node example",
    de: "Beispiel mit 20 Knoten hinzufügen",
  },

  // Examples > Configurable tree
  sampleInclude: {
    ar: "أضف مثالًا تجريبيًا",
    en: "Add sample data",
    de: "Beispieldaten hinzufügen",
  },
  sampleCustomize: { ar: "تخصيص المثال", en: "Customize sample", de: "Beispiel anpassen" },
  sampleNodeCount: {
    ar: "عدد العقد (يشمل الاختصارات)",
    en: "Node count (includes shortcuts)",
    de: "Knotenanzahl (inkl. Verknüpfungen)",
  },
  sampleDepth: { ar: "عدد المستويات", en: "Number of levels", de: "Anzahl der Ebenen" },
  samplePropertyCount: {
    ar: "عدد الواصفات لكل عقدة أصلية",
    en: "Properties per original node",
    de: "Eigenschaften pro Originalknoten",
  },
  sampleRelationCount: {
    ar: "عدد روابط الأب والابن",
    en: "Number of parent–child links",
    de: "Anzahl der Eltern-Kind-Beziehungen",
  },
  sampleShortcutCount: {
    ar: "عدد الاختصارات",
    en: "Number of shortcuts",
    de: "Anzahl der Verknüpfungen",
  },
  sampleValueType: {
    ar: "نوع بيانات الواصفات",
    en: "Property data type",
    de: "Datentyp der Eigenschaften",
  },
  sampleValueMixed: {
    ar: "مختلط (نص، رقم، قائمة)",
    en: "Mixed (text, number, list)",
    de: "Gemischt (Text, Zahl, Liste)",
  },
  sampleValueText: { ar: "نصوص", en: "Text", de: "Text" },
  sampleValueNumber: { ar: "أرقام", en: "Numbers", de: "Zahlen" },
  samplePropertyName: { ar: "واصفة {0}", en: "Property {0}", de: "Eigenschaft {0}" },
  sampleTextValue: { ar: "قيمة تجريبية {0}", en: "Sample value {0}", de: "Beispielwert {0}" },
  sampleValueAvailable: availableCopy,
  sampleValuePlanned: { ar: "مخطّط", en: "Planned", de: "Geplant" },
  sampleValueReview: { ar: "قيد المراجعة", en: "In review", de: "In Prüfung" },
  sampleRelationContains: { ar: "يتضمّن", en: "Contains", de: "Enthält" },
  sampleRelationStage: { ar: "مرحلة من", en: "Stage of", de: "Phase von" },
  sampleRelationTopic: { ar: "يتبع الموضوع", en: "Belongs to topic", de: "Gehört zum Thema" },
  sampleBranchName: { ar: "فرع {0}", en: "Branch {0}", de: "Zweig {0}" },
  sampleShortcutName: { ar: "اختصار {0}", en: "Shortcut {0}", de: "Verknüpfung {0}" },
  sampleItemName: { ar: "عنصر {0}", en: "Item {0}", de: "Element {0}" },
  sampleTaskName: { ar: "مهمة {0}", en: "Task {0}", de: "Aufgabe {0}" },
  systemTreeExampleImport: {
    ar: "يفتح استيراد ملف لإنشاء شجرة جديدة بدل توليد مثال.",
    en: "Opens file import to create a new tree instead of generating an example.",
    de: "Öffnet den Dateiimport, um einen neuen Baum statt eines Beispiels zu erstellen.",
  },

  // Workspace > Navigation > Branches and current node
  branches: { ar: "فرع", en: "branches", de: "Zweige" },
  clearSelection: { ar: "إلغاء التحديد", en: "Clear selection", de: "Auswahl aufheben" },
  collapseAll: { ar: "إغلاق الكل", en: "Collapse all", de: "Alle einklappen" },
  collapseObjectPanel: {
    ar: "طي عرض العنصر",
    en: "Collapse object panel",
    de: "Objektbereich einklappen",
  },
  currentLevelItems: {
    ar: "عناصر المستوى الحالي",
    en: "Current-level items",
    de: "Elemente der aktuellen Ebene",
  },
  currentNodePath: {
    ar: "مسار العقدة الحالية",
    en: "Current node path",
    de: "Pfad des aktuellen Knotens",
  },
  currentObject: { ar: "الغرض الحالي", en: "Current object", de: "Aktuelles Objekt" },
  currentObjectDetails: {
    ar: "تفاصيل الغرض الحالي",
    en: "Current object details",
    de: "Details zum aktuellen Objekt",
  },
  // Workspace > Navigation > Current-object details
  detailsStartHere: {
    ar: "التفاصيل تبدأ هنا",
    en: "Details start here",
    de: "Hier beginnen die Details",
  },
  directDescendants: { ar: "الفروع المباشرة", en: "Direct descendants", de: "Direkte Unterknoten" },
  editObject: { ar: "تعديل الغرض", en: "Edit object", de: "Objekt bearbeiten" },
  enterTheNextLevel: {
    ar: "دخول إلى المستوى التالي",
    en: "Enter the next level",
    de: "Nächste Ebene öffnen",
  },
  expandAll: { ar: "فتح الكل", en: "Expand all", de: "Alle aufklappen" },
  expandObjectPanel: {
    ar: "فتح عرض العنصر",
    en: "Expand object panel",
    de: "Objektbereich aufklappen",
  },
  fullDetails: { ar: "التفاصيل كاملة", en: "Full details", de: "Alle Details" },
  // Workspace > Navigation > Expansion, overview and selection
  openDescendants: { ar: "دخول إلى الفروع", en: "Open descendants", de: "Unterknoten öffnen" },
  openDescendantsOf: {
    ar: "دخول إلى فروع ",
    en: "Open descendants of ",
    de: "Unterknoten öffnen: ",
  },
  overview: { ar: "نظرة عامة", en: "Overview", de: "Übersicht" },
  preparingYourWorkspace: {
    ar: "جارٍ تجهيز مساحة العمل…",
    en: "Preparing your workspace…",
    de: "Arbeitsbereich wird vorbereitet…",
  },
  previousLevel: { ar: "المستوى السابق", en: "Previous level", de: "Vorherige Ebene" },
  savedVersion: { ar: "النسخة المحفوظة ", en: "Saved version ", de: "Gespeicherte Version " },
  selectAll: { ar: "تحديد الكل", en: "Select all", de: "Alle auswählen" },
  selectANodeToSeeItsImage: {
    ar: "اختر عقدة لعرض صورتها ووصفها وخصائصها.",
    en: "Select a node to see its image, description and properties.",
    de: "Wähle einen Knoten, um Bild, Beschreibung und Eigenschaften zu sehen.",
  },
  // Workspace > Navigation > Access and save status
  tree: { ar: "شجري", en: "Tree", de: "Baum" },
  treeContentUnavailable: {
    ar: "محتوى الشجرة غير متاح.",
    en: "Tree content is unavailable.",
    de: "Der Bauminhalt ist nicht verfügbar.",
  },
  treeLinkUnavailable: {
    ar: "لا يمكنك فتح الشجرة بهذا الرابط. قد يكون الرابط غير صالح أو ليس لديك صلاحية لفتحها.",
    en: "You can’t open the tree from this link. The link may be invalid, or you may not have permission.",
    de: "Du kannst den Baum über diesen Link nicht öffnen. Der Link ist möglicherweise ungültig oder du hast keine Zugriffsberechtigung.",
  },
  unsaved: { ar: "غير محفوظة", en: "Unsaved", de: "Ungespeichert" },
  useSaveToPersistChanges: {
    ar: "التغييرات تُحفظ بزر الحفظ",
    en: "Use Save to persist changes",
    de: "Mit Speichern werden Änderungen dauerhaft übernommen",
  },
  viewAndNavigate: { ar: "عرض وتنقل", en: "View and navigate", de: "Anzeigen und navigieren" },
  viewItemDetails: {
    ar: "عرض تفاصيل الغرض",
    en: "View item details",
    de: "Elementdetails anzeigen",
  },
  // Workspace > Navigation > Visible and selected counts
  visibleNodes: { ar: "عقدة ظاهرة", en: "visible nodes", de: "sichtbare Knoten" },
  treeCountDetails: {
    ar: "تفاصيل عدد العقد",
    en: "Node count details",
    de: "Details zur Knotenanzahl",
  },
  selectedNodes: { ar: "عقدة محدّدة", en: "selected nodes", de: "ausgewählte Knoten" },
  visibleNodeCountShort: { ar: "ظاهرة", en: "visible", de: "sichtbar" },
  selectedNodeCountShort: { ar: "محدّدة", en: "selected", de: "ausgewählt" },
  workspace: { ar: "مساحة العمل", en: "Workspace", de: "Arbeitsbereich" },
  workspaceDescription: {
    ar: "مساحة عمل للأشجار: مهام، محتوى، خصائص ومعرفة",
    en: "A workspace for trees: tasks, content, properties and knowledge",
    de: "Ein Arbeitsbereich für Bäume: Aufgaben, Inhalte, Eigenschaften und Wissen",
  },
  youCanSaveAPrivateCopyOf: {
    ar: "يمكنك حفظ نسخة خاصة من الأشجار المشتركة",
    en: "You can save a private copy of shared trees",
    de: "Du kannst eine private Kopie geteilter Bäume speichern",
  },

  // Workspace > Settings > Themes and motion
  automatic: automaticCopy,
  automaticFollowingDeviceSettings: {
    ar: "تلقائية حسب إعدادات الجهاز",
    en: "Automatic, following device settings",
    de: "Automatisch gemäß Geräteeinstellungen",
  },
  dark: { ar: "داكن", en: "Dark", de: "Dunkel" },
  defaultPreferencesRestored: {
    ar: "تمت استعادة التفضيلات الافتراضية.",
    en: "Default preferences restored.",
    de: "Standardeinstellungen wiederhergestellt.",
  },
  displaySettings: { ar: "إعدادات العرض", en: "Display settings", de: "Anzeigeeinstellungen" },
  forest: { ar: "غابة", en: "Forest", de: "Wald" },
  interfaceAnimations: {
    ar: "حركة الواجهة",
    en: "Interface animations",
    de: "Oberflächenanimationen",
  },
  interfaceTheme: { ar: "ستايل الواجهة", en: "Interface theme", de: "Darstellung" },
  // Workspace > Settings > Panel size and preference restoration
  itemPanelSizeOnThisDevice: {
    ar: "حجم لوحة العنصر على هذا الجهاز",
    en: "Item panel size on this device",
    de: "Größe des Elementbereichs auf diesem Gerät",
  },
  light: { ar: "فاتح", en: "Light", de: "Hell" },
  resetPreferencesToDefaults: {
    ar: "استعادة التفضيلات الافتراضية",
    en: "Reset preferences to defaults",
    de: "Standardeinstellungen wiederherstellen",
  },
  resetPreferencesToDefaultsTreesFoldersAnd: {
    ar: "استعادة التفضيلات الافتراضية؟ ستبقى الأشجار والمجلدات والمسودات محفوظة.",
    en: "Reset preferences to defaults? Trees, folders and drafts will be preserved.",
    de: "Standardeinstellungen wiederherstellen? Bäume, Ordner und Entwürfe bleiben erhalten.",
  },
  restoreThisTreeSDefaultSettings: {
    ar: "استعادة إعدادات هذه الشجرة الافتراضية",
    en: "Restore this tree’s default settings",
    de: "Standardeinstellungen dieses Baums wiederherstellen",
  },
  // Workspace > Settings > Sync, groups and feedback
  retrySynchronization: {
    ar: "إعادة محاولة المزامنة",
    en: "Retry synchronization",
    de: "Synchronisierung erneut versuchen",
  },
  settingsAccountGroup: { ar: "الحساب والبيانات", en: "Account and data", de: "Konto und Daten" },
  settingsAdminGroup: { ar: "إدارة الموقع", en: "Site administration", de: "Website-Verwaltung" },
  settingsDisplayGroup: {
    ar: "العرض واللغة",
    en: "Display and language",
    de: "Darstellung und Sprache",
  },
  settingsLibraryGroup: {
    ar: "المكتبة والأشجار",
    en: "Library and trees",
    de: "Bibliothek und Bäume",
  },
  theTreeSDefaultSettingsHaveBeen: {
    ar: "تمت استعادة إعدادات الشجرة الافتراضية.",
    en: "The tree’s default settings have been restored.",
    de: "Die Standardeinstellungen des Baums wurden wiederhergestellt.",
  },
  turnAnimationsOff: {
    ar: "إيقاف الحركات",
    en: "Turn animations off",
    de: "Animationen ausschalten",
  },
  unableToLoadPreferencesTryAgain: {
    ar: "تعذّر تحميل التفضيلات. أعد المحاولة.",
    en: "Unable to load preferences. Try again.",
    de: "Einstellungen konnten nicht geladen werden. Erneut versuchen.",
  },
  unableToSavePreferences: {
    ar: "تعذّر حفظ التفضيلات.",
    en: "Unable to save preferences.",
    de: "Einstellungen konnten nicht gespeichert werden.",
  },
  unableToSyncPreferencesChangesAreSaved: {
    ar: "تعذّر مزامنة التفضيلات. التغييرات محفوظة على هذا الجهاز.",
    en: "Unable to sync preferences. Changes are saved on this device.",
    de: "Synchronisierung fehlgeschlagen. Änderungen sind auf diesem Gerät gespeichert.",
  },
  workspaceSettings: { ar: "الإعدادات", en: "Settings", de: "Einstellungen" },

  // Languages > Interface > Built-in language names
  arabic: { ar: "العربية", en: "Arabic", de: "Arabisch" },
  arabicEnglish: { ar: "العربية + English", en: "Arabic + English", de: "Arabisch + Englisch" },
  english: { ar: "الإنجليزية", en: "English", de: "Englisch" },
  germanEnglish: { ar: "الألمانية + الإنجليزية", en: "German + English", de: "Deutsch + Englisch" },
  interfaceLanguage: { ar: "لغة الواجهة", en: "Interface language", de: "Oberflächensprache" },
  // Languages > Interface > Custom packs and file validation
  languagePackChoose: {
    ar: "اختر ملف حزمة لغة (JSON)",
    en: "Choose a language pack (JSON)",
    de: "Sprachpaket auswählen (JSON)",
  },
  languagePackFailed: {
    ar: "تعذّر تحديث ملفات لغات الحساب. جرّب مرة تانية.",
    en: "Could not update your language files. Try again.",
    de: "Deine Sprachdateien konnten nicht aktualisiert werden. Versuche es erneut.",
  },
  languagePackFileInvalid: {
    ar: "تعذّرت قراءة حزمة اللغة. تأكد أن الملف بصيغة JSON.",
    en: "Could not read the language pack. Check that the file is valid JSON.",
    de: "Das Sprachpaket konnte nicht gelesen werden. Prüfe, ob die Datei gültiges JSON enthält.",
  },
  languagePackFileLarge: {
    ar: "ملف حزمة اللغة أكبر من الحد المسموح.",
    en: "The language pack file exceeds the size limit.",
    de: "Die Sprachpaketdatei überschreitet die zulässige Größe.",
  },
  languagePackInstall: { ar: "تثبيت الحزمة", en: "Install pack", de: "Paket installieren" },
  languagePackInstalled: {
    ar: "تم تثبيت حزمة اللغة. يمكنك اختيارها من قائمة اللغات.",
    en: "Language pack installed. You can select it from the language menu.",
    de: "Sprachpaket installiert. Du kannst es im Sprachmenü auswählen.",
  },
  languagePackInUse: {
    ar: "اللغة المستخدمة حاليًا",
    en: "Language currently in use",
    de: "Aktuell verwendete Sprache",
  },
  languagePackInvalid: {
    ar: "ملف اللغة أو بيانات الترجمة غير صالحة.",
    en: "The language file or translation data is invalid.",
    de: "Die Sprachdatei oder die Übersetzungsdaten sind ungültig.",
  },
  languagePackLimit: {
    ar: "وصلت للحدّ الأقصى للغات الإضافية. احذف لغة قبل إضافة غيرها.",
    en: "You reached the limit for additional languages. Remove one before adding another.",
    de: "Du hast die maximale Anzahl zusätzlicher Sprachen erreicht. Entferne zuerst eine Sprache.",
  },
  languagePackNone: {
    ar: "لم تضف أي حزمة لغة بعد.",
    en: "You have not added any language packs yet.",
    de: "Du hast noch keine Sprachpakete hinzugefügt.",
  },
  // Languages > Interface > Install, replace, remove and template
  languagePackPrivate: {
    ar: "الحزم المضافة خاصة بحسابك. اللغات الأصلية تبقى متاحة دائمًا.",
    en: "Added packs are private to your account. The built-in languages are always available.",
    de: "Hinzugefügte Pakete sind privat für dein Konto. Die eingebauten Sprachen bleiben immer verfügbar.",
  },
  languagePackRemove: { ar: "حذف الحزمة", en: "Remove pack", de: "Paket entfernen" },
  languagePackRemoveConfirm: {
    ar: "هل تريد حذف هذه الحزمة وترجماتها الخاصة من حسابك؟ لن تتغير النصوص الأصلية في الأشجار.",
    en: "Remove this pack and its private translations from your account? Original tree text will not change.",
    de: "Dieses Paket und seine privaten Übersetzungen aus deinem Konto entfernen? Die Originaltexte der Bäume bleiben unverändert.",
  },
  languagePackRemoved: {
    ar: "تم حذف حزمة اللغة.",
    en: "Language pack removed.",
    de: "Sprachpaket entfernt.",
  },
  languagePackReplace: { ar: "استبدال الحزمة", en: "Replace pack", de: "Paket ersetzen" },
  languagePackReplaceConfirm: {
    ar: "في حسابك حزمة بهذا الرمز. استبدالها يحدّث عبارات الواجهة، وتبقى ترجمات البيانات السابقة إلا عند وجود ترجمة أحدث لنفس النص في الملف.",
    en: "You already have a pack with this code. Replacing it updates interface phrases and keeps existing data translations unless the file contains a newer translation of the same text.",
    de: "In deinem Konto gibt es bereits ein Paket mit diesem Code. Beim Ersetzen werden Oberflächentexte aktualisiert. Vorhandene Datenübersetzungen bleiben erhalten, außer die Datei enthält eine neue Übersetzung desselben Textes.",
  },
  languagePackTemplate: {
    ar: "تنزيل قالب حزمة لغة",
    en: "Download language pack template",
    de: "Sprachpaket-Vorlage herunterladen",
  },
  languagePackTemplateHelp: {
    ar: "عدّل رمز اللغة واسمها والعبارات الإنكليزية في القالب. اترك مفاتيح العبارات وعلامات مثل {0} كما هي.",
    en: "Edit the language code, name, and English example phrases. Keep message keys and placeholders such as {0} unchanged.",
    de: "Bearbeite Sprachcode, Namen und englische Beispieltexte. Nachrichtenschlüssel und Platzhalter wie {0} unverändert lassen.",
  },
  // Languages > Data > Machine translation entry points
  languagePackTranslateConsent: {
    ar: "تُرسل النصوص القابلة للترجمة من الشجرة الحالية إلى OpenAI. تبقى النصوص الأصلية كما هي وتُحفظ الترجمة في حزمة لغتك الخاصة.",
    en: "Translatable text from the current tree is sent to OpenAI. Original text stays unchanged, and the translations are saved in your private language pack.",
    de: "Übersetzbare Texte des aktuellen Baums werden an OpenAI gesendet. Die Originaltexte bleiben unverändert, und die Übersetzungen werden im privaten Sprachpaket gespeichert.",
  },
  languagePackTranslated: {
    ar: "حُفظت ترجمات الشجرة في حزمة لغتك الخاصة.",
    en: "Tree translations were saved in your private language pack.",
    de: "Die Baumübersetzungen wurden in deinem privaten Sprachpaket gespeichert.",
  },
  languagePackTranslateTree: {
    ar: "ترجمة الشجرة الحالية",
    en: "Translate current tree",
    de: "Aktuellen Baum übersetzen",
  },
  languagePackUse: {
    ar: "استخدام هذه اللغة",
    en: "Use this language",
    de: "Diese Sprache verwenden",
  },
  languageSettings: { ar: "إعدادات اللغة", en: "Language settings", de: "Spracheinstellungen" },
  manageLanguagePacks: {
    ar: "إدارة حزم اللغات",
    en: "Manage language packs",
    de: "Sprachpakete verwalten",
  },

  // Languages > Data > Localized names and editing
  autoTranslateLibraryName: {
    ar: "ترجمة الاسم تلقائيًا",
    en: "Translate the name automatically",
    de: "Namen automatisch übersetzen",
  },
  dataTranslationApply: {
    ar: "اعتماد الترجمات",
    en: "Apply translations",
    de: "Übersetzungen übernehmen",
  },
  dataTranslationCopySource: {
    ar: "استخدم القيم الأصلية لهذه اللغة",
    en: "Use source values for this language",
    de: "Originalwerte für diese Sprache verwenden",
  },
  importFileLanguages: { ar: "لغات الاستيراد", en: "Import languages", de: "Importsprachen" },
  importFileLanguagesHint: {
    ar: "يجب أن تتطابق بنية العقد وترتيبها في كل المصادر.",
    en: "The node structure and order must match across sources.",
    de: "Knotenstruktur und Reihenfolge müssen in allen Quellen übereinstimmen.",
  },
  importManualTextLanguage: {
    ar: "لغة النص المدخل يدويًا",
    en: "Language of the typed text",
    de: "Sprache des eingegebenen Textes",
  },
  importSourceForLanguage: {
    ar: "المصدر المستخدم لهذه اللغة",
    en: "Source used for this language",
    de: "Verwendete Quelle für diese Sprache",
  },
  importChosenFile: { ar: "الملف المختار", en: "Selected file", de: "Ausgewählte Datei" },
  importBaseLanguage: { ar: "اللغة الأساسية", en: "Base language", de: "Hauptsprache" },
  importLanguageStructureMismatch: {
    ar: "بنية العقد أو ترتيبها لا يطابق المصدر الأساسي.",
    en: "The node structure or order does not match the base source.",
    de: "Die Knotenstruktur oder Reihenfolge stimmt nicht mit der Hauptquelle überein.",
  },
  dataTranslationEdit: { ar: "ترجمة البيانات", en: "Translate data", de: "Daten übersetzen" },
  dataTranslationInterfaceLanguage: { ar: "لغة التطبيق", en: "App language", de: "App-Sprache" },
  dataTranslationNextPage: { ar: "الصفحة التالية", en: "Next page", de: "Nächste Seite" },
  dataTranslationNoText: {
    ar: "لا توجد نصوص للترجمة.",
    en: "No text to translate.",
    de: "Kein Text zum Übersetzen.",
  },
  dataTranslationPreviousPage: { ar: "الصفحة السابقة", en: "Previous page", de: "Vorherige Seite" },
  // Languages > Data > Review, pagination and reporting
  dataTranslationReview: {
    ar: "مراجعة ترجمات البيانات",
    en: "Review data translations",
    de: "Datenübersetzungen prüfen",
  },
  dataTranslationReviewChoose: {
    ar: "اختر لغة للمراجعة",
    en: "Choose a language to review",
    de: "Sprache für die Prüfung wählen",
  },
  dataTranslationReviewComplete: {
    ar: "لا توجد نصوص غير مترجمة",
    en: "No untranslated text",
    de: "Keine nicht übersetzten Texte",
  },
  dataTranslationReviewCount: {
    ar: "النصوص غير المترجمة: {0}",
    en: "Untranslated text: {0}",
    de: "Nicht übersetzte Texte: {0}",
  },
  dataTranslationReviewLanguage: { ar: "لغة المراجعة", en: "Review language", de: "Prüfsprache" },
  dataTranslationReviewMore: {
    ar: "عرض مزيد من النصوص",
    en: "Show more text",
    de: "Mehr Texte anzeigen",
  },
  dataTranslationReviewOff: {
    ar: "إيقاف مراجعة الترجمات",
    en: "Stop reviewing translations",
    de: "Übersetzungsprüfung beenden",
  },
  dataTranslationReviewReport: {
    ar: "عرض تقرير المراجعة",
    en: "View translation report",
    de: "Übersetzungsbericht anzeigen",
  },
  // Languages > Data > Validation and library names
  invalidNameTranslations: {
    ar: "ترجمات الاسم غير صالحة.",
    en: "The name translations are invalid.",
    de: "Die Namensübersetzungen sind ungültig.",
  },
  invalidTranslations: {
    ar: "ترجمات غير صالحة.",
    en: "Invalid translations.",
    de: "Ungültige Übersetzungen.",
  },
  libraryNameManualFallback: {
    ar: "الترجمة التلقائية غير مفعّلة. يمكنك إدخال الأسماء المترجمة يدويًا.",
    en: "Automatic translation is not enabled. You can enter translations manually.",
    de: "Die automatische Übersetzung ist nicht aktiviert. Du kannst Übersetzungen manuell eingeben.",
  },
  libraryNameTranslationHelp: {
    ar: "يبقى الاسم الأصلي محفوظًا. تظهر ترجماتك في حسابك حسب لغة العرض. عند الترجمة التلقائية يُرسل الاسم فقط إلى OpenAI.",
    en: "The original name is kept. Your translations appear in your account in the display language. Automatic translation sends only the name to OpenAI.",
    de: "Der Originalname bleibt erhalten. Die Übersetzungen erscheinen in deinem Konto in der Anzeigesprache. Bei automatischer Übersetzung wird nur der Name an OpenAI gesendet.",
  },
  storeValueTranslationsForOtherLanguages: {
    ar: "تقبل تخزين ترجمتها للغات الأخرى",
    en: "Store value translations for other languages",
    de: "Wertübersetzungen für andere Sprachen speichern",
  },
  translateLibraryName: { ar: "ترجمة الاسم", en: "Name translations", de: "Namensübersetzungen" },
  treeDataTranslations: {
    ar: "ترجمات البيانات",
    en: "Data translations",
    de: "Datenübersetzungen",
  },
  // Languages > Data > Tree translation consent and errors
  treeTranslateDisclosure: {
    ar: "تُرسل النصوص القابلة للترجمة فقط إلى OpenAI لإنشاء ترجمات بالعربية والإنكليزية والألمانية. يبقى النص الأصلي كما هو.",
    en: "Only the text to translate is sent to OpenAI to create Arabic, English, and German variants. The original text stays unchanged.",
    de: "Nur die zu übersetzenden Texte werden für arabische, englische und deutsche Fassungen an OpenAI gesendet. Der Originaltext bleibt unverändert.",
  },
  treeTranslateFailed: {
    ar: "لم تكتمل الترجمة. أعد المحاولة أو ألغِ الخيار للمتابعة بالنص الأصلي.",
    en: "Translation could not finish. Retry, or uncheck the option to continue with the original text.",
    de: "Die Übersetzung wurde nicht abgeschlossen. Versuche es erneut oder fahre ohne Häkchen mit dem Originaltext fort.",
  },
  treeTranslateInvalid: {
    ar: "بيانات الترجمة غير صالحة.",
    en: "Invalid translation data.",
    de: "Ungültige Übersetzungsdaten.",
  },
  treeTranslateOptIn: {
    ar: "ترجمة النصوص تلقائيًا",
    en: "Automatically translate text",
    de: "Texte automatisch übersetzen",
  },
  treeTranslateSetupRequired: {
    ar: "لتشغيل الترجمة، يلزم تفعيل خدمة الترجمة في إعدادات الموقع. يمكنك المتابعة بالنص الأصلي.",
    en: "Enable the translation service in site settings to use this option. You can continue with the original text.",
    de: "Aktiviere den Übersetzungsdienst in den Website-Einstellungen. Du kannst mit dem Originaltext fortfahren.",
  },
  treeTranslateTooLarge: {
    ar: "كمية النص كبيرة للترجمة في خطوة واحدة. قسّم الاستيراد أو ألغِ خيار الترجمة.",
    en: "There is too much text to translate in one operation. Split the import or uncheck automatic translation.",
    de: "Zu viel Text für einen Übersetzungsvorgang. Teile den Import auf oder entferne das Übersetzungshäkchen.",
  },
  treeTranslateUnavailable: {
    ar: "الترجمة التلقائية غير مهيّأة على هذا الموقع. ألغِ الخيار لحفظ النص كما هو.",
    en: "Automatic translation is not configured for this site. Uncheck the option to save without translation.",
    de: "Die automatische Übersetzung ist für diese Website nicht eingerichtet. Entferne das Häkchen, um ohne Übersetzung zu speichern.",
  },
  valueTranslations: { ar: "ترجمات القيمة", en: "Value translations", de: "Wertübersetzungen" },

  // Account > Profile > Display name
  accountDisplayName: { ar: "الاسم المعروض", en: "Display name", de: "Anzeigename" },
  accountDisplayNameUpdated: {
    ar: "تم تحديث الاسم المعروض",
    en: "Display name updated",
    de: "Anzeigename aktualisiert",
  },
  accountNameArabic: { ar: "الاسم بالعربية", en: "Name in Arabic", de: "Name auf Arabisch" },
  accountNameFollowsLanguage: {
    ar: "بدّل الاسم حسب لغة الواجهة",
    en: "Switch name with the interface language",
    de: "Namen an die Oberflächensprache anpassen",
  },
  accountSettings: { ar: "إعدادات الحساب", en: "Account settings", de: "Kontoeinstellungen" },
  // Account > Sign-in > Setup and session policy
  adminSetupIncomplete: {
    ar: "إعداد حساب الأدمن غير مكتمل.",
    en: "Administrator account setup is incomplete.",
    de: "Das Administratorkonto ist nicht vollständig eingerichtet.",
  },
  allPreviousSessionsForThisAccountWill: {
    ar: "سيؤدي تعيين كلمة مرور جديدة إلى تسجيل الخروج من جميع جلسات هذا الحساب.",
    en: "All previous sessions for this account will be logged out.",
    de: "Alle bisherigen Sitzungen dieses Kontos werden abgemeldet.",
  },
  // Account > Sign-in > Registration and password controls
  alreadyHaveAnAccountLogIn: {
    ar: "لديك حساب؟ تسجيل الدخول",
    en: "Already have an account? Log in",
    de: "Bereits ein Konto? Anmelden",
  },
  anAccountCannotBeCreatedWithThis: {
    ar: "تعذّر إنشاء الحساب بهذا الإيميل.",
    en: "An account cannot be created with this email.",
    de: "Mit dieser E-Mail kann kein Konto erstellt werden.",
  },
  atLeast12Characters: {
    ar: "12 حرفًا على الأقل.",
    en: "At least 12 characters.",
    de: "Mindestens 12 Zeichen.",
  },
  changePassword: { ar: "تغيير كلمة المرور", en: "Change password", de: "Passwort ändern" },
  confirmWorkspaceLogout: {
    ar: "هل تريد تسجيل الخروج من حسابك؟",
    en: "Do you want to log out of your account?",
    de: "Möchtest du dich von deinem Konto abmelden?",
  },
  createAccount: { ar: "إنشاء حساب", en: "Create account", de: "Konto erstellen" },
  currentPassword: { ar: "كلمة المرور الحالية", en: "Current password", de: "Aktuelles Passwort" },
  emailAddress: { ar: "البريد الإلكتروني", en: "Email address", de: "E-Mail-Adresse" },
  // Account > Email verification > Delivery setup and failures
  emailDeliveryIsNotConfiguredConnectAn: {
    ar: "خدمة البريد غير مفعّلة. يجب ربط مزوّد الإرسال أولًا.",
    en: "Email delivery is not configured. Connect an email provider first.",
    de: "E-Mail-Versand ist nicht eingerichtet. Verbinde zuerst einen E-Mail-Anbieter.",
  },
  emailDeliveryIsWaitingForAProvider: {
    ar: "إرسال البريد ينتظر ربط مزوّد الخدمة.",
    en: "Email delivery is waiting for a provider connection.",
    de: "E-Mail-Versand wartet auf die Verbindung mit einem Anbieter.",
  },
  emailNotVerified: {
    ar: "البريد الإلكتروني غير مؤكّد",
    en: "Email not verified",
    de: "E-Mail nicht bestätigt",
  },
  emailSendFailed: {
    ar: "تعذّر إرسال البريد. راجع إعدادات مزوّد الإرسال.",
    en: "Could not send the email. Check the email provider settings.",
    de: "Die E-Mail konnte nicht gesendet werden. Prüfe die Einstellungen des E-Mail-Anbieters.",
  },
  emailVerified: { ar: "البريد الإلكتروني مؤكّد", en: "Email verified", de: "E-Mail bestätigt" },
  // Account > Sign-in > Input prompts and recovery
  enterDisplayName: {
    ar: "أدخل الاسم المطلوب.",
    en: "Enter the required name.",
    de: "Gib den erforderlichen Namen ein.",
  },
  enterYourAccountEmailToReceiveA: {
    ar: "أدخل عنوان البريد الإلكتروني المرتبط بحسابك. رابط الاستعادة صالح لمدة ٣٠ دقيقة.",
    en: "Enter your account email to receive a secure link valid for 30 minutes.",
    de: "Gib deine Konto-E-Mail ein, um einen sicheren, 30 Minuten gültigen Link zu erhalten.",
  },
  forbiddenOrigin: {
    ar: "مصدر غير مسموح.",
    en: "Origin not allowed.",
    de: "Herkunft nicht erlaubt.",
  },
  forgotPassword: { ar: "نسيت كلمة المرور؟", en: "Forgot password?", de: "Passwort vergessen?" },
  guest: { ar: "زائر", en: "Guest", de: "Gast" },
  hidePassword: { ar: "إخفاء كلمة المرور", en: "Hide password", de: "Passwort verbergen" },
  ifTheEmailIsRegisteredAReset: {
    ar: "إذا كان عنوان البريد الإلكتروني مسجّلًا، فسيُعالَج طلب استعادة كلمة المرور.",
    en: "If the email address is registered, the password recovery request will be processed.",
    de: "Wenn die E-Mail-Adresse registriert ist, wird die Anfrage zur Passwortwiederherstellung bearbeitet.",
  },
  ignoreThisEmailIfYouDidNot: {
    ar: "تجاهل هذه الرسالة إذا لم تطلبها.",
    en: "Ignore this email if you did not request it.",
    de: "Ignoriere diese Nachricht, wenn du sie nicht angefordert hast.",
  },
  // Account > Sign-in > Validation and sign-in
  incorrectEmailOrPassword: {
    ar: "الإيميل أو كلمة المرور غير صحيحة.",
    en: "Incorrect email or password.",
    de: "E-Mail oder Passwort ist falsch.",
  },
  invalidCredentialsFormat: {
    ar: "أدخل إيميلًا صحيحًا وكلمة مرور بين 12 و128 حرفًا.",
    en: "Enter a valid email address and a password of 12 to 128 characters.",
    de: "Gib eine gültige E-Mail-Adresse und ein Passwort mit 12 bis 128 Zeichen ein.",
  },
  invalidEmail: {
    ar: "عنوان البريد الإلكتروني غير صالح.",
    en: "Invalid email address.",
    de: "Ungültige E-Mail-Adresse.",
  },
  invalidLink: { ar: "رابط غير صالح.", en: "Invalid link.", de: "Ungültiger Link." },
  logIn: { ar: "تسجيل الدخول", en: "Log in", de: "Anmelden" },
  logIn2: { ar: "دخول", en: "Log in", de: "Anmelden" },
  logInAndChangeAnyTemporaryPassword: {
    ar: "سجّل الدخول وغيّر كلمة المرور المؤقتة إن وجدت.",
    en: "Log in and change any temporary password first.",
    de: "Zuerst anmelden und ein vorläufiges Passwort ändern, falls vorhanden.",
  },
  logOut: { ar: "تسجيل الخروج", en: "Log out", de: "Abmelden" },
  newAccount: { ar: "حساب جديد", en: "New account", de: "Neues Konto" },
  newPassword: { ar: "كلمة المرور الجديدة", en: "New password", de: "Neues Passwort" },
  noAccountCreateOne: {
    ar: "ليس لديك حساب؟ أنشئ حسابًا",
    en: "No account? Create one",
    de: "Noch kein Konto? Konto erstellen",
  },
  notAllowed: { ar: "غير مسموح.", en: "Not allowed.", de: "Nicht erlaubt." },
  // Account > Sign-in > Password and recovery states
  password: { ar: "كلمة المرور", en: "Password", de: "Passwort" },
  passwordChanged: {
    ar: "تم تغيير كلمة المرور.",
    en: "Password changed.",
    de: "Passwort geändert.",
  },
  passwordLength: {
    ar: "يجب أن تتكوّن كلمة المرور من ١٢ إلى ١٢٨ حرفًا.",
    en: "The password must be between 12 and 128 characters.",
    de: "Das Passwort muss 12 bis 128 Zeichen lang sein.",
  },
  passwordRecovery: {
    ar: "استعادة كلمة المرور",
    en: "Password recovery",
    de: "Passwort wiederherstellen",
  },
  passwordResetLogInAgain: {
    ar: "تم تعيين كلمة المرور الجديدة. سجّل الدخول مجددًا.",
    en: "Password reset. Log in again.",
    de: "Passwort zurückgesetzt. Melde dich erneut an.",
  },
  personalAccount: { ar: "حساب شخصي", en: "Personal account", de: "Persönliches Konto" },
  pleaseLogIn: { ar: "سجّل الدخول.", en: "Please log in.", de: "Bitte melde dich an." },
  // Account > Security > Privacy, reset and requests
  privacyPolicy: { ar: "سياسة الخصوصية", en: "Privacy policy", de: "Datenschutz" },
  registrationNameInvalid: {
    ar: "أدخل اسمًا للعرض لا يتجاوز ١٠٠ حرف.",
    en: "Enter a display name of up to 100 characters.",
    de: "Gib einen Anzeigenamen mit höchstens 100 Zeichen ein.",
  },
  requestAccountDeletion: {
    ar: "طلب حذف الحساب والبيانات",
    en: "Request account deletion",
    de: "Kontolöschung beantragen",
  },
  requestAPasswordReset: {
    ar: "طلب إعادة تعيين كلمة المرور",
    en: "Request a password reset",
    de: "Passwortzurücksetzung anfordern",
  },
  requestOriginForbidden: {
    ar: "طلب من مصدر غير مسموح.",
    en: "Request from an origin that is not allowed.",
    de: "Anfrage aus einer nicht zugelassenen Herkunft.",
  },
  resetYourAghsanPassword: {
    ar: "إعادة تعيين كلمة مرور أغصان",
    en: "Reset your Aghsan password",
    de: "Aghsan-Passwort zurücksetzen",
  },
  savePassword: { ar: "حفظ كلمة المرور", en: "Save password", de: "Passwort speichern" },
  // Account > Security > Email actions and credential prompts
  sendEmailVerificationLink: {
    ar: "إرسال رابط تأكيد البريد",
    en: "Send email verification link",
    de: "Bestätigungslink per E-Mail senden",
  },
  sendRecoveryLink: {
    ar: "إرسال رابط الاستعادة",
    en: "Send recovery link",
    de: "Wiederherstellungslink senden",
  },
  setANewPassword: {
    ar: "تعيين كلمة مرور جديدة",
    en: "Set a new password",
    de: "Neues Passwort festlegen",
  },
  setNewPassword: {
    ar: "اعتماد كلمة المرور الجديدة",
    en: "Set new password",
    de: "Neues Passwort festlegen",
  },
  showPassword: { ar: "إظهار كلمة المرور", en: "Show password", de: "Passwort anzeigen" },
  signInAndChangeTemporaryPassword: {
    ar: "تسجيل الدخول وتغيير كلمة المرور المؤقتة مطلوبان.",
    en: "You must sign in and change your temporary password.",
    de: "Melde dich an und ändere dein vorläufiges Passwort.",
  },
  signInFailed: {
    ar: "تعذّر تسجيل الدخول.",
    en: "Could not sign in.",
    de: "Die Anmeldung ist fehlgeschlagen.",
  },
  signInFirst: { ar: "سجّل الدخول أولاً.", en: "Sign in first.", de: "Melde dich zuerst an." },
  // Account > Security > Verification and session feedback
  theCurrentPasswordIsIncorrect: {
    ar: "كلمة المرور الحالية غير صحيحة.",
    en: "The current password is incorrect.",
    de: "Das aktuelle Passwort ist falsch.",
  },
  theLinkHasExpiredOrWasAlready: {
    ar: "انتهت صلاحية الرابط أو سبق استخدامه.",
    en: "The link has expired or was already used.",
    de: "Der Link ist abgelaufen oder wurde bereits verwendet.",
  },
  tooManyAttempts: {
    ar: "محاولات كثيرة. حاول لاحقًا.",
    en: "Too many attempts. Try again later.",
    de: "Zu viele Versuche. Versuche es später erneut.",
  },
  tooManyLoginAttempts: {
    ar: "محاولات كثيرة. حاول بعد 15 دقيقة.",
    en: "Too many attempts. Try again in 15 minutes.",
    de: "Zu viele Versuche. Versuche es in 15 Minuten erneut.",
  },
  unsavedChangesLogOutAnyway: {
    ar: "تغييرات غير محفوظة. تسجيل الخروج؟",
    en: "Unsaved changes. Log out anyway?",
    de: "Ungespeicherte Änderungen. Trotzdem abmelden?",
  },
  useAPasswordYouDoNotUse: {
    ar: "استخدم كلمة مرور مختلفة عن بقية حساباتك.",
    en: "Use a password you do not use for other accounts.",
    de: "Verwende ein Passwort, das du nicht für andere Konten nutzt.",
  },
  verificationEmailSentCheckYourInbox: {
    ar: "تم إرسال رسالة التأكيد. افحص بريدك.",
    en: "Verification email sent. Check your inbox.",
    de: "Bestätigungs-E-Mail gesendet. Prüfe deinen Posteingang.",
  },
  verifyYourAghsanEmail: {
    ar: "تأكيد بريدك في أغصان",
    en: "Verify your Aghsan email",
    de: "Aghsan-E-Mail bestätigen",
  },
  welcomeBack: { ar: "أهلًا بعودتك", en: "Welcome back", de: "Willkommen zurück" },
  working: { ar: "جارٍ التنفيذ…", en: "Working…", de: "Wird ausgeführt…" },
  yourEmailHasBeenVerified: {
    ar: "تم تأكيد بريدك الإلكتروني.",
    en: "Your email has been verified.",
    de: "Deine E-Mail wurde bestätigt.",
  },
  yourPasswordIsTemporaryChooseANew: {
    ar: "كلمة المرور الحالية مؤقتة. اختر كلمة جديدة لتفعيل إدارة أشجارك.",
    en: "Your password is temporary. Choose a new one to enable tree management.",
    de: "Dein Passwort ist vorläufig. Wähle ein neues, um deine Bäume zu verwalten.",
  },

  // Library > Folders > Create, move and delete
  addFolder: { ar: "إضافة مجلد", en: "Add folder", de: "Ordner hinzufügen" },
  addSubfolder: { ar: "إضافة مجلد فرعي", en: "Add subfolder", de: "Unterordner hinzufügen" },
  aFolderCannotBeMovedIntoItself: {
    ar: "لا يمكن نقل المجلد إلى نفسه أو أحد فروعه.",
    en: "A folder cannot be moved into itself or one of its descendants.",
    de: "Ein Ordner kann nicht in sich selbst oder einen seiner Unterordner verschoben werden.",
  },
  aFolderNameIsRequired: {
    ar: "اسم المجلد مطلوب.",
    en: "A folder name is required.",
    de: "Ein Ordnername ist erforderlich.",
  },
  changingTheParentMovesThisFolderWith: {
    ar: "تغيير المجلد الأصل ينقل المجلد مع جميع مجلداته الفرعية وأشجاره.",
    en: "Changing the parent moves this folder with all its subfolders and trees.",
    de: "Beim Ändern des übergeordneten Ordners wird dieser Ordner mit allen Unterordnern und Bäumen verschoben.",
  },
  clearLibrarySearch: {
    ar: "مسح بحث المكتبة",
    en: "Clear library search",
    de: "Bibliothekssuche löschen",
  },
  closeLibrary: { ar: "إغلاق المكتبة", en: "Close library", de: "Bibliothek schließen" },
  collapseLibrary: { ar: "طي المكتبة", en: "Collapse library", de: "Bibliothek einklappen" },
  createFolder: { ar: "إنشاء المجلد", en: "Create folder", de: "Ordner erstellen" },
  createNewFolder: {
    ar: "أنشئ مجلدًا جديدًا",
    en: "Create a new folder",
    de: "Neuen Ordner erstellen",
  },
  deleteFolderKeepContents: {
    ar: "حذف المجلد مع الاحتفاظ بالمحتوى",
    en: "Delete folder, keep contents",
    de: "Ordner löschen, Inhalt behalten",
  },
  deleteTheFolderAndMoveItsContents: {
    ar: "حذف المجلد ونقل محتوياته إلى المجلد الأصل؟ لن تُحذف الأشجار.",
    en: "Delete the folder and move its contents to its parent? Trees will be kept.",
    de: "Ordner löschen und Inhalt in den übergeordneten Ordner verschieben? Bäume bleiben erhalten.",
  },
  // Library > Sidebar > Drag, resize and expand
  dragToMoveInTheLibrary: {
    ar: "سحب للنقل في المكتبة",
    en: "Drag to move in the library",
    de: "Zum Verschieben in der Bibliothek ziehen",
  },
  dragToResizeDoubleClickToReset: {
    ar: "اسحب لتغيير العرض، وانقر مرتين لإعادة العرض الافتراضي",
    en: "Drag to resize; double-click to reset the width",
    de: "Zum Skalieren ziehen; Doppelklick stellt die Standardbreite wieder her",
  },
  // Library > Folders > Labels, color and validation
  editFolder: { ar: "تعديل المجلد", en: "Edit folder", de: "Ordner bearbeiten" },
  editNameAndColor: {
    ar: "تعديل الاسم واللون",
    en: "Edit name and color",
    de: "Name und Farbe bearbeiten",
  },
  expandLibrary: { ar: "توسيع المكتبة", en: "Expand library", de: "Bibliothek ausklappen" },
  folder: { ar: "مجلد", en: "Folder", de: "Ordner" },
  folder2: { ar: "المجلد", en: "Folder", de: "Ordner" },
  folderColor: { ar: "لون المجلد", en: "Folder color", de: "Ordnerfarbe" },
  folderName: { ar: "اسم المجلد", en: "Folder name", de: "Ordnername" },
  folderNamesCannotExceed100Characters: {
    ar: "اسم المجلد لا يتجاوز 100 حرف.",
    en: "Folder names cannot exceed 100 characters.",
    de: "Ordnernamen dürfen höchstens 100 Zeichen lang sein.",
  },
  folderNotFound: {
    ar: "المجلد غير موجود.",
    en: "Folder not found.",
    de: "Ordner nicht gefunden.",
  },
  folderOperations: { ar: "عمليات المجلد", en: "Folder operations", de: "Ordneraktionen" },
  // Library > ZIP import and export > Scope and archive validation
  exportManagementTree: {
    ar: "تصدير شجرة الإدارة المتقدمة",
    en: "Export advanced management tree",
    de: "Baum der erweiterten Verwaltung exportieren",
  },
  exportSelectedTrees: {
    ar: "تصدير الأشجار المحددة",
    en: "Export selected trees",
    de: "Ausgewählte Bäume exportieren",
  },
  exportAllTrees: { ar: "تصدير الكل", en: "Export all", de: "Alle exportieren" },
  libraryUnsupportedFilesSkipped: {
    ar: "تُجاهلت الملفات غير المدعومة وملفات النظام.",
    en: "Unsupported and system files were skipped.",
    de: "Nicht unterstützte Dateien und Systemdateien wurden übersprungen.",
  },
  libraryImportOnlyInManagement: {
    ar: "لاستيراد ملف ZIP افتح الاستيراد من شجرة الإدارة المتقدمة.",
    en: "To import ZIP, open Import in Advanced Management.",
    de: "Öffne zum ZIP-Import den Import in der erweiterten Verwaltung.",
  },
  invalidLibraryArchive: {
    ar: "هذا الملف ليس أرشيف مكتبة أغصان صالحًا.",
    en: "This is not a valid Aghsan library archive.",
    de: "Die Datei ist kein gültiges Aghsan-Bibliotheksarchiv.",
  },
  libraryArchiveEmptySelection: {
    ar: "اختر شجرة أو مجلدًا واحدًا على الأقل.",
    en: "Choose at least one tree or folder.",
    de: "Wähle mindestens einen Baum oder Ordner aus.",
  },
  // Library > ZIP import and export > Export, restore and file handling
  libraryArchiveExportHint: {
    ar: "يحتفظ ملف ZIP بالأشجار المحفوظة وبنية المجلدات والمرفقات. ويشمل المجلد المحدد محتواه.",
    en: "The ZIP preserves saved trees, folder hierarchy and attachments. A selected folder includes its contents.",
    de: "Die ZIP-Datei enthält gespeicherte Bäume, Ordnerstruktur und Anhänge. Ein ausgewählter Ordner enthält seinen gesamten Inhalt.",
  },
  libraryArchiveImportCopies: {
    ar: "استيراد كنسخ خاصة",
    en: "Import as private copies",
    de: "Als private Kopien importieren",
  },
  libraryArchiveImported: { ar: "تم الاستيراد", en: "Imported", de: "Importiert" },
  libraryArchiveImportConfirm: {
    ar: "هل تريد استيراد المجلدات والأشجار من هذا الأرشيف؟",
    en: "Import the folders and trees from this archive?",
    de: "Ordner und Bäume aus diesem Archiv importieren?",
  },
  libraryArchiveImportHint: {
    ar: "تُطابَق المجلدات بحسب الاسم والمسار، وتُنشأ المجلدات الناقصة. تُضاف الملفات كأشجار خاصة من دون استبدال الموجود.",
    en: "Folders are matched by name and path; missing folders are created. Files become private trees without replacing existing content.",
    de: "Ordner werden nach Name und Pfad zugeordnet; fehlende Ordner werden erstellt. Dateien werden zu privaten Bäumen, ohne vorhandene Inhalte zu ersetzen.",
  },
  libraryArchiveMissingAttachment: {
    ar: "أحد المرفقات غير متاح. لم يُنشأ ملف ZIP ناقص.",
    en: "An attachment is unavailable. No incomplete ZIP was created.",
    de: "Ein Anhang fehlt. Es wurde keine unvollständige ZIP-Datei erstellt.",
  },
  libraryArchiveSaveFirst: {
    ar: "احفظ تغييرات الشجرة المفتوحة قبل المتابعة.",
    en: "Save changes to the open tree before continuing.",
    de: "Speichere die Änderungen am geöffneten Baum, bevor du fortfährst.",
  },
  libraryArchiveTooLarge: {
    ar: "الأرشيف كبير جدًا. الحد 24 ميبيبايت لملف ZIP و30 ميبيبايت بعد فك الضغط. جرّب اختيار مجلدات أو أشجار أقل.",
    en: "This archive exceeds 24 MiB zipped or 30 MiB unpacked. Select fewer folders or trees.",
    de: "Das Archiv überschreitet 24 MiB als ZIP oder 30 MiB entpackt. Wähle weniger Ordner oder Bäume aus.",
  },
  libraryArchiveTrees: { ar: "أشجار", en: "trees", de: "Bäume" },
  // Library > Folders > Placement and ordering rules
  folders: { ar: "المجلدات", en: "Folders", de: "Ordner" },
  foldersAndTreesCanOnlyBePlaced: {
    ar: "يمكن وضع المجلدات والأشجار داخل مجلد فقط.",
    en: "Folders and trees can only be placed inside a folder.",
    de: "Ordner und Bäume können nur in einem Ordner platziert werden.",
  },
  foldersAreCategoriesAndTreesAreItems: {
    ar: "المجلدات أصناف والأشجار عناصر. تُطبّق التغييرات على مكتبتك بعد الحفظ فقط.",
    en: "Folders are categories and trees are items. Changes apply to your library only after saving.",
    de: "Ordner sind Kategorien und Bäume sind Elemente. Änderungen werden erst beim Speichern auf deine Bibliothek angewendet.",
  },
  foldersChangedInAnotherWindowRetryAfter: {
    ar: "تغيّرت المجلدات من نافذة أخرى. أعد المحاولة بعد تحديث المكتبة.",
    en: "Folders changed in another window. Retry after refreshing the library.",
    de: "Ordner wurden in einem anderen Fenster geändert. Nach Aktualisierung der Bibliothek erneut versuchen.",
  },
  groupTreesBy: { ar: "عرض الأشجار حسب", en: "Group trees by", de: "Bäume gruppieren nach" },
  invalidFolder: { ar: "مجلد غير صالح.", en: "Invalid folder.", de: "Ungültiger Ordner." },
  invalidFolderColor: {
    ar: "لون المجلد غير صالح.",
    en: "Invalid folder color.",
    de: "Ungültige Ordnerfarbe.",
  },
  invalidFolderPosition: {
    ar: "ترتيب المجلد غير صالح.",
    en: "Invalid folder position.",
    de: "Ungültige Ordnerposition.",
  },
  invalidReorderDirection: {
    ar: "اتجاه الترتيب غير صالح.",
    en: "Invalid reorder direction.",
    de: "Ungültige Sortierrichtung.",
  },
  libraryItemsCanOnlyBePlacedInside: {
    ar: "يمكن الإدخال إلى مجلد فقط في المكتبة.",
    en: "Library items can only be placed inside folders.",
    de: "Bibliothekseinträge können nur in Ordner eingefügt werden.",
  },
  // Library > Sidebar > Root, types and movement
  mainLibrary: { ar: "المكتبة الرئيسية", en: "Main library", de: "Hauptbibliothek" },
  mainLibraryHoldHint: {
    ar: "اضغط للطي أو لعرض المستوى الأول. اضغط مطوّلًا أو استخدم Shift+Enter لفتح كل المستويات.",
    en: "Press to collapse or show the first level. Hold or use Shift+Enter to expand every level.",
    de: "Drücken zum Einklappen oder Anzeigen der ersten Ebene. Gedrückt halten oder Umschalt+Enter drücken, um alle Ebenen zu öffnen.",
  },
  manageTypes: { ar: "إدارة الأنواع", en: "Manage types", de: "Typen verwalten" },
  moveAndReorderFolder: {
    ar: "نقل المجلد وإعادة ترتيبه",
    en: "Move and reorder folder",
    de: "Ordner verschieben und neu anordnen",
  },
  movedInTheLibrary: {
    ar: "تم النقل في المكتبة.",
    en: "Moved in the library.",
    de: "In der Bibliothek verschoben.",
  },
  moveFolderDown: {
    ar: "تأخير المجلد",
    en: "Move folder down",
    de: "Ordner nach unten verschieben",
  },
  moveFolderUp: { ar: "تقديم المجلد", en: "Move folder up", de: "Ordner nach oben verschieben" },
  // Library > Folders > Creation and selection
  newFolder: { ar: "مجلد جديد", en: "New folder", de: "Neuer Ordner" },
  newTree: { ar: "شجرة جديدة", en: "New tree", de: "Neuer Baum" },
  noTreesInThisGroup: {
    ar: "لا توجد أشجار في هذه المجموعة.",
    en: "No trees in this group.",
    de: "Keine Bäume in dieser Gruppe.",
  },
  openLibrary: { ar: "فتح المكتبة", en: "Open library", de: "Bibliothek öffnen" },
  parentFolder: { ar: "المجلد الأصل", en: "Parent folder", de: "Übergeordneter Ordner" },
  parentFolderNotFound: {
    ar: "المجلد الأصل غير موجود.",
    en: "Parent folder not found.",
    de: "Übergeordneter Ordner nicht gefunden.",
  },
  positionAmongFolders: {
    ar: "الموضع بين المجلدات",
    en: "Position among folders",
    de: "Position unter den Ordnern",
  },
  resizeLibrarySidebar: {
    ar: "تغيير عرض المكتبة",
    en: "Resize library sidebar",
    de: "Bibliotheksleiste skalieren",
  },
  // Library > Sidebar > Save and conflict feedback
  saveFolder: { ar: "حفظ المجلد", en: "Save folder", de: "Ordner speichern" },
  shared: { ar: "مشتركة", en: "Shared", de: "Geteilt" },
  theLibraryChangedInAnotherWindowReopen: {
    ar: "تغيّرت المكتبة من نافذة أخرى. أعد فتح الإدارة المتقدمة قبل الحفظ.",
    en: "The library changed in another window. Reopen advanced management before saving.",
    de: "Die Bibliothek wurde in einem anderen Fenster geändert. Öffne die erweiterte Verwaltung vor dem Speichern erneut.",
  },
  theLibraryChangedPleaseTryAgain: {
    ar: "تغيّرت المكتبة. أعد المحاولة.",
    en: "The library changed. Please try again.",
    de: "Die Bibliothek wurde geändert. Bitte erneut versuchen.",
  },
  treeDataRepresentation: {
    ar: "التمثيل الشجري للبيانات",
    en: "Tree Data Representation",
    de: "Baumdarstellung von Daten",
  },
  treeTypes: { ar: "أنواع الأشجار", en: "Tree types", de: "Baumtypen" },
  yourTreesWillAppearHere: {
    ar: "أشجارك ستظهر هنا.",
    en: "Your trees will appear here.",
    de: "Deine Bäume erscheinen hier.",
  },

  // Editing > Nodes & trees > Branch creation and types
  aCategoryCanContainCategoriesAndItems: {
    ar: "الصنف هو مجلد يمكن أن يحتوي أصنافًا وعناصر. العنصر يمكن أن يحتوي عناصر فقط. تُرتّب الأصناف قبل العناصر دائمًا.",
    en: "A category can contain categories and items. An item can contain items only. Categories always appear before items.",
    de: "Eine Kategorie kann Kategorien und Elemente enthalten. Ein Element darf nur Elemente enthalten. Kategorien erscheinen immer vor Elementen.",
  },
  aCategoryCannotBePlacedUnderAn: {
    ar: "لا يمكن وضع صنف تحت عنصر.",
    en: "A category cannot be placed under an item.",
    de: "Eine Kategorie darf nicht unter einem Element stehen.",
  },
  addBranch: { ar: "اضافة فرع", en: "Add branch", de: "Zweig hinzufügen" },
  addSibling: { ar: "اضافة شقيق", en: "Add sibling", de: "Nachbarknoten hinzufügen" },
  addNode: { ar: "أضف عقدة", en: "Add node", de: "Knoten hinzufügen" },
  addNodeToFavorites: {
    ar: "إضافة إلى المفضّلة",
    en: "Add to favorites",
    de: "Zu Favoriten hinzufügen",
  },
  addSubcategory: { ar: "إضافة صنف فرعي", en: "Add subcategory", de: "Unterkategorie hinzufügen" },
  advancedActions: { ar: "إجراءات متقدمة", en: "Advanced actions", de: "Erweiterte Aktionen" },
  allFields: { ar: "جميع الحقول", en: "All fields", de: "Alle Felder" },
  // Editing > Nodes & trees > Validation, create and delete
  applyNode: { ar: "اعتماد العقدة", en: "Apply node", de: "Knoten übernehmen" },
  aTreeCannotContainACycle: {
    ar: "لا يمكن إنشاء دورة داخل الشجرة.",
    en: "A tree cannot contain a cycle.",
    de: "Ein Baum darf keinen Zyklus enthalten.",
  },
  bulkRepresentationConflict: {
    ar: "نوع العقدة الجديد لا يناسب عناصرها أو بيانات الاختبار فيها. غيّر النوع لعقد متوافقة فقط.",
    en: "The new node type is not compatible with its children or quiz data. Select only compatible nodes.",
    de: "Der neue Knotentyp passt nicht zu Unterknoten oder Quizdaten. Wähle nur passende Knoten aus.",
  },
  categoriesAndItems: {
    ar: "الصنف والعنصر",
    en: "Categories and items",
    de: "Kategorien und Elemente",
  },
  categoryFolder: { ar: "صنف (مجلد)", en: "Category (folder)", de: "Kategorie (Ordner)" },
  confirmDeleteSelected: { ar: "احذف العقد", en: "Delete nodes", de: "Knoten löschen" },
  content: { ar: "محتوى", en: "Content", de: "Inhalte" },
  createFailed: { ar: "تعذّر الإنشاء.", en: "Could not create.", de: "Erstellen fehlgeschlagen." },
  createNewTree: { ar: "أنشئ شجرة جديدة", en: "Create a new tree", de: "Neuen Baum erstellen" },
  createTree: { ar: "إنشاء الشجرة", en: "Create tree", de: "Baum erstellen" },
  delete0AndAllDescendantsYouCan: {
    ar: "حذف «{0}» وجميع فروعها؟ يمكنك التراجع قبل الحفظ.",
    en: "Delete “{0}” and all descendants? You can undo before saving.",
    de: "„{0}“ mit allen Unterknoten löschen? Vor dem Speichern kannst du dies rückgängig machen.",
  },
  // Editing > Bulk operations > Deletion scope and confirmation
  deleteSavedView: {
    ar: "حذف طريقة العرض",
    en: "Delete saved view",
    de: "Gespeicherte Ansicht löschen",
  },
  deleteSelected: { ar: "حذف المحدد", en: "Delete selected", de: "Auswahl löschen" },
  deleteSelectedCanUndo: {
    ar: "يمكنك التراجع قبل حفظ الشجرة.",
    en: "You can undo this before saving the tree.",
    de: "Du kannst dies vor dem Speichern des Baums rückgängig machen.",
  },
  deleteSelectedChanged: {
    ar: "تغيّرت الشجرة. أغلق النافذة وحدّد العقد من جديد.",
    en: "The tree changed. Close this dialog and select the nodes again.",
    de: "Der Baum wurde geändert. Schließe diesen Dialog und wähle die Knoten erneut aus.",
  },
  deleteSelectedCount: {
    ar: "عدد العقد التي ستُحذف: {0}.",
    en: "Nodes to delete: {0}.",
    de: "Zu löschende Knoten: {0}.",
  },
  deleteSelectedWithDescendants: {
    ar: "سيُحذف {0} من العقد، بما فيها العقد المحددة ({1}) وكل ما يتفرّع منها.",
    en: "This deletes {0} nodes in total: the selected nodes ({1}) and their descendants.",
    de: "Insgesamt werden {0} Knoten gelöscht: die ausgewählten Knoten ({1}) und ihre Unterknoten.",
  },
  deleteTree: { ar: "حذف الشجرة", en: "Delete tree", de: "Baum löschen" },
  deleteWithAllDescendants: {
    ar: "حذف مع كل الفروع",
    en: "Delete with all descendants",
    de: "Mit allen Unterknoten löschen",
  },
  // Editing > Nodes & trees > Depth, edit and favorites
  depth: { ar: "العمق", en: "Depth", de: "Tiefe" },
  editData: { ar: "تعديل البيانات", en: "Edit data", de: "Daten bearbeiten" },
  editFailed: {
    ar: "تعذّر التعديل.",
    en: "Could not save the edit.",
    de: "Die Änderung konnte nicht gespeichert werden.",
  },
  editNode: { ar: "تعديل العقدة", en: "Edit node", de: "Knoten bearbeiten" },
  editSelected: { ar: "تعديل المحدد", en: "Edit selected", de: "Auswahl bearbeiten" },
  enableFieldsToApplyToAllSelected: {
    ar: "فعّل الحقول التي تريد تطبيقها على جميع العناصر المحددة.",
    en: "Enable fields to apply to all selected items.",
    de: "Felder aktivieren, die für alle ausgewählten Elemente gelten sollen.",
  },
  directEntryFoldBlankLevels: {
    ar: "طيّ أو إظهار المستويات الفارغة",
    en: "Show or hide blank levels",
    de: "Leere Ebenen ein- oder ausklappen",
  },
  expandOrCollapse: { ar: "فتح أو إغلاق ", en: "Expand or collapse ", de: "Auf- oder zuklappen: " },
  favoriteNodes: {
    ar: "عرض المفضّلة فقط",
    en: "Show favorites only",
    de: "Nur Favoriten anzeigen",
  },
  // Editing > Nodes & trees > Invalid fields and missing sources
  invalidName: { ar: "اسم غير صالح.", en: "Invalid name.", de: "Ungültiger Name." },
  invalidNodeData: {
    ar: "بيانات عقدة غير صالحة.",
    en: "Invalid node data.",
    de: "Ungültige Knotendaten.",
  },
  invalidSource: { ar: "مصدر غير صالح.", en: "Invalid source.", de: "Ungültige Quelle." },
  invalidTreeColor: {
    ar: "لون الشجرة غير صالح.",
    en: "Invalid tree color.",
    de: "Ungültige Baumfarbe.",
  },
  invalidTreeData: {
    ar: "بيانات الشجرة غير صالحة.",
    en: "Invalid tree data.",
    de: "Ungültige Baumdaten.",
  },
  invalidType: { ar: "نوع غير صالح.", en: "Invalid type.", de: "Ungültiger Typ." },
  itemLeaf: { ar: "عنصر (ورقة)", en: "Item (leaf)", de: "Element (Blatt)" },
  itemNotFound: {
    ar: "العنصر غير موجود.",
    en: "The item was not found.",
    de: "Das Element wurde nicht gefunden.",
  },
  // Editing > Nodes & trees > Open, rename and ownership
  knowledge: { ar: "معرفة", en: "Knowledge", de: "Wissen" },
  newCopyName: { ar: "اسم النسخة الجديدة", en: "New copy name", de: "Name der neuen Kopie" },
  newNode: { ar: "عقدة جديدة", en: "New node", de: "Neuer Knoten" },
  nodeNotFound: { ar: "العقدة غير موجودة.", en: "Node not found.", de: "Knoten nicht gefunden." },
  nodeOperations: { ar: "عمليات العقدة", en: "Node operations", de: "Knotenaktionen" },
  noFavoriteNodes: {
    ar: "لا توجد عقد مفضّلة تطابق العرض الحالي والفلاتر.",
    en: "No favorite nodes match this view and its filters.",
    de: "Keine favorisierten Knoten passen zu dieser Ansicht und ihren Filtern.",
  },
  noNodesAtThisLevel: {
    ar: "لا توجد عقد في هذا المستوى.",
    en: "No nodes at this level.",
    de: "Keine Knoten auf dieser Ebene.",
  },
  notFound: { ar: "غير موجود.", en: "Not found.", de: "Nicht gefunden." },
  onlyOwnerCanDelete: {
    ar: "الحذف متاح للمالك فقط.",
    en: "Only the owner can delete this.",
    de: "Nur der Eigentümer kann dies löschen.",
  },
  onlyTheOwnerCanEditThisTree: {
    ar: "التعديل متاح للمالك فقط.",
    en: "Only the owner can edit this tree.",
    de: "Nur der Eigentümer kann diesen Baum bearbeiten.",
  },
  openTree: { ar: "فتح الشجرة", en: "Open tree", de: "Baum öffnen" },
  operationsFor: { ar: "عمليات ", en: "Operations for ", de: "Aktionen für " },
  order: { ar: "الترتيب", en: "Order", de: "Reihenfolge" },
  parentNotFound: {
    ar: "الأصل غير موجود.",
    en: "The parent node was not found.",
    de: "Der übergeordnete Knoten wurde nicht gefunden.",
  },
  permanentlyDeleteThisTreeAndAllIts: {
    ar: "حذف الشجرة وكل عقدها نهائيًا من قاعدة البيانات؟",
    en: "Permanently delete this tree and all its nodes from the database?",
    de: "Diesen Baum mit allen Knoten dauerhaft aus der Datenbank löschen?",
  },
  redo: { ar: "تقدم", en: "Redo", de: "Wiederholen" },
  // Editing > Nodes & trees > Favorites and naming
  removeNodeFromFavorites: {
    ar: "إزالة من المفضّلة",
    en: "Remove from favorites",
    de: "Aus Favoriten entfernen",
  },
  rename: { ar: "إعادة تسمية", en: "Rename", de: "Umbenennen" },
  roomForANewBranch: {
    ar: "مساحة لغصن جديد",
    en: "Room for a new branch",
    de: "Platz für einen neuen Zweig",
  },
  // Editing > Save and history > Copies, conflicts and saved views
  saveACopyUsingCurrentFilters: {
    ar: "حفظ نسخة بفلتر العرض الحالي",
    en: "Save a copy using current filters",
    de: "Kopie mit aktuellen Filtern speichern",
  },
  saveConflict: { ar: "تعارض حفظ.", en: "Save conflict.", de: "Speicherkonflikt." },
  saveConflictReloadTree: {
    ar: "تعارض حفظ. أعد تحميل الشجرة.",
    en: "Save conflict. Reload the tree.",
    de: "Speicherkonflikt. Lade den Baum neu.",
  },
  saveCurrentView: {
    ar: "حفظ طريقة العرض الحالية",
    en: "Save current view",
    de: "Aktuelle Ansicht speichern",
  },
  savedViews: { ar: "طرق العرض المحفوظة", en: "Saved views", de: "Gespeicherte Ansichten" },
  saving: { ar: "جارٍ الحفظ…", en: "Saving…", de: "Wird gespeichert…" },
  shareTree: { ar: "مشاركة الشجرة", en: "Share tree", de: "Baum teilen" },
  showMore: { ar: "عرض المزيد", en: "Show more", de: "Mehr anzeigen" },
  showProperties: { ar: "عرض الخصائص", en: "Show properties", de: "Eigenschaften anzeigen" },
  // Editing > Save and history > Tree attributes and feedback
  theColorIsSavedWithSaveChanges: {
    ar: "يُحفظ اللون مع حفظ التغييرات.",
    en: "The color is saved with Save changes.",
    de: "Die Farbe wird mit Änderungen speichern gespeichert.",
  },
  theTypeIsSavedWithSaveChanges: {
    ar: "يُحفظ النوع مع حفظ التغييرات.",
    en: "The type is saved with Save changes.",
    de: "Der Typ wird mit Änderungen speichern gespeichert.",
  },
  thisTreeExceeds12MbSplitIt: {
    ar: "تجاوز محتوى الشجرة 12 ميغابايت. قسّمها إلى أشجار مترابطة.",
    en: "This tree exceeds 12 MB. Split it into connected trees.",
    de: "Dieser Baum überschreitet 12 MB. Teile ihn in verbundene Bäume auf.",
  },
  tree2: { ar: "شجرة", en: "tree", de: "Baum" },
  treeColor: { ar: "لون الشجرة", en: "Tree color", de: "Baumfarbe" },
  treeContent: { ar: "محتوى الشجرة", en: "Tree content", de: "Bauminhalt" },
  treeEditedInAnotherWindow: {
    ar: "تم تعديل الشجرة من نافذة أخرى. احفظ نسخة باسم جديد أو أعد تحميلها.",
    en: "The tree was edited in another window. Save a copy under a new name or reload it.",
    de: "Der Baum wurde in einem anderen Fenster bearbeitet. Speichere eine Kopie unter einem neuen Namen oder lade ihn neu.",
  },
  treeFolder: { ar: "مجلد الشجرة", en: "Tree folder", de: "Baumordner" },
  treeName: { ar: "اسم الشجرة", en: "Tree name", de: "Baumname" },
  treeNameRequired: {
    ar: "اسم الشجرة مطلوب.",
    en: "Enter a tree name.",
    de: "Gib einen Namen für den Baum ein.",
  },
  treeOperations: { ar: "عمليات الشجرة", en: "Tree operations", de: "Baumaktionen" },
  treeRoot: { ar: "جذر الشجرة", en: "Tree root", de: "Baumwurzel" },
  treeSaved: { ar: "تم حفظ الشجرة.", en: "Tree saved.", de: "Baum gespeichert." },
  treeType: { ar: "نوع الشجرة", en: "Tree type", de: "Baumtyp" },
  treeTypeNotFound: {
    ar: "نوع الشجرة غير موجود.",
    en: "The tree type was not found.",
    de: "Der Baumtyp wurde nicht gefunden.",
  },
  treeUnavailable: {
    ar: "الشجرة غير موجودة أو غير مسموحة.",
    en: "The tree was not found or is not accessible.",
    de: "Der Baum wurde nicht gefunden oder ist nicht zugänglich.",
  },
  undo: { ar: "تراجع", en: "Undo", de: "Rückgängig" },
  viewName: { ar: "اسم طريقة العرض", en: "View name", de: "Name der Ansicht" },

  // Editing > Move & copy > Placement and validation
  adaptChildOrSiblingNodes: {
    ar: "ملاءمة العقد الفرعية أو الشقيقة",
    en: "Adapt child or sibling nodes",
    de: "Unter- oder Geschwisterknoten anpassen",
  },
  aNodeCannotBeMovedIntoIts: {
    ar: "لا يمكن نقل العقدة إلى أحد فروعها.",
    en: "A node cannot be moved into its own branch.",
    de: "Ein Knoten kann nicht in seinen eigenen Zweig verschoben werden.",
  },
  aNodeCannotBeMovedIntoItself: {
    ar: "لا يمكن نقل العقدة إلى نفسها أو أحد فروعها.",
    en: "A node cannot be moved into itself or a descendant.",
    de: "Ein Knoten kann nicht in sich selbst oder einen Nachfahren verschoben werden.",
  },
  // Editing > Move & copy > Clipboard and moves
  branchCopied: { ar: "تم نسخ الفرع.", en: "Branch copied.", de: "Zweig kopiert." },
  branchCutChooseADestination: {
    ar: "تم قص الفرع. اختر وجهة اللصق.",
    en: "Branch cut. Choose a destination.",
    de: "Zweig ausgeschnitten. Wähle ein Ziel.",
  },
  cancelBranchCut: { ar: "إلغاء القص", en: "Cancel cut", de: "Ausschneiden abbrechen" },
  branchMoveAdjustedNodes: {
    ar: "عدد العقد الإضافية التي تغيّر موقعها: {0}.",
    en: "Other nodes reparented: {0}.",
    de: "Weitere Knoten mit neuer übergeordneter Ebene: {0}.",
  },
  carriedNodesCount: {
    ar: "العقد المحمولة: {0}",
    en: "Dragging {0} nodes",
    de: "Gezogene Knoten: {0}",
  },
  branchClipboardActions: {
    ar: "نسخ وقص ولصق",
    en: "Copy, cut and paste",
    de: "Kopieren, Ausschneiden und Einfügen",
  },
  branchMoveGroupCompleted: {
    ar: "انتقلت الفروع المحددة ({0}) إلى {1}",
    en: "Moved selected branches ({0}) to {1}",
    de: "Ausgewählte Zweige ({0}) verschoben nach: {1}",
  },
  branchMoveCompleted: {
    ar: "انتقلت «{0}» إلى {1}",
    en: "Moved “{0}” to {1}",
    de: "„{0}“ wurde verschoben nach: {1}",
  },
  branchMoveDestination: { ar: "الوجهة: {0}", en: "Destination: {0}", de: "Ziel: {0}" },
  branchMoveHiddenByFilter: {
    ar: "قد لا تظهر العقدة ضمن نتائج الفلتر الحالي.",
    en: "The active filter may hide this node.",
    de: "Der aktive Filter kann diesen Knoten ausblenden.",
  },
  branchNotFound: {
    ar: "الفرع غير موجود.",
    en: "The branch was not found.",
    de: "Der Zweig wurde nicht gefunden.",
  },
  // Editing > Move & copy > Multi-selection actions
  bulkAddChildren: {
    ar: "اضافة فرع لكل عقدة",
    en: "Add a child to each node",
    de: "Jedem Knoten einen Unterknoten hinzufügen",
  },
  bulkAddSiblings: {
    ar: "اضافة شقيق لكل عقدة",
    en: "Add a sibling to each node",
    de: "Jedem Knoten einen Nachbarknoten hinzufügen",
  },
  bulkCollapseBranches: {
    ar: "إغلاق الفروع المحدّدة",
    en: "Collapse selected branches",
    de: "Ausgewählte Zweige einklappen",
  },
  bulkCutSameTree: {
    ar: "يمكن نقل عدة فروع داخل الشجرة نفسها فقط.",
    en: "Multiple branches can only be moved within their original tree.",
    de: "Mehrere Zweige können nur innerhalb ihres ursprünglichen Baums verschoben werden.",
  },
  bulkCutSingleDestination: {
    ar: "للصق الفروع المقصوصة، اختر وجهة واحدة.",
    en: "Select one destination for cut branches.",
    de: "Wähle ein Ziel für ausgeschnittene Zweige.",
  },
  bulkDestination: { ar: "الوجهة", en: "Destination", de: "Ziel" },
  bulkDifferentParents: {
    ar: "للترتيب اليدوي، اختر عقداً تحت نفس الأب.",
    en: "Manual ordering requires the same parent.",
    de: "Für manuelles Sortieren ist derselbe Elternknoten erforderlich.",
  },
  bulkDuplicate: { ar: "تكرار الفروع", en: "Duplicate branches", de: "Zweige duplizieren" },
  bulkExpandBranches: {
    ar: "فتح الفروع المحدّدة",
    en: "Expand selected branches",
    de: "Ausgewählte Zweige aufklappen",
  },
  bulkHiddenOnly: {
    ar: "كل المحدّد مخفي. اختر إدراجه صراحةً.",
    en: "All selected nodes are hidden. Include them explicitly.",
    de: "Alle ausgewählten Knoten sind ausgeblendet. Beziehe sie ausdrücklich ein.",
  },
  bulkIncludeHidden: {
    ar: "ضمّ {0} عقد مخفية إلى العملية",
    en: "Include {0} hidden nodes",
    de: "{0} ausgeblendete Knoten einbeziehen",
  },
  bulkMixedKinds: {
    ar: "رتّب الأصناف والعناصر في دفعتين منفصلتين.",
    en: "Reorder categories and items in separate batches.",
    de: "Kategorien und Elemente getrennt umsortieren.",
  },
  bulkMoveTo: { ar: "نقل إلى…", en: "Move to…", de: "Verschieben nach…" },
  bulkMultipleValues: { ar: "قيم متعددة", en: "Multiple values", de: "Mehrere Werte" },
  bulkNoAllowedParents: {
    ar: "الوجهات التالية لا تقبل هذه العملية: {0}",
    en: "These destinations do not allow this action: {0}",
    de: "Diese Ziele erlauben die Aktion nicht: {0}",
  },
  bulkNoReorderTarget: {
    ar: "لا توجد عقدة مجاورة في هذا الاتجاه.",
    en: "No adjacent node in this direction.",
    de: "Kein Nachbarknoten in dieser Richtung.",
  },
  bulkOperations: {
    ar: "عمليات على المحدّد",
    en: "Selected node actions",
    de: "Aktionen für Auswahl",
  },
  bulkRenamePattern: {
    ar: "نمط الاسم ({name} للاسم الحالي و{n} للرقم)",
    en: "Name pattern ({name} for existing name, {n} for number)",
    de: "Namensmuster ({name} für den bisherigen Namen, {n} für die Nummer)",
  },
  bulkTreeRoot: {
    ar: "أعلى مستوى في الشجرة",
    en: "Top level of the tree",
    de: "Oberste Ebene des Baums",
  },
  // Editing > Move & copy > Copy, cut and detach
  copyAndMove: { ar: "نسخ ونقل", en: "Copy and move", de: "Kopieren und verschieben" },
  copyBranch: { ar: "نسخ الفرع", en: "Copy branch", de: "Zweig kopieren" },
  cutBranch: { ar: "قص الفرع", en: "Cut branch", de: "Zweig ausschneiden" },
  cannotDetachShortcut: {
    ar: "لا يمكن فصل اختصار وحده. انتقل إلى عقدته الأصلية أولًا.",
    en: "A shortcut cannot be detached on its own. Open its original node first.",
    de: "Eine Verknüpfung kann nicht allein abgetrennt werden. Öffne zuerst den Originalknoten.",
  },
  saveThenDetach: { ar: "احفظ ثم حوّل", en: "Save and detach", de: "Speichern und abtrennen" },
  detachBreaksShortcutLinks: {
    ar: "سيفصل النقل {0} من الاختصارات عن عقدها الأصلية؛ يمكنك إصلاحها بعد النقل.",
    en: "This move will separate {0} shortcut(s) from their originals. You can repair them after moving.",
    de: "Dadurch werden {0} Verknüpfung(en) vom Original getrennt. Du kannst sie danach reparieren.",
  },
  detachedTreeLibraryRefresh: {
    ar: "أُنشئت الشجرة الجديدة. حدّث المكتبة إذا لم تظهر في القائمة.",
    en: "The new tree was created. Refresh the library if it does not appear.",
    de: "Der neue Baum wurde erstellt. Aktualisiere die Bibliothek, falls er nicht angezeigt wird.",
  },
  detachAsASeparateTree: {
    ar: "تحويل إلى شجرة مستقلة",
    en: "Detach as a separate tree",
    de: "Als eigenen Baum abtrennen",
  },
  // Editing > Move & copy > Drag and indent
  dragANodeOntoAnotherToMove: {
    ar: "اسحب عقدة فوق أخرى لنقلها إلى داخلها",
    en: "Drag a node onto another to move it inside",
    de: "Ziehe einen Knoten auf einen anderen, um ihn darin abzulegen",
  },
  dragToMoveAndReorder: {
    ar: "سحب للنقل والترتيب",
    en: "Drag to move and reorder",
    de: "Zum Verschieben und Sortieren ziehen",
  },
  indent: { ar: "إدخال", en: "Indent", de: "Einrücken" },
  moveRepresentationQuestion: {
    ar: "هذا الموضع لا يقبل نوع التمثيل الحالي. هل تريد المتابعة بالتغييرات التالية؟",
    en: "This position does not accept the current node type. Apply these changes and move?",
    de: "An dieser Position ist der aktuelle Knotentyp nicht zulässig. Änderungen übernehmen und verschieben?",
  },
  moveRepresentationDetail: {
    ar: "«{0}»: من {1} إلى {2}.",
    en: "“{0}”: from {1} to {2}.",
    de: "„{0}“: von {1} zu {2}.",
  },
  moveRepresentationMore: {
    ar: "و{0} عقد أخرى.",
    en: "And {0} more nodes.",
    de: "Und {0} weitere Knoten.",
  },
  moveChangeRepresentation: {
    ar: "غيّر النوع وانقل",
    en: "Change type and move",
    de: "Typ ändern und verschieben",
  },
  moveRepresentationStale: {
    ar: "تغيّرت الشجرة أثناء التأكيد. أعد محاولة الإزاحة.",
    en: "The tree changed while you were confirming. Try the move again.",
    de: "Der Baum wurde während der Bestätigung geändert. Versuche die Verschiebung erneut.",
  },
  indentAndOutdent: { ar: "إدخال وإخراج", en: "Indent and outdent", de: "Einrücken und ausrücken" },
  indentIntoThePreviousSiblingAsIts: {
    ar: "الإدخال إلى الشقيق السابق كآخر ابن. الإخراج لوحدها يُبقي أبناءها تحت الأب الحالي.",
    en: "Indent into the previous sibling as its last child. Outdenting alone leaves children under the current parent.",
    de: "Als letztes Kind des vorherigen Geschwisters einrücken. Beim Ausrücken ohne Kinder bleiben diese unter dem bisherigen Elternknoten.",
  },
  indentOnlyThisNode: {
    ar: "إدخال لوحدها",
    en: "Indent only this node",
    de: "Nur diesen Knoten einrücken",
  },
  indentWithChildren: {
    ar: "إدخال مع الأبناء",
    en: "Indent with children",
    de: "Mit Kindern einrücken",
  },
  // Editing > Move & copy > Destination and reordering
  invalidDropPosition: {
    ar: "موضع النقل غير صالح.",
    en: "Invalid drop position.",
    de: "Ungültige Ablageposition.",
  },
  moveEarlierAmongSiblings: {
    ar: "تقديم بين الأشقاء",
    en: "Move earlier among siblings",
    de: "Unter Geschwistern nach vorne verschieben",
  },
  moveLaterAmongSiblings: {
    ar: "تأخير بين الأشقاء",
    en: "Move later among siblings",
    de: "Unter Geschwistern nach hinten verschieben",
  },
  moveNode: { ar: "نقل العقدة", en: "Move node", de: "Knoten verschieben" },
  moveOrReorder: {
    ar: "نقل أو إعادة ترتيب",
    en: "Move or reorder",
    de: "Verschieben oder umsortieren",
  },
  newParent: { ar: "الأصل الجديد", en: "New parent", de: "Neuer übergeordneter Knoten" },
  notSelected: { ar: "غير محدد", en: "Not selected", de: "Nicht ausgewählt" },
  // Editing > Move & copy > Outdent and paste
  outdent: { ar: "إخراج", en: "Outdent", de: "Ausrücken" },
  outdentOnlyThisNode: {
    ar: "إخراج لوحدها",
    en: "Outdent only this node",
    de: "Nur diesen Knoten ausrücken",
  },
  outdentWithChildrenAndAdoptFollowingSiblings: {
    ar: "إخراج مع الأبناء مع دمج العقد تحتها",
    en: "Outdent with children and adopt following siblings",
    de: "Mit Kindern ausrücken und folgende Geschwister übernehmen",
  },
  outdentWithChildrenKeepFollowingSiblingsIn: {
    ar: "إخراج مع الأبناء دون دمج العقد تحتها",
    en: "Outdent with children, keep following siblings in place",
    de: "Mit Kindern ausrücken, folgende Geschwister beibehalten",
  },
  pasteAsAChild: { ar: "لصق كفرع", en: "Paste as a child", de: "Als Unterknoten einfügen" },
  pasteAtCurrentLevel: {
    ar: "لصق في المستوى الحالي",
    en: "Paste at current level",
    de: "Auf aktueller Ebene einfügen",
  },
  // Editing > Move & copy > Cross-tree safeguards
  saveAndReloadBothTrees: {
    ar: "احفظ وأعد تحميل الشجرتين قبل النقل.",
    en: "Save and reload both trees before moving.",
    de: "Speichere beide Bäume und lade sie vor dem Verschieben neu.",
  },
  saveTheDestinationTreeBeforeMoving: {
    ar: "احفظ شجرة الوجهة قبل النقل.",
    en: "Save the destination tree before moving.",
    de: "Speichere den Zielbaum vor dem Verschieben.",
  },
  saveTheTreeBeforeCuttingABranch: {
    ar: "احفظ الشجرة قبل قص فرع منها.",
    en: "Save the tree before cutting a branch.",
    de: "Speichere den Baum, bevor du einen Zweig ausschneidest.",
  },
  saveTheTreeBeforeDetachingABranch: {
    ar: "احفظ تغييرات الشجرة قبل فصل الفرع.",
    en: "Save the tree before detaching a branch.",
    de: "Speichere den Baum, bevor du einen Zweig abtrennst.",
  },
  selectedAlone: { ar: "محدد لوحده", en: "Selected alone", de: "Einzeln ausgewählt" },
  selectedWithChildren: {
    ar: "محدد مع الأبناء",
    en: "Selected with children",
    de: "Mit Kindern ausgewählt",
  },
  siblingOrder: {
    ar: "ترتيب بين الأشقاء",
    en: "Sibling order",
    de: "Reihenfolge unter Geschwistern",
  },
  theBranchWasMovedBetweenTreesAnd: {
    ar: "تم نقل الفرع بين الشجرتين وحفظ التغيير.",
    en: "The branch was moved between trees and saved.",
    de: "Der Zweig wurde zwischen den Bäumen verschoben und gespeichert.",
  },
  theNodeIsAlreadyAtTheTop: {
    ar: "العقدة في المستوى الأعلى.",
    en: "The node is already at the top level.",
    de: "Der Knoten ist bereits auf der obersten Ebene.",
  },
  thereIsNoPrecedingSiblingToIndent: {
    ar: "لا يوجد شقيق سابق للإدخال إليه.",
    en: "There is no preceding sibling to indent into.",
    de: "Es gibt kein vorheriges Geschwister zum Einrücken.",
  },
  treeChangedBeforeMove: {
    ar: "الشجرة تغيّرت. أعد تحميلها قبل النقل.",
    en: "The tree changed. Reload it before moving.",
    de: "Der Baum wurde geändert. Lade ihn vor dem Verschieben neu.",
  },
  turn0AndItsDescendantsIntoA: {
    ar: "تحويل «{0}» وكل فروعها إلى شجرة مستقلة وإزالتها من الأصل؟",
    en: "Turn “{0}” and its descendants into a separate tree and remove it from this tree?",
    de: "„{0}“ mit allen Unterknoten als eigenen Baum speichern und aus diesem Baum entfernen?",
  },

  // Collaboration > Public sharing > Access and private copying
  copyTreeLink: { ar: "نسخ الرابط", en: "Copy link", de: "Link kopieren" },
  makePrivate: { ar: "تحويل إلى خاصة", en: "Make private", de: "Privat machen" },
  newTreesArePrivatePublicAccessRequires: {
    ar: "تُنشأ الشجرة خاصة بك. النشر للعامة يتطلب موافقة الأدمن.",
    en: "New trees are private. Public access requires administrator approval.",
    de: "Neue Bäume sind privat. Öffentlicher Zugriff erfordert die Zustimmung des Administrators.",
  },
  readOnlyView: { ar: "وضع العرض فقط", en: "Read-only view", de: "Nur-Lese-Ansicht" },
  saveAsPrivateCopy: {
    ar: "حفظ باسم / نسخة خاصة",
    en: "Save as / private copy",
    de: "Speichern unter / private Kopie",
  },
  theSharedTreeIsUnavailable: {
    ar: "الشجرة المشتركة غير متاحة.",
    en: "The shared tree is unavailable.",
    de: "Der geteilte Baum ist nicht verfügbar.",
  },
  // Collaboration > Public sharing > Links and access feedback
  treeLink: { ar: "رابط الشجرة", en: "Tree link", de: "Baumlink" },
  treeLinkCopied: { ar: "تم نسخ الرابط.", en: "Link copied.", de: "Link kopiert." },
  treeLinkCopyManually: {
    ar: "يمكنك نسخ الرابط من الحقل أعلاه.",
    en: "You can copy the link from the field above.",
    de: "Du kannst den Link aus dem Feld oben kopieren.",
  },
  treeLinkPrivate: {
    ar: "الرابط لا يغيّر صلاحيات الشجرة. يمكن فتحها فقط ممن لديه صلاحية.",
    en: "This link does not change permissions. Only people who already have access can open the tree.",
    de: "Der Link ändert keine Berechtigungen. Nur Personen mit bestehendem Zugriff können den Baum öffnen.",
  },
  treeLinkPublic: {
    ar: "يمكن لأي شخص لديه الرابط فتح هذه الشجرة العامة.",
    en: "Anyone with the link can open this public tree.",
    de: "Alle mit dem Link können diesen öffentlichen Baum öffnen.",
  },
  visibilityUpdated: {
    ar: "تم تحديث الصلاحية.",
    en: "Visibility updated.",
    de: "Sichtbarkeit aktualisiert.",
  },

  // Views > Table > Audit fields
  nodeCreatedAt: { ar: "تاريخ الإنشاء", en: "Created on", de: "Erstellt am" },
  nodeUpdatedAt: { ar: "تاريخ آخر تعديل", en: "Last edited on", de: "Zuletzt bearbeitet am" },
  nodeCreatedBy: { ar: "المنشئ", en: "Created by", de: "Erstellt von" },
  nodeUpdatedBy: { ar: "آخر من عدّل", en: "Last edited by", de: "Zuletzt bearbeitet von" },
  // Views > Table > Settings, sorting and column order
  arrangeColumns: { ar: "ترتيب الأعمدة", en: "Arrange columns", de: "Spalten anordnen" },
  expandUnavailableInFavorites: {
    ar: "فتح وإغلاق الكل غير متاح أثناء عرض المفضّلة فقط.",
    en: "Expand and collapse all are unavailable while showing favorites only.",
    de: "Alle auf- oder zuklappen ist in der Favoritenansicht nicht verfügbar.",
  },
  columnSortingOrFilteringIsActiveAll: {
    ar: "الفرز أو فلترة الأعمدة مفعّل؛ تظهر كل الفروع دون فتح وإغلاق.",
    en: "Column sorting or filtering is active; all branches appear without expand/collapse.",
    de: "Spaltensortierung oder Filterung ist aktiv; alle Zweige werden ohne Auf- und Zuklappen angezeigt.",
  },
  dataTable: { ar: "جدول البيانات", en: "Data table", de: "Datentabelle" },
  moveColumnEarlier: { ar: "تقديم العمود", en: "Move column earlier", de: "Spalte nach vorn" },
  moveColumnLater: { ar: "تأخير العمود", en: "Move column later", de: "Spalte nach hinten" },
  moveValueEarlier: { ar: "تقديم القيمة", en: "Move value up", de: "Wert nach oben" },
  moveValueLater: { ar: "تأخير القيمة", en: "Move value down", de: "Wert nach unten" },
  sortInValueOrder: {
    ar: "فرز حسب ترتيب القيم",
    en: "Sort by this order",
    de: "Nach dieser Reihenfolge sortieren",
  },
  systemDescriptionValueOrder: {
    ar: "ترتيب القيم الثابتة، بما فيها «بدون قيمة»، وفرز الصفوف من قائمة القيم في الجدول.",
    en: "Reorder fixed values, including “No value”, and sort rows from the table’s value picker.",
    de: "Feste Werte einschließlich „Ohne Wert“ anordnen und Tabellenzeilen danach sortieren.",
  },
  resetValueOrder: {
    ar: "إعادة ترتيب القيم",
    en: "Reset value order",
    de: "Wertreihenfolge zurücksetzen",
  },
  noValue2: { ar: "لا توجد قيمة", en: "No value", de: "Kein Wert" },
  // Views > Table > Pinning, widths and visibility
  pinColumn: { ar: "تثبيت العمود", en: "Pin column", de: "Spalte fixieren" },
  pinnedColumns: { ar: "الأعمدة المثبتة", en: "Pinned columns", de: "Fixierte Spalten" },
  requiredTableColumn: { ar: "عمود أساسي", en: "Required column", de: "Pflichtspalte" },
  fitTableColumnContents: { ar: "ضبط عرض الأعمدة حسب المحتوى", en: "Fit columns to content", de: "Spaltenbreite an Inhalt anpassen" },
  simpleTableHeader: { ar: "رأس أعمدة بسيط", en: "Simple column headers", de: "Einfache Spaltenköpfe" },
  resetTableColumnWidths: {
    ar: "إعادة عرض الأعمدة إلى الافتراضي",
    en: "Reset column widths",
    de: "Spaltenbreiten zurücksetzen",
  },
  sortPriorities: {
    ar: "أولويات فرز الأعمدة",
    en: "Column sort priorities",
    de: "Sortierprioritäten der Spalten",
  },
  systemDescriptionSortPriorities: {
    ar: "أول ضغطة على أيقونة الفرز ترتّب تصاعديًا، والثانية تنازليًا، والثالثة تلغي الفرز. اضغط رقم العمود لتغيير أولويته.",
    en: "Click the sort icon once for ascending, again for descending, and a third time to clear. Click a number to change its priority.",
    de: "Das Sortiersymbol wechselt zwischen aufsteigend, absteigend und aus. Ein Klick auf die Zahl ändert die Priorität.",
  },
  sortPriorityForColumn: {
    ar: "أولوية الفرز: {0}",
    en: "Sort priority: {0}",
    de: "Sortierpriorität: {0}",
  },
  sortPriorityHint: {
    ar: "اختر الترتيب. يُفرز الجدول بالعمود رقم ١ أولًا، وعند تساوي القيم ينتقل إلى العمود التالي.",
    en: "Choose the priority. Column 1 sorts first. The next column breaks ties.",
    de: "Wählen Sie die Priorität. Spalte 1 sortiert zuerst. Bei Gleichstand entscheidet die nächste Spalte.",
  },
  resizeTableColumn: { ar: "عرض العمود: {0}", en: "Column width: {0}", de: "Spaltenbreite: {0}" },
  hideAllColumns: { ar: "إخفاء جميع الأعمدة الاختيارية", en: "Hide all optional columns", de: "Alle optionalen Spalten ausblenden" },
  columnGroupBulkShow: { ar: "إظهار جميع أعمدة الصنف: {0}", en: "Show all columns in: {0}", de: "Alle Spalten einblenden: {0}" },
  columnGroupBulkHide: { ar: "إخفاء الأعمدة الاختيارية في الصنف: {0}", en: "Hide optional columns in: {0}", de: "Optionale Spalten ausblenden: {0}" },
  columnGroupBulkPin: { ar: "تثبيت جميع أعمدة الصنف: {0}", en: "Pin all columns in: {0}", de: "Alle Spalten fixieren: {0}" },
  columnGroupBulkUnpin: { ar: "إلغاء تثبيت جميع أعمدة الصنف: {0}", en: "Unpin all columns in: {0}", de: "Fixierung aller Spalten lösen: {0}" },
  tableColumnsCategories: { ar: "حسب الصنف", en: "By category", de: "Nach Kategorie" },
  tableColumnsDisplayOrder: { ar: "ترتيب العرض", en: "Display order", de: "Anzeigereihenfolge" },
  tableColumnsGeneral: { ar: "الأعمدة العامة", en: "General columns", de: "Allgemeine Spalten" },
  tableColumnsMetadata: { ar: "أعمدة البيانات العامة", en: "General information", de: "Allgemeine Zusatzinformationen" },
  tableColumnsTreeType: { ar: "أعمدة خاصة بنوع الشجرة", en: "Tree-type columns", de: "Spalten des Baumtyps" },
  tableColumnsCustom: { ar: "أعمدة أضافها المستخدم", en: "User-added columns", de: "Benutzerdefinierte Spalten" },
  tableColumnsEmptyCategory: { ar: "لا توجد أعمدة في هذا الصنف.", en: "No columns in this category.", de: "Keine Spalten in dieser Kategorie." },
  pinAllColumns: { ar: "تثبيت جميع الأعمدة", en: "Pin all columns", de: "Alle Spalten fixieren" },
  unpinAllColumns: { ar: "إلغاء تثبيت جميع الأعمدة", en: "Unpin all columns", de: "Alle Spalten lösen" },
  showAllColumns: { ar: "إظهار جميع الأعمدة", en: "Show all columns", de: "Alle Spalten anzeigen" },
  showOrHideColumns: {
    ar: "إظهار وإخفاء الأعمدة",
    en: "Show or hide columns",
    de: "Spalten ein- oder ausblenden",
  },
  table: { ar: "جدول", en: "Table", de: "Tabelle" },
  tableSettingsMenu: { ar: "خيارات الجدول", en: "Table options", de: "Tabellenoptionen" },
  unpinColumn: { ar: "إلغاء تثبيت العمود", en: "Unpin column", de: "Spalte lösen" },
  unpinnedColumns: {
    ar: "الأعمدة غير المثبتة",
    en: "Unpinned columns",
    de: "Nicht fixierte Spalten",
  },

  // Views > Cards > Front and back titles
  alsoShowTheTitleOnTheBack: {
    ar: "إظهار العنوان على الوجه الخلفي أيضًا",
    en: "Also show the title on the back",
    de: "Titel auch auf der Rückseite anzeigen",
  },
  backFace: { ar: "الوجه الخلفي", en: "Back face", de: "Rückseite" },
  // Views > Outline and slides > Formatting and spacing
  formatGridView: { ar: "إعدادات العرض الشبكي", en: "Grid view settings", de: "Einstellungen der Rasteransicht" },
  cardActionsDialogOnly: {
    ar: "خيارات البطاقة في مربع حوار فقط",
    en: "Show card actions only in the dialog",
    de: "Kartenaktionen nur im Dialog anzeigen",
  },
  gridFlipCardOnClick: { ar: "قلب البطاقة بالضغط عليها", en: "Flip a card when clicked", de: "Karte beim Anklicken umdrehen" },
  formatOutlineView: { ar: "تنسيق الشجرة", en: "Format tree view", de: "Baumansicht formatieren" },
  formatSlideView: { ar: "تنسيق الشرائح", en: "Format slides", de: "Folien formatieren" },
  outlineRowDensity: { ar: "كثافة السطور", en: "Row density", de: "Zeilendichte" },
  outlineLevelSpacing: {
    ar: "المسافة بين المستويات",
    en: "Spacing between levels",
    de: "Abstand zwischen Ebenen",
  },
  compactViewSpacing: { ar: "ضيّق", en: "Compact", de: "Kompakt" },
  defaultViewSpacing: { ar: "عادي", en: "Standard", de: "Standard" },
  roomyViewSpacing: { ar: "واسع", en: "Spacious", de: "Großzügig" },
  showOutlineGuides: {
    ar: "إظهار خطوط التفرّع",
    en: "Show branch guides",
    de: "Verzweigungslinien anzeigen",
  },
  // Views > Slides > Image fit, counter and transitions
  slideImageFit: { ar: "عرض الصورة", en: "Image fit", de: "Bildanpassung" },
  slideImageContain: {
    ar: "عرض الصورة كاملة",
    en: "Show the entire image",
    de: "Ganzes Bild anzeigen",
  },
  slideImageCover: {
    ar: "ملء المساحة بالصورة",
    en: "Fill the image area",
    de: "Bildfläche ausfüllen",
  },
  showSlideCounter: {
    ar: "إظهار عدّاد الشرائح",
    en: "Show slide counter",
    de: "Foliennummer anzeigen",
  },
  animateSlideTransitions: {
    ar: "حركة الانتقال بين الشرائح",
    en: "Animate slide transitions",
    de: "Folienwechsel animieren",
  },
  // Views > Cards > Density and template controls
  cardsPerRow: { ar: "عدد البطاقات في السطر", en: "Cards per row", de: "Karten pro Zeile" },
  clickAPropertyToShowOrHide: {
    ar: "اضغط اسم الخاصية لإظهارها أو إخفائها. المربع داخلها يُظهر اسم الخاصية بجانب قيمتها.",
    en: "Click a property to show or hide it. Its checkbox shows the property name beside its value.",
    de: "Eigenschaft anklicken, um sie ein- oder auszublenden. Das Kästchen zeigt den Namen neben dem Wert an.",
  },
  currentLevelSlides: {
    ar: "شرائح المستوى الحالي",
    en: "Current-level slides",
    de: "Folien der aktuellen Ebene",
  },
  displayTemplate: { ar: "تعبير العرض", en: "Display template", de: "Anzeigevorlage" },
  displayTemplateOptional: {
    ar: "تعبير العرض (اختياري)",
    en: "Display template (optional)",
    de: "Anzeigevorlage (optional)",
  },
  // Views > Fullscreen > Enter, exit and controls
  enterSlideFullscreen: {
    ar: "عرض الشريحة بملء الشاشة",
    en: "Show slide in full screen",
    de: "Folie im Vollbild anzeigen",
  },
  enterViewFullscreen: {
    ar: "عرض بملء الشاشة",
    en: "Show in full screen",
    de: "Im Vollbild anzeigen",
  },
  fullscreenMoreActions: {
    ar: "خيارات ملء الشاشة",
    en: "More full-screen actions",
    de: "Weitere Vollbildaktionen",
  },
  exitSlideFullscreen: {
    ar: "الخروج من ملء الشاشة",
    en: "Exit full screen",
    de: "Vollbild beenden",
  },
  // Views > Cards > Faces and navigation
  flipCard: { ar: "قلب بطاقة ", en: "Flip card ", de: "Karte umdrehen " },
  frontFace: { ar: "الوجه الأمامي", en: "Front face", de: "Vorderseite" },
  grid: { ar: "شبكي", en: "Grid", de: "Raster" },
  leaveTheTemplateEmptyToShowThe: {
    ar: "اترك التعبير فارغًا لعرض قيمة الخاصية. يمكنك كتابة نص ومراجع في عدة أسطر.",
    en: "Leave the template empty to show the property value. Text and references can span multiple lines.",
    de: "Ohne Vorlage wird der Eigenschaftswert angezeigt. Text und Verweise können mehrere Zeilen umfassen.",
  },
  nextItem: { ar: "العنصر التالي", en: "Next item", de: "Nächstes Element" },
  noDescription: { ar: "لا يوجد وصف.", en: "No description.", de: "Keine Beschreibung." },
  previousItem: { ar: "العنصر السابق", en: "Previous item", de: "Vorheriges Element" },
  showPropertyName: {
    ar: "إظهار اسم الخاصية",
    en: "Show property name",
    de: "Eigenschaftsname anzeigen",
  },
  slideAndGridCardFaces: {
    ar: "إعدادات وجهي الشرائح والشبكات",
    en: "Slide and grid card faces",
    de: "Vorder- und Rückseite der Karten",
  },
  slides: { ar: "شرائح", en: "Slides", de: "Folien" },
  whileDraggingHoverOverTheArrowTo: {
    ar: "أثناء السحب، ابق فوق السهم للتنقل",
    en: "While dragging, hover over the arrow to change slides",
    de: "Beim Ziehen über dem Pfeil bleiben, um die Folie zu wechseln",
  },

  // Search > General > Scope and case
  allValues: { ar: "كل القيم", en: "All values", de: "Alle Werte" },
  caseInsensitive: {
    ar: "بدون تحسس الأحرف",
    en: "Case insensitive",
    de: "Groß-/Kleinschreibung ignorieren",
  },
  caseSensitive: {
    ar: "تحسس الأحرف الكبيرة والصغيرة",
    en: "Case sensitive",
    de: "Groß-/Kleinschreibung beachten",
  },
  clearFiltersAndSorting: {
    ar: "مسح الفلاتر والفرز",
    en: "Clear filters and sorting",
    de: "Filter und Sortierung zurücksetzen",
  },
  clearNodeSearch: { ar: "مسح بحث العقد", en: "Clear node search", de: "Knotensuche löschen" },
  closeFilterOptions: {
    ar: "إغلاق خيارات الفلترة",
    en: "Close filter options",
    de: "Filteroptionen schließen",
  },
  // Search > Match rules > Operators
  comparison: { ar: "المقارنة", en: "Comparison", de: "Vergleich" },
  contains: { ar: "يحتوي على", en: "Contains", de: "Enthält" },
  endsWith: { ar: "ينتهي بـ", en: "Ends with", de: "Endet mit" },
  enterAValidNumberForTheFilter: {
    ar: "أدخل قيمة رقمية صالحة للفلتر.",
    en: "Enter a valid number for the filter.",
    de: "Eine gültige Zahl für den Filter eingeben.",
  },
  equals: { ar: "يساوي", en: "Equals", de: "Ist gleich" },
  excludeMatchingValues: {
    ar: "استثناء القيم المطابقة",
    en: "Exclude matching values",
    de: "Passende Werte ausschließen",
  },
  columnFilterJoinAnd: {
    ar: "فلتر {0}: تقاطع مع نتائج الأعمدة السابقة (AND). اضغط للتبديل إلى اتحاد.",
    en: "Filter {0}: intersect with preceding columns (AND). Switch to OR.",
    de: "Filter {0}: Schnittmenge mit den vorherigen Spalten (UND). Zu ODER wechseln.",
  },
  columnFilterJoinOr: {
    ar: "فلتر {0}: اتحاد مع نتائج الأعمدة السابقة (OR). اضغط للتبديل إلى تقاطع.",
    en: "Filter {0}: combine with preceding columns (OR). Switch to AND.",
    de: "Filter {0}: Vereinigung mit den vorherigen Spalten (ODER). Zu UND wechseln.",
  },
  filter: { ar: "فلترة ", en: "Filter ", de: "Filtern: " },
  filter2: { ar: "فلترة…", en: "Filter…", de: "Filtern…" },
  filtered: { ar: " — مفلترة", en: " — filtered", de: " — gefiltert" },
  filterOptions: { ar: "خيارات الفلترة", en: "Filter options", de: "Filteroptionen" },
  greaterThan: { ar: "أكبر من", en: "Greater than", de: "Größer als" },
  greaterThanOrEqualTo: {
    ar: "أكبر من أو يساوي",
    en: "Greater than or equal to",
    de: "Größer oder gleich",
  },
  hasAValue: { ar: "له قيمة", en: "Has a value", de: "Hat einen Wert" },
  includeMatchingValues: {
    ar: "عرض القيم المطابقة",
    en: "Include matching values",
    de: "Passende Werte einschließen",
  },
  lessThan: { ar: "أصغر من", en: "Less than", de: "Kleiner als" },
  lessThanOrEqualTo: {
    ar: "أصغر من أو يساوي",
    en: "Less than or equal to",
    de: "Kleiner oder gleich",
  },
  // Search > Match rules > Pattern and search targets
  matchMode: { ar: "طريقة المطابقة", en: "Match mode", de: "Abgleichmodus" },
  patternExampleJavaPython: {
    ar: "مثال للتعبير النمطي: ^(Java|Python)$",
    en: "Pattern example: ^(Java|Python)$",
    de: "Beispielmuster: ^(Java|Python)$",
  },
  regularExpression: { ar: "تعبير نمطي", en: "Regular expression", de: "Regulärer Ausdruck" },
  search: { ar: "البحث", en: "Search", de: "Suche" },
  searchIn: { ar: "البحث ضمن", en: "Search in", de: "Suchen in" },
  searchLibrary: { ar: "بحث في المكتبة", en: "Search library", de: "Bibliothek durchsuchen" },
  searchNodes: { ar: "بحث في العقد", en: "Search nodes", de: "Knoten durchsuchen" },
  searchNodes2: { ar: "بحث في العقد…", en: "Search nodes…", de: "Knoten durchsuchen…" },
  searchTheLibrary: {
    ar: "ابحث في المكتبة…",
    en: "Search the library…",
    de: "Bibliothek durchsuchen…",
  },
  // Search > Match rules > Validation feedback
  startsWith: { ar: "يبدأ بـ", en: "Starts with", de: "Beginnt mit" },
  thePatternIsInvalidOrUsesUnsupported: {
    ar: "التعبير النمطي غير صالح أو يستخدم صيغة غير مدعومة.",
    en: "The pattern is invalid or uses unsupported syntax.",
    de: "Das Muster ist ungültig oder verwendet eine nicht unterstützte Syntax.",
  },
  thePatternIsTooLongMaximum500: {
    ar: "التعبير النمطي طويل جدًا (500 حرف كحد أقصى).",
    en: "The pattern is too long (maximum 500 characters).",
    de: "Das Muster ist zu lang (höchstens 500 Zeichen).",
  },
  thisComparisonIsNotSupportedForThe: {
    ar: "عامل الفلترة غير مناسب لنوع الخاصية.",
    en: "This comparison is not supported for the property type.",
    de: "Dieser Vergleich ist für den Eigenschaftstyp nicht geeignet.",
  },
  wholeWord: { ar: "كلمة كاملة", en: "Whole word", de: "Ganzes Wort" },

  // Schema > Properties > Creation and allowed values
  addProperty: { ar: "إضافة خاصية", en: "Add property", de: "Eigenschaft hinzufügen" },
  addSharedSubproperty: {
    ar: "إضافة خاصية فرعية مشتركة",
    en: "Add shared subproperty",
    de: "Gemeinsame Untereigenschaft hinzufügen",
  },
  addTreeProperty: {
    ar: "إضافة خاصية للشجرة",
    en: "Add tree property",
    de: "Baumeigenschaft hinzufügen",
  },
  allowedValues: { ar: "قيم محددة", en: "Allowed values", de: "Vorgegebene Werte" },
  allowedValuesMustBeUnique: {
    ar: "القيم المحددة يجب ألا تتكرر.",
    en: "Allowed values must be unique.",
    de: "Erlaubte Werte dürfen sich nicht wiederholen.",
  },
  allowedValuesOnePerLine: {
    ar: "القيم المسموحة — قيمة في كل سطر",
    en: "Allowed values — one per line",
    de: "Erlaubte Werte — ein Wert pro Zeile",
  },
  applyTreeProperties: {
    ar: "اعتماد خصائص الشجرة",
    en: "Apply tree properties",
    de: "Baumeigenschaften übernehmen",
  },
  // Schema > Properties > References and expressions
  aPropertyReferenceIsMissingOrAmbiguous: {
    ar: "مرجع الخاصية في التعبير غير موجود أو غير واضح.",
    en: "A property reference is missing or ambiguous.",
    de: "Eine Eigenschaftsreferenz fehlt oder ist mehrdeutig.",
  },
  childSumExplanation: {
    ar: "تُحسب القيمة من الأبناء تلقائيًا، ويمكن تعديلها فقط في العقد التي ليس لها أبناء.",
    en: "This value is calculated from children and can only be edited on nodes without children.",
    de: "Der Wert wird aus den untergeordneten Knoten berechnet und lässt sich nur bei Knoten ohne Unterknoten bearbeiten.",
  },
  chooseAProperty: { ar: "اختر الخاصية", en: "Choose a property", de: "Eigenschaft auswählen" },
  constantValue: { ar: "قيمة ثابتة", en: "Constant value", de: "Fester Wert" },
  customProperties: { ar: "الخصائص الخاصة", en: "Custom properties", de: "Eigene Eigenschaften" },
  customProperties2: {
    ar: "خصائص مخصصة",
    en: "Custom properties",
    de: "Benutzerdefinierte Eigenschaften",
  },
  // Schema > Properties > Defaults and definitions
  defaultValue: { ar: "القيمة الافتراضية", en: "Default value", de: "Standardwert" },
  defaultValueExpression: {
    ar: "تعبير القيمة الافتراضية",
    en: "Default value expression",
    de: "Ausdruck für den Standardwert",
  },
  definePropertiesInTreeSettingsEnterOnly: {
    ar: "تعريف الخصائص من إعدادات الشجرة؛ أدخل هنا قيم هذه العقدة فقط.",
    en: "Define properties in tree settings; enter only this node’s values here.",
    de: "Eigenschaften in den Baumeinstellungen definieren; hier nur die Werte dieses Knotens eingeben.",
  },
  definePropertiesOnceForTheWholeTree: {
    ar: "عرّف الخصائص هنا مرة واحدة لكل الشجرة. تدخل كل عقدة قيمها فقط حسب النوع والقيم المسموحة.",
    en: "Define properties once for the whole tree. Each node supplies values according to the type and allowed choices.",
    de: "Eigenschaften einmal für den gesamten Baum definieren. Jeder Knoten erhält Werte entsprechend dem Typ und den erlaubten Optionen.",
  },
  definitionsAndNodeValuesAreSavedTogether: {
    ar: "تغييرات التعريفات وقيم العقد تُحفظ معًا بزر حفظ التغييرات، ويمكن التراجع عنها.",
    en: "Definitions and node values are saved together with Save changes and can be undone.",
    de: "Definitionen und Knotenwerte werden gemeinsam über Änderungen speichern gesichert und können rückgängig gemacht werden.",
  },
  // Schema > Properties > Deletion and nesting
  deleteProperty: { ar: "حذف الخاصية", en: "Delete property", de: "Eigenschaft löschen" },
  deletePropertyDefinition: {
    ar: "حذف تعريف الخاصية",
    en: "Delete property definition",
    de: "Eigenschaftsdefinition löschen",
  },
  deletingADefinitionOrChangingItsType: {
    ar: "سيؤدي حذف تعريف أو تغيير نوعه إلى إزالة قيم غير متوافقة. يمكنك التراجع قبل الحفظ. متابعة؟",
    en: "Deleting a definition or changing its type will remove incompatible values. You can undo before saving. Continue?",
    de: "Beim Löschen einer Definition oder Ändern ihres Typs werden unpassende Werte entfernt. Vor dem Speichern ist Rückgängigmachen möglich. Fortfahren?",
  },
  eachPropertyCanContainSubproperties: {
    ar: "كل خاصية يمكن أن تحتوي خصائص فرعية.",
    en: "Each property can contain subproperties.",
    de: "Jede Eigenschaft kann Untereigenschaften enthalten.",
  },
  editableValuesAreFilledInitiallyAndKeep: {
    ar: "القيمة القابلة للتعديل تعبئة أولية فقط؛ تُحفظ تعديلات المستخدم. تُملأ القيم الغائبة عند اعتماد التعريف، ولا تستبدل القيم الموجودة.",
    en: "Editable values are filled initially and keep user edits. Missing values are filled when applying the definition; existing values are preserved.",
    de: "Bearbeitbare Werte werden zunächst vorbelegt und behalten Benutzereingaben. Fehlende Werte werden beim Übernehmen ergänzt; vorhandene bleiben erhalten.",
  },
  // Schema > Properties > Expressions and validation
  expressionFromOtherProperties: {
    ar: "تعبير من خصائص أخرى",
    en: "Expression from other properties",
    de: "Ausdruck aus anderen Eigenschaften",
  },
  firstDefineThisPropertyInTreeSettings: {
    ar: "أضف تعريف الخاصية من إعدادات الشجرة أولًا.",
    en: "First define this property in tree settings.",
    de: "Diese Eigenschaft zuerst in den Baumeinstellungen definieren.",
  },
  insertAReferenceIntoTheExpression: {
    ar: "إدراج مرجع في التعبير",
    en: "Insert a reference into the expression",
    de: "Referenz in den Ausdruck einfügen",
  },
  invalidDefaultValueExpression: {
    ar: "تعبير القيمة الافتراضية غير صالح.",
    en: "Invalid default value expression.",
    de: "Ungültiger Ausdruck für den Standardwert.",
  },
  numericPropertyExpressionOnly: {
    ar: "تعبير الخاصية الرقمية يقبل الأعداد والخصائص الرقمية والعمليات الحسابية فقط (+، -، *، /، % والأقواس).",
    en: "A numeric property expression accepts only numbers, numeric properties and arithmetic (+, -, *, /, %, parentheses).",
    de: "Ein numerischer Eigenschaftsausdruck erlaubt nur Zahlen, numerische Eigenschaften und Rechenoperationen (+, -, *, /, %, Klammern).",
  },
  unsupportedPropertyExpressionType: {
    ar: "التعبير متاح فقط للخصائص النصية والنصوص متعددة الأسطر والخصائص الرقمية.",
    en: "Expressions are available only for text, multiline text and numeric properties.",
    de: "Ausdrücke sind nur für Text, mehrzeiligen Text und numerische Eigenschaften verfügbar.",
  },
  invalidNumericPropertyValue: {
    ar: "قيمة الخاصية الرقمية غير صالحة.",
    en: "Invalid numeric property value.",
    de: "Ungültiger numerischer Eigenschaftswert.",
  },
  invalidProperty: {
    ar: "خاصية غير صالحة.",
    en: "Invalid property.",
    de: "Ungültige Eigenschaft.",
  },
  invalidPropertyDefinitions: {
    ar: "تعريف الخصائص غير صالح.",
    en: "Invalid property definitions.",
    de: "Ungültige Eigenschaftsdefinitionen.",
  },
  // Schema > Properties > Field types and display labels
  multilineTextField: {
    ar: "حقل نصي متعدد الأسطر",
    en: "Multi-line text field",
    de: "Mehrzeiliges Textfeld",
  },
  nestedProperty: { ar: "خاصية شجرية", en: "Nested property", de: "Verschachtelte Eigenschaft" },
  noDefaultFill: { ar: "بدون تعبئة افتراضية", en: "No default fill", de: "Keine Standardbelegung" },
  noValue: { ar: "بدون قيمة", en: "No value", de: "Ohne Wert" },
  number: { ar: "رقم", en: "Number", de: "Zahl" },
  objectProperties: { ar: "خصائص الغرض", en: "Object properties", de: "Objekteigenschaften" },
  properties: { ar: "خصائص", en: "Properties", de: "Eigenschaften" },
  propertiesOf: { ar: "خصائص ", en: "Properties of ", de: "Eigenschaften von " },
  property: { ar: "الخاصية", en: "Property", de: "Eigenschaft" },
  property2: { ar: "خاصية", en: "Property", de: "Eigenschaft" },
  // Schema > Properties > Expressions, constraints and formatting
  propertyExpressionsContainADependencyCycle: {
    ar: "توجد حلقة اعتماد بين تعابير الخصائص.",
    en: "Property expressions contain a dependency cycle.",
    de: "Die Eigenschaftsausdrücke enthalten einen Abhängigkeitskreis.",
  },
  propertyName: { ar: "اسم الخاصية", en: "Property name", de: "Eigenschaftsname" },
  propertyNamesAndIdsMustBeUnique: {
    ar: "اسم الخاصية ومعرّفها يجب أن يكونا فريدين.",
    en: "Property names and IDs must be unique.",
    de: "Eigenschaftsnamen und IDs müssen eindeutig sein.",
  },
  propertySeparator: {
    ar: "الفاصل بين الخصائص",
    en: "Property separator",
    de: "Trennzeichen zwischen Eigenschaften",
  },
  propertyType: { ar: "نوع الخاصية", en: "Property type", de: "Eigenschaftstyp" },
  propertyValue: { ar: "قيمة الخاصية", en: "Property value", de: "Eigenschaftswert" },
  readOnlyValueUpdatesAutomatically: {
    ar: "للقراءة فقط — تتحدث القيمة تلقائياً",
    en: "Read only — value updates automatically",
    de: "Schreibgeschützt — Wert wird automatisch aktualisiert",
  },
  setADefaultForTheReadOnly: {
    ar: "حدد قيمة افتراضية للخاصية المقروءة فقط.",
    en: "Set a default for the read-only property.",
    de: "Lege einen Standardwert für die schreibgeschützte Eigenschaft fest.",
  },
  specifyThePropertySAllowedValues: {
    ar: "حدّد القيم المسموحة للخاصية.",
    en: "Specify the property’s allowed values.",
    de: "Die erlaubten Werte der Eigenschaft festlegen.",
  },
  propertyHeadingOnly: { ar: "مجرد عنوان", en: "Heading only", de: "Nur Überschrift" },
  propertyCategoryCannotHaveValue: {
    ar: "العنوان للتجميع فقط ولا يمكن أن يحتوي قيمة خاصة به. اختر نمط قيمة للاحتفاظ بقيمة الخاصية.",
    en: "A heading only groups properties and cannot have its own value. Choose a value type to retain the property value.",
    de: "Eine Überschrift dient nur der Gruppierung und darf keinen eigenen Wert haben. Wähle einen Werttyp, um den Eigenschaftswert zu erhalten.",
  },
  subpropertiesRequireTheNestedPropertyType: {
    ar: "الخصائص الفرعية تتطلب النوع الشجري.",
    en: "Subproperties require the nested property type.",
    de: "Untereigenschaften erfordern den verschachtelten Eigenschaftstyp.",
  },
  subproperty: { ar: "خاصية فرعية", en: "Subproperty", de: "Untereigenschaft" },
  sumOfChildValues: {
    ar: "مجموع قيم الأبناء",
    en: "Sum of child values",
    de: "Summe der untergeordneten Werte",
  },
  text: { ar: "نص", en: "Text", de: "Text" },
  theExpressionResultDoesNotMatchThe: {
    ar: "نتيجة التعبير غير صالحة لنوع الخاصية.",
    en: "The expression result does not match the property type.",
    de: "Das Ergebnis passt nicht zum Eigenschaftstyp.",
  },
  thePropertySchemaExceedsTheSizeLimit: {
    ar: "تعريف الخصائص أكبر من الحد المسموح.",
    en: "The property schema exceeds the size limit.",
    de: "Das Eigenschaftsschema überschreitet die Größenbegrenzung.",
  },
  theTwoTreesHaveIncompatiblePropertyDefinitions: {
    ar: "تعريفات الخصائص بين الشجرتين غير متوافقة.",
    en: "The two trees have incompatible property definitions.",
    de: "Die Eigenschaftsdefinitionen der beiden Bäume sind nicht kompatibel.",
  },
  thisValueIsNotOneOfThe: {
    ar: "القيمة ليست ضمن القيم المسموحة للخاصية.",
    en: "This value is not one of the property’s allowed choices.",
    de: "Dieser Wert gehört nicht zu den erlaubten Optionen der Eigenschaft.",
  },
  treeProperties: { ar: "خصائص الشجرة", en: "Tree properties", de: "Baumeigenschaften" },
  useAndParenthesesForCalculationsAndWith: {
    ar: "استخدم + و - و * و / والأقواس للحساب، و + مع نص بين علامتي اقتباس لدمج النصوص. أدرج المراجع من القائمة.",
    en: "Use +, -, *, / and parentheses for calculations, and + with quoted text to join strings. Insert references from the list.",
    de: "Verwende +, -, *, / und Klammern zum Rechnen und + mit Text in Anführungszeichen zum Verbinden. Referenzen aus der Liste einfügen.",
  },

  // Tasks & quiz > Quiz > Bulk configuration and validation
  bulkChoicesPerLine: {
    ar: "خيارات الإجابة (خيار بكل سطر)",
    en: "Answer options (one per line)",
    de: "Antwortoptionen (eine pro Zeile)",
  },
  bulkCorrectAnswer: {
    ar: "الجواب الصحيح (للخيارات: أرقام مثل 1 أو 1,3)",
    en: "Correct answer (for choices: numbers like 1 or 1,3)",
    de: "Richtige Antwort (bei Auswahl: Zahlen wie 1 oder 1,3)",
  },
  complete2: { ar: "منجز", en: "Complete", de: "Erledigt" },
  completionStatus: { ar: "حالة الإنجاز", en: "Completion status", de: "Erledigungsstatus" },
  incomplete: { ar: "غير منجز", en: "Incomplete", de: "Nicht erledigt" },
  invalidQuiz: {
    ar: "بيانات السؤال غير صالحة.",
    en: "Invalid question data.",
    de: "Ungültige Fragedaten.",
  },
  // Tasks & quiz > Quiz > Answers and feedback
  quizAddOption: { ar: "إضافة خيار", en: "Add choice", de: "Option hinzufügen" },
  quizAnswered: { ar: "الأسئلة المُجاب عنها", en: "Questions answered", de: "Beantwortete Fragen" },
  quizCategoryOutcomes: {
    ar: "نتائج الأصناف",
    en: "Category outcomes",
    de: "Ergebnisse nach Kategorie",
  },
  quizChoice: {
    ar: "اختيار عدة أجوبة",
    en: "Choose multiple answers",
    de: "Mehrere Antworten auswählen",
  },
  quizClearAnswer: { ar: "حذف الجواب", en: "Clear answer", de: "Antwort löschen" },
  quizCorrect: { ar: "الجواب الصحيح", en: "Correct answer", de: "Richtige Antwort" },
  quizCorrectExplanation: {
    ar: "تعليل الجواب الصحيح",
    en: "Explanation for a correct answer",
    de: "Begründung bei richtiger Antwort",
  },
  quizCorrectFeedback: { ar: "جواب صحيح", en: "Correct", de: "Richtig" },
  // Tasks & quiz > Quiz > Example questions
  quizExampleAdd: {
    ar: "أضف مثالًا من ٢٠ عقدة (١٨ سؤالًا)",
    en: "Add a 20-node example (18 questions)",
    de: "Beispiel mit 20 Knoten (18 Fragen) hinzufügen",
  },
  quizExampleDivision: {
    ar: "ما ناتج قسمة ١٨ على ٣؟",
    en: "What is 18 divided by 3?",
    de: "Was ist 18 geteilt durch 3?",
  },
  quizExampleEven: {
    ar: "أيّ من هذه الأعداد زوجي؟ حدّد كل الأعداد الزوجية.",
    en: "Which of these numbers are even? Select all that apply.",
    de: "Welche dieser Zahlen sind gerade? Wähle alle passenden aus.",
  },
  quizExampleEvenWhy: {
    ar: "٢ و٨ يقبلان القسمة على ٢ من دون باقٍ.",
    en: "2 and 8 are divisible by 2 with no remainder.",
    de: "2 und 8 sind ohne Rest durch 2 teilbar.",
  },
  quizExampleHalf: {
    ar: "ما نصف العدد ١٤؟",
    en: "What is half of 14?",
    de: "Was ist die Hälfte von 14?",
  },
  quizExampleHint: {
    ar: "تمارين جاهزة بإجابات قابلة للتعديل. اترك الخيار فارغًا لتبدأ بشجرة فارغة.",
    en: "Ready-to-use exercises with editable answers. Leave unchecked to start with an empty tree.",
    de: "Fertige Übungen mit bearbeitbaren Antworten. Ohne Häkchen startest du mit einem leeren Baum.",
  },
  quizExampleHour: {
    ar: "كم دقيقةً في الساعة الواحدة؟",
    en: "How many minutes are in one hour?",
    de: "Wie viele Minuten hat eine Stunde?",
  },
  quizExampleHourWhy: {
    ar: "في الساعة الواحدة ٦٠ دقيقة.",
    en: "One hour contains 60 minutes.",
    de: "Eine Stunde hat 60 Minuten.",
  },
  quizExampleKilo: {
    ar: "كم غرامًا في الكيلوغرام الواحد؟",
    en: "How many grams are in one kilogram?",
    de: "Wie viele Gramm sind ein Kilogramm?",
  },
  quizExampleKiloWhy: {
    ar: "الكيلوغرام الواحد يساوي ١٠٠٠ غرام.",
    en: "One kilogram equals 1,000 grams.",
    de: "Ein Kilogramm entspricht 1.000 Gramm.",
  },
  quizExampleMath: { ar: "الحساب", en: "Arithmetic", de: "Rechnen" },
  quizExampleMeasure: {
    ar: "الأشكال والقياس",
    en: "Shapes and measurement",
    de: "Formen und Maße",
  },
  quizExampleMeter: {
    ar: "كم سنتيمترًا في المتر الواحد؟",
    en: "How many centimeters are in one meter?",
    de: "Wie viele Zentimeter sind ein Meter?",
  },
  quizExampleMeterWhy: {
    ar: "المتر الواحد يساوي ١٠٠ سنتيمتر.",
    en: "One meter equals 100 centimeters.",
    de: "Ein Meter entspricht 100 Zentimetern.",
  },
  quizExampleProduct: {
    ar: "ما حاصل ضرب ٤ في ٦؟",
    en: "What is 4 times 6?",
    de: "Was ist 4 mal 6?",
  },
  quizExampleQuestionName: { ar: "السؤال {0}", en: "Question {0}", de: "Frage {0}" },
  quizExampleSquare: {
    ar: "كم ضلعًا للمربع؟",
    en: "How many sides does a square have?",
    de: "Wie viele Seiten hat ein Quadrat?",
  },
  quizExampleSquareWhy: {
    ar: "للمربع أربعة أضلاع متساوية الطول.",
    en: "A square has four sides of equal length.",
    de: "Ein Quadrat hat vier gleich lange Seiten.",
  },
  quizExampleSum: { ar: "ما حاصل جمع ٧ و٥؟", en: "What is 7 plus 5?", de: "Was ist 7 plus 5?" },
  quizExampleTriangle: {
    ar: "كم ضلعًا للمثلث؟",
    en: "How many sides does a triangle have?",
    de: "Wie viele Seiten hat ein Dreieck?",
  },
  quizExampleTriangleWhy: {
    ar: "للمثلث ثلاثة أضلاع.",
    en: "A triangle has three sides.",
    de: "Ein Dreieck hat drei Seiten.",
  },
  // Tasks & quiz > Quiz > Grades, types and setup
  quizExam: { ar: "اختبار", en: "Exam", de: "Prüfung" },
  quizExamCount: {
    ar: "عدد الأسئلة", en: "Number of questions", de: "Anzahl der Fragen",
  },
  quizExamMinimum: {
    ar: "علامة النجاح (%)", en: "Passing score (%)", de: "Bestehensgrenze (%)",
  },
  quizExamTotalPoints: { ar: "عدد العلامات الكلي", en: "Total points", de: "Gesamtpunktzahl" },
  quizExamAutoTotal: automaticCopy,
  quizExamPlanInvalid: {
    ar: "راجع عدد الأسئلة وعدد العلامات الكلي وعلامة النجاح. لا يمكن إعداد اختبار بهذه القيم.",
    en: "Check the question count, total points and passing score. These values cannot form an exam.",
    de: "Prüfe Fragenanzahl, Gesamtpunktzahl und Bestehensgrenze. Aus diesen Werten lässt sich keine Prüfung erstellen.",
  },
  quizExamApplyPlan: { ar: "اعتماد إعدادات الاختبار", en: "Apply exam settings", de: "Prüfungseinstellungen übernehmen" },
  quizExamPlanStaged: { ar: "تم الاعتماد", en: "Applied", de: "Übernommen" },
  quizExamPassMode: { ar: "طريقة تحديد النجاح", en: "Passing criterion", de: "Bestehenskriterium" },
  quizExamPercentMode: { ar: "نسبة مئوية", en: "Percentage", de: "Prozent" },
  quizExamPointsMode: { ar: "حد أدنى بالنقاط", en: "Minimum points", de: "Mindestpunktzahl" },
  quizExamMinimumPoints: { ar: "النقاط اللازمة للنجاح", en: "Points required to pass", de: "Punkte zum Bestehen" },
  quizExamMaximumPoints: { ar: "أعلى مجموع ممكن لهذا العدد من الأسئلة", en: "Maximum possible points for this question count", de: "Höchstmögliche Punktzahl für diese Fragenanzahl" },
  quizExamPaused: { ar: "لديك اختبار غير مكتمل. يمكنك استكماله أو بدء اختبار جديد.", en: "You have an unfinished exam. Continue it or start a new one.", de: "Du hast eine unvollständige Prüfung. Setze sie fort oder starte eine neue." },
  quizExamChanged: { ar: "تغيّرت أسئلة الاختبار ولم يعد من الممكن استكماله.", en: "The questions have changed, so this exam can no longer be resumed.", de: "Die Fragen haben sich geändert. Diese Prüfung kann nicht fortgesetzt werden." },
  quizExamResume: { ar: "استكمال الاختبار", en: "Resume exam", de: "Prüfung fortsetzen" },
  quizExamFirstUnanswered: { ar: "أول سؤال بلا إجابة", en: "First unanswered", de: "Erste offene Frage" },
  quizCorrectCount: { ar: "الإجابات الصحيحة", en: "Correct answers", de: "Richtige Antworten" },
  quizIncorrectCount: { ar: "الإجابات الخاطئة", en: "Incorrect answers", de: "Falsche Antworten" },
  quizExamPast: { ar: "سجل الاختبارات", en: "Exam history", de: "Prüfungsverlauf" },
  quizExamLegacy: { ar: "يتضمن الإجمالي {0} من المحاولات القديمة التي لم تُحفظ تفاصيلها.", en: "The total includes {0} older attempts whose details were not saved.", de: "Die Gesamtzahl enthält {0} ältere Versuche, deren Details nicht gespeichert wurden." },
  quizExamNoHistory: { ar: "لا توجد اختبارات مكتملة بعد.", en: "No completed exams yet.", de: "Noch keine abgeschlossenen Prüfungen." },
  quizExamDelete: { ar: "حذف الاختبار", en: "Delete exam", de: "Prüfung löschen" },
  quizExamDeleteConfirm: { ar: "هل تريد حذف هذه المحاولة وإزالتها من الإحصاءات؟", en: "Delete this attempt and remove it from the statistics?", de: "Diesen Versuch löschen und aus der Statistik entfernen?" },
  quizExamAvailable: {
    ar: "الأسئلة القابلة للتصحيح", en: "Gradable questions", de: "Bewertbare Fragen",
  },
  quizExamHistory: {
    ar: "الاختبارات الناجحة / المكتملة",
    en: "Passed / completed exams",
    de: "Bestandene / abgeschlossene Prüfungen",
  },
  quizExamStart: { ar: "بدء الاختبار", en: "Start exam", de: "Prüfung starten" },
  quizExamFinish: { ar: "تسليم الاختبار", en: "Finish exam", de: "Prüfung abgeben" },
  quizExamNotCounted: {
    ar: "المحاولات غير المكتملة لا تُحتسب.",
    en: "Incomplete attempts are not counted.",
    de: "Unvollständige Versuche werden nicht gezählt.",
  },
  quizExamAllAnswers: {
    ar: "أجب عن جميع الأسئلة لتسليم الاختبار.",
    en: "Answer every question to finish the exam.",
    de: "Beantworte alle Fragen, um die Prüfung abzugeben.",
  },
  quizExamPrevious: { ar: "السؤال السابق", en: "Previous question", de: "Vorherige Frage" },
  quizExamNext: { ar: "السؤال التالي", en: "Next question", de: "Nächste Frage" },
  quizExamAnother: {
    ar: "اختبار جديد", en: "New exam", de: "Neue Prüfung",
  },
  quizFailed: { ar: "راسب", en: "Failed", de: "Nicht bestanden" },
  quizGrade: { ar: "العلامة", en: "Score", de: "Ergebnis" },
  quizInvalidMinimum: {
    ar: "أدخل حدًا أدنى صالحًا للنجاح (صفر أو أكثر).",
    en: "Enter a valid passing score (zero or more).",
    de: "Gib eine gültige Mindestpunktzahl ein (null oder höher).",
  },
  quizKind: { ar: "نوع السؤال", en: "Question type", de: "Fragetyp" },
  quizMarkCorrectChoice: {
    ar: "حدّد الخيار الصحيح.",
    en: "Mark the correct choice.",
    de: "Markiere die richtige Option.",
  },
  quizMarkCorrectChoices: {
    ar: "حدّد كل الخيارات الصحيحة.",
    en: "Mark every correct choice.",
    de: "Markiere alle richtigen Optionen.",
  },
  quizNoQuestions: {
    ar: "لا توجد أسئلة جاهزة للإجابة بعد.",
    en: "There are no questions ready to answer yet.",
    de: "Es gibt noch keine Fragen, die beantwortet werden können.",
  },
  quizOptions: { ar: "خيارات الإجابة", en: "Answer choices", de: "Antwortoptionen" },
  quizOutcome: { ar: "النتيجة", en: "Outcome", de: "Ergebnis" },
  quizPassed: { ar: "ناجح", en: "Passed", de: "Bestanden" },
  quizPassMinimum: {
    ar: "الحد الأدنى للنجاح",
    en: "Minimum passing score",
    de: "Mindestpunktzahl zum Bestehen",
  },
  quizPassMinimumHint: {
    ar: "إذا تركته فارغًا، يُحسب من حدود الأصناف الفرعية.",
    en: "Leave blank to use the sum of the subcategory thresholds.",
    de: "Leer lassen, um die Summe der Grenzwerte der Unterkategorien zu verwenden.",
  },
  // Tasks & quiz > Quiz > Scoring, submission and reset
  quizPoints: { ar: "علامة السؤال", en: "Question points", de: "Punkte der Frage" },
  quizPrompt: { ar: "السؤال", en: "Question", de: "Frage" },
  quizRemoveOption: { ar: "إزالة الخيار", en: "Remove choice", de: "Option entfernen" },
  quizReset: {
    ar: "تهيئة جميع الأسئلة",
    en: "Reset all questions",
    de: "Alle Fragen zurücksetzen",
  },
  quizResetConfirm: {
    ar: "هل تريد حذف إجاباتك فقط من كل أسئلة هذه الشجرة؟ تبقى الأسئلة وأجوبتها الصحيحة كما هي.",
    en: "Clear all of your answers in this tree? The questions and answer key will stay unchanged.",
    de: "Möchtest du alle deine Antworten in diesem Baum löschen? Fragen und Lösungsschlüssel bleiben unverändert.",
  },
  quizResult: { ar: "إحصائيات", en: "Statistics", de: "Statistik" },
  quizShowcase: {
    ar: "أنشئ أسئلة وتابع نتائج الإجابات",
    en: "Create questions and track results",
    de: "Erstelle Fragen und verfolge die Ergebnisse",
  },
  quizSingleChoice: {
    ar: "اختيار جواب واحد",
    en: "Choose one answer",
    de: "Eine Antwort auswählen",
  },
  quizSubmitAnswer: { ar: "تثبيت الجواب", en: "Submit answer", de: "Antwort abgeben" },
  quizType: { ar: "أسئلة وأجوبة", en: "Questions and answers", de: "Fragen und Antworten" },
  quizUnconfigured: {
    ar: "أضف نص السؤال والجواب الصحيح ليظهر السؤال. أسئلة الاختيار تحتاج خيارين غير فارغين على الأقل.",
    en: "Add a question and its correct answer to display it. Choice questions need at least two nonempty choices.",
    de: "Füge die Frage und die richtige Antwort hinzu. Auswahlfragen benötigen mindestens zwei ausgefüllte Optionen.",
  },
  quizValue: { ar: "إدخال قيمة", en: "Enter a value", de: "Wert eingeben" },
  quizWrongExplanation: {
    ar: "تعليل الجواب الخاطئ",
    en: "Explanation for a wrong answer",
    de: "Begründung bei falscher Antwort",
  },
  quizWrongFeedback: { ar: "جواب خاطئ", en: "Incorrect", de: "Falsch" },
  quizYourAnswer: { ar: "الجواب المعطى", en: "Your answer", de: "Deine Antwort" },
  // Tasks & quiz > Task board > Dragging and layouts
  taskBoardDragCard: {
    ar: "اسحب لتغيير مرحلة المهمة",
    en: "Drag to change the task stage",
    de: "Aufgabe ziehen, um die Phase zu ändern",
  },
  taskBoardLayout: { ar: "ترتيب المراحل", en: "Stage layout", de: "Phasenlayout" },
  taskBoardColumns: { ar: "عمودي", en: "Vertical", de: "Vertikal" },
  taskBoardVisibleCards: {
    ar: "عدد البطاقات الظاهرة قبل التمرير",
    en: "Cards visible before scrolling",
    de: "Sichtbare Karten vor dem Scrollen",
  },
  taskBoardVisibleStages: {
    ar: "عدد المراحل الظاهرة قبل التمرير",
    en: "Stages visible before scrolling",
    de: "Sichtbare Phasen vor dem Scrollen",
  },
  taskBoardRows: { ar: "أفقي", en: "Horizontal", de: "Horizontal" },
  // Tasks & quiz > Task board > Stage names and order
  taskStageEarlier: { ar: "تقديم المرحلة", en: "Move stage earlier", de: "Phase nach vorn" },
  taskStageLater: { ar: "تأخير المرحلة", en: "Move stage later", de: "Phase nach hinten" },
  taskStageFormat: {
    ar: "تنسيق مراحل المهمة",
    en: "Configure task stages",
    de: "Aufgabenphasen bearbeiten",
  },
  taskStageNames: { ar: "أسماء المراحل", en: "Stage names", de: "Phasennamen" },
  taskStageName: { ar: "اسم المرحلة", en: "Stage name", de: "Name der Phase" },
  taskStageAdd: { ar: "إضافة مرحلة", en: "Add stage", de: "Phase hinzufügen" },
  taskStageDelete: { ar: "حذف المرحلة", en: "Delete stage", de: "Phase löschen" },
  taskStageDeleteMovesTasks: {
    ar: "تنتقل مهام المراحل المحذوفة إلى مرحلة قيد التنفيذ عند الاعتماد.",
    en: "When applied, tasks in removed stages move to In progress.",
    de: "Beim Übernehmen werden Aufgaben aus gelöschten Phasen nach „In Bearbeitung“ verschoben.",
  },
  taskStageApply: { ar: "اعتماد المراحل", en: "Apply stages", de: "Phasen übernehmen" },
  invalidTaskStages: {
    ar: "بيانات مراحل المهام غير صالحة.",
    en: "The task stages are invalid.",
    de: "Die Aufgabenphasen sind ungültig.",
  },
  // Tasks & quiz > Task board > Labels and statuses
  taskBoard: { ar: "لوحة تقدّم المهام", en: "Task progress board", de: "Aufgabenboard" },
  taskBoardEmptyColumn: { ar: "لا توجد مهام هنا", en: "No tasks here", de: "Keine Aufgaben" },
  taskBlocked: { ar: "متوقفة", en: "Blocked", de: "Blockiert" },
  taskDone: { ar: "مكتملة", en: "Done", de: "Erledigt" },
  trainingLibraryFolderChoice: { ar: "مكان الإضافة", en: "Add to", de: "Hinzufügen zu" },
  taskExampleAdd: {
    ar: "أضف مثالًا من ٢٠ عقدة (١٧ مهمة)",
    en: "Add a 20-node example (17 tasks)",
    de: "Beispiel mit 20 Knoten (17 Aufgaben) hinzufügen",
  },
  taskInProgress: { ar: "قيد التنفيذ", en: "In progress", de: "In Bearbeitung" },
  taskProgress: { ar: "تقدّم إنجاز المهام", en: "Task progress", de: "Aufgabenfortschritt" },
  taskRedEffect: {
    ar: "إظهار المهام المتوقفة بالأحمر",
    en: "Show blocked tasks in red",
    de: "Blockierte Aufgaben rot anzeigen",
  },
  tasks: { ar: "مهام", en: "Tasks", de: "Aufgaben" },
  taskStatusLabel: { ar: "الحالة", en: "Status", de: "Status" },
  taskStrikeEffect: {
    ar: "شطب أسماء المهام المكتملة",
    en: "Strike through completed tasks",
    de: "Erledigte Aufgaben durchstreichen",
  },
  taskTodo: { ar: "لم تبدأ", en: "To do", de: "Offen" },

  // Files > Attachments > Upload and storage feedback
  nodeAttachmentUploadFailed: {
    ar: "تعذّر رفع المرفق. لم يتغيّر الملف الحالي. حاول مرة أخرى.",
    en: "The attachment could not be uploaded. The current file is unchanged. Try again.",
    de: "Der Anhang konnte nicht hochgeladen werden. Die bisherige Datei bleibt unverändert. Versuchen Sie es erneut.",
  },
  nodeAttachmentStorageUnavailable: {
    ar: "تعذّر حفظ المرفق في مخزن الملفات. حاول مرة أخرى لاحقًا.",
    en: "The attachment could not be saved to file storage. Try again later.",
    de: "Der Anhang konnte nicht im Dateispeicher gespeichert werden. Versuchen Sie es später erneut.",
  },
  nodeAttachmentStorageNotConfigured: {
    ar: "مخزن المرفقات غير متصل بالخادم حاليًا.",
    en: "Attachment storage is not connected to the server.",
    de: "Der Anhangspeicher ist derzeit nicht mit dem Server verbunden.",
  },
  nodeAttachmentRecordUnavailable: {
    ar: "تعذّر تسجيل المرفق في قاعدة البيانات. حاول مرة أخرى لاحقًا.",
    en: "The attachment could not be recorded in the database. Try again later.",
    de: "Der Anhang konnte nicht in der Datenbank erfasst werden. Versuchen Sie es später erneut.",
  },
  attachmentTooLarge: {
    ar: "الحد الأقصى للملف 16 ميبيبايت.",
    en: "The maximum file size is 16 MiB.",
    de: "Die Dateigröße ist auf 16 MiB begrenzt.",
  },
  // Files > Attachments > Choose, replace and file state
  bulkReplaceAttachment: { ar: "استبدال المرفق", en: "Replace attachment", de: "Anhang ersetzen" },
  chooseAttachment: {
    ar: "اختر ملفًا غير فارغ.",
    en: "Choose a non-empty file.",
    de: "Wähle eine nicht leere Datei.",
  },
  chooseFile: { ar: "اختيار الملف", en: "Choose file", de: "Datei auswählen" },
  fileAttached: { ar: "ملف مرفق", en: "File attached", de: "Datei angehängt" },
  noFileSelected: {
    ar: "لم يتم اختيار أي ملف",
    en: "No file selected",
    de: "Keine Datei ausgewählt",
  },
  // Files > Attachments > File type, downloads and images
  chooseFileTypeManually: {
    ar: "تعذر تحديد نوع الملف؛ اختر النوع يدوياً.",
    en: "The file type could not be detected; select it manually.",
    de: "Der Dateityp konnte nicht erkannt werden. Wähle ihn manuell aus.",
  },
  chooseSmallImage: {
    ar: "اختر صورة حتى 2 ميغابايت.",
    en: "Choose an image up to 2 MB.",
    de: "Wähle ein Bild mit höchstens 2 MB.",
  },
  downloadAttachment: { ar: "تنزيل الملف", en: "Download file", de: "Datei herunterladen" },
  attachmentDownloadFailed: { ar: "تعذّر تنزيل الملف", en: "Could not download file", de: "Datei konnte nicht heruntergeladen werden" },
  downloadPreparedWord: {
    ar: "تنزيل ملف Word (.docx)",
    en: "Download Word file (.docx)",
    de: "Word-Datei herunterladen (.docx)",
  },
  filePrepared: { ar: "تم تجهيز الملف.", en: "File prepared.", de: "Datei vorbereitet." },
  fileType: { ar: "نوع الملف", en: "File type", de: "Dateityp" },
  image: { ar: "الصورة", en: "Image", de: "Bild" },
  imageTooLarge: {
    ar: "الصورة أكبر من الحد المسموح.",
    en: "The image exceeds the size limit.",
    de: "Das Bild überschreitet die zulässige Größe.",
  },
  imageUploadFailed: {
    ar: "تعذر رفع الصورة.",
    en: "Could not upload the image.",
    de: "Das Bild konnte nicht hochgeladen werden.",
  },
  // Files > Attachments > Open, remove and supported formats
  nodeAttachment: { ar: "ملف", en: "File", de: "Datei" },
  nodeImage: { ar: "صورة العقدة", en: "Node image", de: "Knotenbild" },
  openAttachment: { ar: "فتح الملف", en: "Open file", de: "Datei öffnen" },
  removeAttachment: { ar: "إزالة الملف", en: "Remove file", de: "Datei entfernen" },
  removeImage: { ar: "إزالة الصورة", en: "Remove image", de: "Bild entfernen" },
  supportedImageFormats: {
    ar: "الصور المدعومة PNG أو JPEG أو WebP.",
    en: "Supported image formats are PNG, JPEG and WebP.",
    de: "Unterstützte Bildformate sind PNG, JPEG und WebP.",
  },
  uploadImageFromApp: {
    ar: "ارفع الصورة من التطبيق.",
    en: "Upload the image from the app.",
    de: "Lade das Bild über die App hoch.",
  },

  // Transfer > Import > Detection and placement
  anExternalImageCouldNotBeLinked: {
    ar: "تعذر ربط صورة خارج الموقع؛ احتُفظ برابطها كخاصية.",
    en: "An external image could not be linked; its URL was kept as a property.",
    de: "Ein externes Bild konnte nicht verknüpft werden; die URL bleibt als Eigenschaft erhalten.",
  },
  aParentWasConvertedIntoACategory: {
    ar: "حُوّل أصل إلى صنف لأن تحته صنفاً.",
    en: "A parent was converted into a category because it contains a category.",
    de: "Ein übergeordneter Knoten wurde zur Kategorie, da er eine Kategorie enthält.",
  },
  atTheEnd: { ar: "في النهاية", en: "At the end", de: "Am Ende" },
  automaticDetectsFilenameExtensionsOrFileTypes: {
    ar: "تلقائي يكتشف الصيغة من اسم الملف أو نوعه. الصيغ المدعومة: JSON، YAML، TXT، DOCX، XLSX، PDF، JPG، PNG، WebP.",
    en: "Automatic detects filename extensions or file types. Supported: JSON, YAML, TXT, DOCX, XLSX, PDF, JPG, PNG, WebP.",
    de: "Automatisch erkennt Dateiendung oder Dateityp. Unterstützt: JSON, YAML, TXT, DOCX, XLSX, PDF, JPG, PNG, WebP.",
  },
  before: { ar: "قبل ", en: "Before ", de: "Vor " },
  categoryOrItem: { ar: "صنف أو عنصر", en: "Category or item", de: "Kategorie oder Element" },
  chooseAFileToImport: {
    ar: "اختيار ملف للاستيراد",
    en: "Choose a file to import",
    de: "Datei zum Import auswählen",
  },
  createTreeFromData: {
    ar: "إنشاء الشجرة من البيانات",
    en: "Create tree from data",
    de: "Baum aus Daten erstellen",
  },
  // Transfer > Import > ID and image handling
  depthWithoutParent: {
    ar: "العمق عند غياب الأصل",
    en: "Depth without parent",
    de: "Tiefe ohne Elternfeld",
  },
  duplicateImportedIds: {
    ar: "معرّفات مكررة في الملف.",
    en: "The file contains duplicate IDs.",
    de: "Die Datei enthält doppelte IDs.",
  },
  embeddedImageSWillBeUploadedOn: {
    ar: "صورة مضمنة ستُرفع عند تأكيد الاستيراد.",
    en: "embedded image(s) will be uploaded on import confirmation.",
    de: "eingebettete Bilder werden beim Bestätigen des Imports hochgeladen.",
  },
  embeddedImageSWillBeUploadedWhen: {
    ar: "صورة مضمنة ستُرفع عند تأكيد إنشاء الشجرة.",
    en: "embedded image(s) will be uploaded when you confirm tree creation.",
    de: "eingebettete Bilder werden beim Bestätigen der Baumerstellung hochgeladen.",
  },
  // Transfer > Import > Excel headers, mapping and PDF OCR
  excelHeaderRow: {
    ar: "صف أسماء الأعمدة في Excel",
    en: "Excel header row",
    de: "Excel-Kopfzeile",
  },
  fieldsImportedAsCustomProperties: {
    ar: "حقول تُستورد كخصائص خاصة",
    en: "Fields imported as custom properties",
    de: "Felder als eigene Eigenschaften",
  },
  fieldTemplateMatchExport: {
    ar: "قالب الحقول (نفس قالب التصدير)",
    en: "Field template (match export)",
    de: "Feldvorlage (wie Export)",
  },
  forcePdfOcr: {
    ar: "قراءة PDF بصرياً بالكامل",
    en: "Force PDF OCR",
    de: "PDF vollständig per OCR lesen",
  },
  // Transfer > Import > Modes and requirements
  generalImportCreatesANewPrivateTree: {
    ar: "الاستيراد العام ينشئ شجرة خاصة جديدة. الاستيراد من عمليات الشجرة يُدرج العقد في الشجرة الحالية تحت الأصل وبالموضع المختارين، دون استبدال بياناتها.",
    en: "General import creates a new private tree. Import from tree actions inserts nodes under the selected parent and at the selected position without replacing existing data.",
    de: "Der allgemeine Import erstellt einen neuen privaten Baum. Der Import über Baumaktionen fügt Knoten unter dem gewählten Elternknoten an der gewählten Position ein, ohne Daten zu ersetzen.",
  },
  id: { ar: "المعرّف", en: "ID", de: "Kennung" },
  import: { ar: "استيراد", en: "Import", de: "Importieren" },
  importAndExport: { ar: "الاستيراد والتصدير", en: "Import and export", de: "Import und Export" },
  importAndExport2: { ar: "استيراد وتصدير", en: "Import and export", de: "Import und Export" },
  importAsANewTree: {
    ar: "استيراد كشجرة جديدة",
    en: "Import as a new tree",
    de: "Als neuen Baum importieren",
  },
  importATree: { ar: "استيراد شجرة", en: "Import a tree", de: "Baum importieren" },
  importInformation: {
    ar: "معلومات الاستيراد",
    en: "Import information",
    de: "Importinformationen",
  },
  importNameFieldRequired: {
    ar: "اختر حقل الاسم؛ لم يتم العثور على أسماء قابلة للاستيراد.",
    en: "Choose the name field; no importable names were found.",
    de: "Wähle das Namensfeld. Es wurden keine importierbaren Namen gefunden.",
  },
  importParentMissingOrAmbiguous: {
    ar: "أصل مفقود أو اسم أصل متكرر؛ وُضعت العقدة في الجذر: ",
    en: "Parent missing or ambiguous; the node was placed at the root: ",
    de: "Übergeordneter Knoten fehlt oder ist nicht eindeutig. Der Knoten wurde auf der obersten Ebene abgelegt: ",
  },
  importRecordsRequired: {
    ar: "يجب أن يحتوي الملف على سجلات أو مصفوفة nodes.",
    en: "The file must contain records or a nodes array.",
    de: "Die Datei muss Datensätze oder ein nodes-Array enthalten.",
  },
  // Transfer > Import > Field mapping and node placement
  importSeparateProperties: {
    ar: "ضع فاصلاً بين خصائص التعبير.",
    en: "Add a separator between properties in the expression.",
    de: "Setze im Ausdruck ein Trennzeichen zwischen die Eigenschaften.",
  },
  importSettingsAndFieldMapping: {
    ar: "إعدادات الاستيراد ومطابقة الخصائص",
    en: "Import settings and field mapping",
    de: "Importeinstellungen und Feldzuordnung",
  },
  importUseSeparatedFields: {
    ar: "استخدم {{name}} وحقولاً تفصلها علامات واضحة في التعبير.",
    en: "Use {{name}} and separate fields with clear delimiters in the expression.",
    de: "Verwende {{name}} und trenne Felder im Ausdruck durch eindeutige Trennzeichen.",
  },
  indentationSpacesTab: {
    ar: "مسافات مستوى التفرع / Tab",
    en: "Indentation spaces / tab",
    de: "Einrückung / Tab",
  },
  indentLinesToCreateBranchesALine: {
    ar: "استخدم المسافات البادئة للتفرعات. السطر المنتهي بنقطتين يمثل صنفًا.",
    en: "Indent lines to create branches. A line ending with a colon is a category.",
    de: "Rücke Zeilen ein, um Zweige zu erstellen. Eine Zeile mit Doppelpunkt am Ende ist eine Kategorie.",
  },
  insertFieldIntoImportTemplate: {
    ar: "إدراج حقل في قالب الاستيراد",
    en: "Insert a field into the import template",
    de: "Feld in die Importvorlage einfügen",
  },
  insertIntoTree: { ar: "إدراج ضمن الشجرة", en: "Insert into tree", de: "In Baum einfügen" },
  insertionIntoAnExistingTreeCanBe: {
    ar: "الإدراج في شجرة حالية قابل للتراجع؛ اضغط حفظ لاعتماد التغييرات. تبقى الأصناف قبل العناصر، ولا يُسمح بصنف تحت عنصر. تعريفات الخصائص المتوافقة تُدمج؛ التعارض يحتاج معالجة قبل الإدراج.",
    en: "Insertion into an existing tree can be undone; save to keep changes. Categories stay before items and cannot be placed under items. Compatible property definitions are merged; conflicts must be resolved first.",
    de: "Das Einfügen kann rückgängig gemacht werden; Änderungen anschließend speichern. Kategorien bleiben vor Elementen und dürfen nicht unter Elementen liegen. Kompatible Eigenschaften werden zusammengeführt; Konflikte müssen vorher behoben werden.",
  },
  insertionPosition: { ar: "موضع الإدراج", en: "Insertion position", de: "Einfügeposition" },
  insertUnderNode: {
    ar: "الإدراج تحت العقدة",
    en: "Insert under node",
    de: "Unter Knoten einfügen",
  },
  manualTextEntry: { ar: "إدخال نص يدوي", en: "Manual text entry", de: "Manuelle Texteingabe" },
  mapNameParentAndPropertyFieldsThen: {
    ar: "طابق حقول الاسم والأصل والخصائص ثم حدّث المعاينة. للنص استخدم نفس قالب التصدير والمسافات البادئة، وتنتهي الأصناف بنقطتين وتبدأ العناصر بشرطة. الخصائص غير المصدرة لا يمكن استعادتها، وقراءة PDF والصور تقديرية.",
    en: "Map name, parent and property fields, then update the preview. Text uses the matching export template and indentation; categories end with a colon and items start with a dash. Omitted fields cannot be restored; PDF and OCR are approximate.",
    de: "Name, Elternknoten und Eigenschaften zuordnen und Vorschau aktualisieren. Text nutzt Exportvorlage und Einrückung: Kategorien enden mit Doppelpunkt, Elemente beginnen mit Bindestrich. Fehlende Felder können nicht wiederhergestellt werden; PDF und OCR sind Näherungen.",
  },
  // Transfer > Import > Node review and missing content
  nodesInsertedSaveToKeepTheChanges: {
    ar: "تم إدراج العقد. اضغط حفظ لاعتماد التغييرات.",
    en: "Nodes inserted. Save to keep the changes.",
    de: "Knoten eingefügt. Änderungen bitte speichern.",
  },
  nodesReviewNamesAndBranchesBeforeCreating: {
    ar: "عقدة — راجع الأسماء والتفرعات قبل الإنشاء.",
    en: "nodes — review names and branches before creating.",
    de: "Knoten — prüfe Namen und Zweige vor der Erstellung.",
  },
  noImportableText: {
    ar: "لم يتم العثور على نص قابل للاستيراد.",
    en: "No importable text was found.",
    de: "Es wurde kein importierbarer Text gefunden.",
  },
  noNodesToImport: {
    ar: "لا توجد عقد للاستيراد.",
    en: "There are no nodes to import.",
    de: "Es gibt keine Knoten zum Importieren.",
  },
  noTableInFile: {
    ar: "الملف لا يحتوي جدولاً.",
    en: "The file does not contain a table.",
    de: "Die Datei enthält keine Tabelle.",
  },
  notMapped: { ar: "غير مُطابَق", en: "Not mapped", de: "Nicht zugeordnet" },
  // Transfer > Import > OCR and PDF options
  ocrLanguage: { ar: "لغة قراءة الصور", en: "OCR language", de: "OCR-Sprache" },
  parent: { ar: "الأصل", en: "Parent", de: "Übergeordnet" },
  parentIdOrUniqueName: {
    ar: "الأصل (معرّف أو اسم فريد)",
    en: "Parent (ID or unique name)",
    de: "Übergeordnet (ID/eindeutiger Name)",
  },
  pdfAndImageImportIsApproximateReview: {
    ar: "قراءة PDF والصور تقديرية؛ راجع ترتيب الأعمدة والأسماء والفروع قبل الإنشاء.",
    en: "PDF and image import is approximate; review column order, names and hierarchy before creating the tree.",
    de: "PDF- und Bildimporte sind Näherungen. Spaltenreihenfolge, Namen und Hierarchie vor dem Erstellen prüfen.",
  },
  pdfHeadingFontSize0ToDisable: {
    ar: "حجم خط العناوين في PDF (0 لتعطيله)",
    en: "PDF heading font size (0 to disable)",
    de: "PDF-Überschriftengröße (0 deaktiviert)",
  },
  pdfPageColumns: { ar: "أعمدة صفحة PDF", en: "PDF page columns", de: "PDF-Seitenspalten" },
  // Transfer > Import > Preview and restore
  previewImportedData: {
    ar: "معاينة البيانات المستوردة",
    en: "Preview imported data",
    de: "Importierte Daten prüfen",
  },
  previewShowsTheFirst200NodesThe: {
    ar: "المعاينة تعرض أول 200 عقدة؛ سيُستورد الملف كاملًا.",
    en: "Preview shows the first 200 nodes; the entire file will be imported.",
    de: "Die Vorschau zeigt die ersten 200 Knoten; die gesamte Datei wird importiert.",
  },
  previewTextAsATree: {
    ar: "معاينة النص كشجرة",
    en: "Preview text as a tree",
    de: "Text als Baum prüfen",
  },
  readEveryPdfPageVisuallyOcr: {
    ar: "قراءة PDF بصريًا بالكامل (OCR)",
    en: "Read every PDF page visually (OCR)",
    de: "Alle PDF-Seiten visuell lesen (OCR)",
  },
  restoreSavedAghsanStructureAndProperties: {
    ar: "استعادة بنية أغصان والخصائص المحفوظة كاملة",
    en: "Restore saved Aghsan structure and properties",
    de: "Gespeicherte Aghsan-Struktur und Eigenschaften wiederherstellen",
  },
  selectACategoryOrTheTreeRoot: {
    ar: "اختر صنفاً أو جذر الشجرة لإدراج الأصناف.",
    en: "Select a category or the tree root to insert categories.",
    de: "Zum Einfügen von Kategorien eine Kategorie oder die Baumwurzel wählen.",
  },
  someSourceMetadataIsMissingReviewThe: {
    ar: "بعض معلومات النسخة الأصلية ناقصة؛ راجع مطابقة الحقول.",
    en: "Some source metadata is missing; review the field mapping.",
    de: "Einige Quelldaten fehlen. Bitte Feldzuordnung prüfen.",
  },
  // Transfer > Import > Format-specific warnings
  spreadsheetHasNoTable: {
    ar: "الملف لا يحتوي جدولًا.",
    en: "The spreadsheet does not contain a table.",
    de: "Die Arbeitsmappe enthält keine Tabelle.",
  },
  spreadsheetNameColumnRequired: {
    ar: "يجب وجود عمود «الاسم».",
    en: "A Name column is required.",
    de: "Eine Spalte „Name“ ist erforderlich.",
  },
  spreadsheetParentMissing: {
    ar: "أصل غير موجود: ",
    en: "Parent not found: ",
    de: "Übergeordneter Knoten nicht gefunden: ",
  },
  structureIsInferredFromWordHeadingsAnd: {
    ar: "يُستنتج الهيكل من عناوين Word وقوائمه. الخصائص غير المصدرة لا يمكن استعادتها.",
    en: "Structure is inferred from Word headings and lists. Properties omitted from export cannot be restored.",
    de: "Die Struktur wird aus Word-Überschriften und Listen abgeleitet. Nicht exportierte Eigenschaften können nicht wiederhergestellt werden.",
  },
  theFileExceeds32Mb: {
    ar: "الملف أكبر من 32 ميغابايت.",
    en: "The file exceeds 32 MB.",
    de: "Die Datei überschreitet 32 MB.",
  },
  theHiddenExcelStructureCouldNotBe: {
    ar: "تعذر استخدام بنية Excel المخفية؛ راجع مطابقة الأعمدة.",
    en: "The hidden Excel structure could not be restored; review column mapping.",
    de: "Die versteckte Excel-Struktur konnte nicht wiederhergestellt werden. Spaltenzuordnung prüfen.",
  },
  // Transfer > Import > Text structure and confirmation
  treeFromText: { ar: "شجرة من نص", en: "Tree from text", de: "Baum aus Text" },
  treeImportedAsAPrivateCopy: {
    ar: "تم استيراد الشجرة كنسخة خاصة.",
    en: "Tree imported as a private copy.",
    de: "Baum als private Kopie importiert.",
  },
  treeTitleNSectionNItem: {
    ar: "عنوان الشجرة:\\n  قسم:\\n    عنصر",
    en: "Tree title:\\n  Section:\\n    Item",
    de: "Baumtitel:\\n  Abschnitt:\\n    Element",
  },
  updatePreview: { ar: "تحديث المعاينة", en: "Update preview", de: "Vorschau aktualisieren" },
  updateThePreviewBeforeCreatingTheTree: {
    ar: "حدّث المعاينة قبل إنشاء الشجرة.",
    en: "Update the preview before creating the tree.",
    de: "Vorschau vor dem Erstellen aktualisieren.",
  },
  valueMeaningCategory: {
    ar: "القيمة التي تمثل صنفاً",
    en: "Value meaning category",
    de: "Wert für Kategorie",
  },
  wordHeadingsBecomeCategoriesAndParagraphsLists: {
    ar: "يستورد Word عناوينه كأصناف وفقراته وقوائمه كعناصر. ملفات Excel المصدّرة تحمل معرّف كل عقدة وأصلها؛ ولملفاتك الأخرى يمكن استخدام أعمدة «الاسم»، «الأصل»، «التمثيل». راجع الشجرة المستوردة قبل اعتمادها.",
    en: "Word headings become categories and paragraphs/lists become items. Exported Excel files preserve node/parent identifiers; other files can use Name, Parent and Kind columns. Review imports before accepting.",
    de: "Word-Überschriften werden Kategorien, Absätze und Listen werden Elemente. Exportierte Excel-Dateien bewahren Knoten- und Elternkennungen; andere Dateien können Name, Parent und Kind verwenden. Prüfe Importe vor dem Übernehmen.",
  },
  yamlReferencesUnsupported: {
    ar: "مراجع YAML المتكررة أو الدائرية غير مدعومة.",
    en: "Repeated or circular YAML references are not supported.",
    de: "Wiederholte oder zyklische YAML-Verweise werden nicht unterstützt.",
  },

  // Transfer > Export > Totals, backups and print
  addTotalsForNumericColumns: {
    ar: "إضافة صف مجموع للأعمدة الرقمية",
    en: "Add totals for numeric columns",
    de: "Summen für numerische Spalten hinzufügen",
  },
  aghsanJsonBackup: {
    ar: "نسخة أغصان JSON",
    en: "Aghsan JSON backup",
    de: "Aghsan-JSON-Sicherung",
  },
  allowPrintWindow: {
    ar: "اسمح بفتح نافذة الطباعة من المتصفح ثم حاول مجددًا.",
    en: "Allow the browser to open the print window, then try again.",
    de: "Erlaube dem Browser, das Druckfenster zu öffnen, und versuche es erneut.",
  },
  // Transfer > Export > Selectors, defaults and styling
  chooseNodePropertiesAndSeparatorsInThe: {
    ar: "اختر خصائص العقدة واكتب الفواصل بينها في التعبير. الأصناف تتحول إلى عناوين حسب عمقها، والعناصر إلى قوائم. لون العناوين الافتراضي هو لون تنسيق Word ويمكن تخصيصه.",
    en: "Choose node properties and separators in the template. Categories become headings by depth and items become lists. Heading color follows Word defaults unless customized.",
    de: "Eigenschaften und Trennzeichen in der Vorlage wählen. Kategorien werden Überschriften nach Tiefe, Elemente werden Listen. Die Überschriftenfarbe folgt standardmäßig dem Word-Stil und ist anpassbar.",
  },
  choosePrintPdfAndThenSaveAs: {
    ar: "اختر طباعة / PDF ثم «حفظ كملف PDF» في نافذة المتصفح. ستظهر الأصناف كعناوين والعناصر كقوائم متداخلة.",
    en: "Choose Print / PDF and then Save as PDF in the browser. Categories become headings and items become nested lists.",
    de: "Wähle Drucken / PDF und dann Als PDF speichern im Browser. Kategorien werden Überschriften und Elemente zu verschachtelten Listen.",
  },
  chooseSaveAsPdfInThePrint: {
    ar: "اختر «حفظ كـ PDF» من نافذة الطباعة.",
    en: "Choose “Save as PDF” in the print dialog.",
    de: "Wähle im Druckdialog „Als PDF speichern“.",
  },
  completeJsonBackup: {
    ar: "نسخة JSON كاملة",
    en: "Complete JSON backup",
    de: "Vollständige JSON-Sicherung",
  },
  customColor: { ar: "لون مخصص", en: "Custom color", de: "Eigene Farbe" },
  customHeadingColor: {
    ar: "اللون المخصص للعناوين",
    en: "Custom heading color",
    de: "Eigene Überschriftenfarbe",
  },
  customSeparator: { ar: "فاصل مخصص", en: "Custom separator", de: "Eigenes Trennzeichen" },
  customSeparatorText: {
    ar: "الفاصل المخصص",
    en: "Custom separator text",
    de: "Eigener Trenntext",
  },
  defaultExportSettingsSaved: {
    ar: "تم حفظ إعدادات التصدير الافتراضية.",
    en: "Default export settings saved.",
    de: "Standardexporteinstellungen gespeichert.",
  },
  documentAndPrintFormatting: {
    ar: "تنسيق المستند والطباعة",
    en: "Document and print formatting",
    de: "Dokument- und Druckformatierung",
  },
  done: { ar: "الإنجاز", en: "Done", de: "Erledigt" },
  embeddedIcon: { ar: "أيقونة مضمنة", en: "Embedded icon", de: "Eingebettetes Symbol" },
  // Transfer > Export > Excel format and help
  excelColumns: { ar: "أعمدة Excel", en: "Excel columns", de: "Excel-Spalten" },
  excelFileXlsx: { ar: "ملف Excel .xlsx", en: "Excel file .xlsx", de: "Excel-Datei .xlsx" },
  export: { ar: "تصدير", en: "Export", de: "Exportieren" },
  exportImageLoadFailed: {
    ar: "تعذر تحميل صورة للتصدير.",
    en: "Could not load an image for export.",
    de: "Ein Bild konnte für den Export nicht geladen werden.",
  },
  exportDocumentHelp: {
    ar: "حدّد محتوى كل عقدة في تعبير العرض. في Word وPDF تظهر الأصناف كعناوين والعناصر كقوائم، ويمكن ضبط الخط والأعمدة والفهرس.",
    en: "Choose what each node includes in the template. Word and PDF use headings for categories and lists for items; you can adjust the font, columns and contents page.",
    de: "Die Knotenvorlage bestimmt den Inhalt. Word und PDF zeigen Kategorien als Überschriften und Elemente als Listen. Schrift, Spalten und Inhaltsverzeichnis sind einstellbar.",
  },
  exportPdfAndTextHelp: {
    ar: "لحفظ PDF اختَر «حفظ بتنسيق PDF» من نافذة الطباعة. أما TXT فيعرض كل عقدة في سطر واحد بلا تنسيق، ويعرض الصور كرابط أو رمز.",
    en: "For PDF, choose Save as PDF in the print dialog. TXT is unformatted, with one line per node and links or symbols for images.",
    de: "Für PDF im Druckdialog „Als PDF speichern“ wählen. TXT ist unformatiert, mit einer Zeile pro Knoten und Links oder Symbolen für Bilder.",
  },
  exportExcelHelp: {
    ar: "اختر الأعمدة التي تريدها. يمكنك تفعيل الألوان أو إظهار مجموع الأعمدة الرقمية. يحتفظ الملف بمعلومات البنية اللازمة لإعادة الاستيراد.",
    en: "Select the columns to include. You can enable styling or show totals for numeric columns. The file retains structural information for re-import.",
    de: "Die gewünschten Spalten auswählen. Gestaltung und Summen für Zahlenspalten sind optional. Die Datei enthält Strukturinformationen für den erneuten Import.",
  },
  exportDataHelp: {
    ar: "اختر حقول العقد والخصائص المراد تصديرها. الملف الذي يستبعد بعض الحقول ليس نسخة احتياطية كاملة.",
    en: "Choose which node fields and properties to export. A file that omits fields is not a full backup.",
    de: "Knotenfelder und Eigenschaften für den Export auswählen. Eine Datei mit ausgelassenen Feldern ist keine vollständige Sicherung.",
  },
  exportInformation: { ar: "معلومات التصدير", en: "Export information", de: "Exportinformationen" },
  // Transfer > Export > Language, naming and summaries
  exportLanguage: { ar: "لغة التصدير", en: "Export language", de: "Exportsprache" },
  exportLanguageFallback: {
    ar: "تُستخدم الترجمات المحفوظة فقط. النص غير المترجم يبقى كما هو.",
    en: "Only saved translations are used. Untranslated text stays unchanged.",
    de: "Nur gespeicherte Übersetzungen werden verwendet. Nicht übersetzte Texte bleiben unverändert.",
  },
  exportOriginalLanguage: { ar: "النص الأصلي", en: "Original text", de: "Originaltext" },
  exportSheetName: { ar: "الشجرة", en: "Tree", de: "Baum" },
  exportTotal: { ar: "المجموع", en: "Total", de: "Summe" },
  exportTree: { ar: "تصدير الشجرة", en: "Export tree", de: "Baum exportieren" },
  exportWordExcelPdf: {
    ar: "تصدير Word / Excel / PDF",
    en: "Export Word / Excel / PDF",
    de: "Word / Excel / PDF exportieren",
  },
  // Transfer > Export > Fonts, media and templates
  font: { ar: "الخط", en: "Font", de: "Schrift" },
  headingColor: { ar: "لون العناوين", en: "Heading color", de: "Überschriftenfarbe" },
  imagePreparationFailed: {
    ar: "تعذر تجهيز الصورة.",
    en: "Could not prepare the image.",
    de: "Das Bild konnte nicht vorbereitet werden.",
  },
  imagesInFiles: { ar: "الصور في الملفات", en: "Images in files", de: "Bilder in Dateien" },
  insertSelectedProperties: {
    ar: "إدراج الخصائص المختارة",
    en: "Insert selected properties",
    de: "Ausgewählte Eigenschaften einfügen",
  },
  // Transfer > Export > Structured data and layout
  jsonAndYamlAllowFieldSelectionPartial: {
    ar: "JSON وYAML يتيحان اختيار الخصائص؛ التصدير الجزئي ليس نسخة احتياطية كاملة. الصور روابط افتراضياً، أو PNG مضمنة عند اختيار الأيقونات. TXT نصي، فيظهر فيه رابط أو رمز للصورة وتبقى كل عقدة بسطر واحد.",
    en: "JSON and YAML allow field selection; partial exports are not full backups. Images default to links or embedded PNG icons. TXT keeps one line per node and uses image links or symbols.",
    de: "JSON und YAML erlauben Feldauswahl; Teilexporte sind keine vollständigen Sicherungen. Bilder werden standardmäßig verlinkt oder als PNG-Symbole eingebettet. TXT behält eine Zeile pro Knoten und nutzt Bildlinks oder Symbole.",
  },
  lightThemeStylingUncheckForPlain: {
    ar: "ستايل بألوان الموقع الفاتح (ألغِه لملف سادة)",
    en: "Light theme styling (uncheck for plain)",
    de: "Helles Design (abwählen für schlicht)",
  },
  linkDefault: { ar: "رابط (افتراضي)", en: "Link (default)", de: "Link (Standard)" },
  mergeShortItems: {
    ar: "دمج العناصر القصيرة",
    en: "Merge short items",
    de: "Kurze Elemente zusammenfassen",
  },
  narrowMarginsNormalByDefault: {
    ar: "هوامش ضيقة (العادي افتراضياً)",
    en: "Narrow margins (normal by default)",
    de: "Schmale Ränder (Standard: normal)",
  },
  newLineWordPdf: {
    ar: "سطر جديد (Word / PDF)",
    en: "New line (Word / PDF)",
    de: "Neue Zeile (Word / PDF)",
  },
  noCustomProperties: {
    ar: "لا توجد خصائص خاصة",
    en: "No custom properties",
    de: "Keine eigenen Eigenschaften",
  },
  nodeTemplate: { ar: "تعبير عرض العقدة", en: "Node template", de: "Knotenvorlage" },
  // Transfer > Export > Page, print and direction options
  pageColumns: { ar: "أعمدة الصفحة", en: "Page columns", de: "Seitenspalten" },
  pageNumbers: { ar: "ترقيم الصفحات", en: "Page numbers", de: "Seitennummern" },
  pdfUsesThePrintDialogPageNumbering: {
    ar: "PDF يستخدم نافذة الطباعة؛ دعمه لترقيم الصفحات يعتمد على المتصفح. Excel يحفظ بنية مخفية للاستيراد ويمكن إخراجه سادة أو ملوّناً.",
    en: "PDF uses the print dialog; page numbering depends on the browser. Excel retains hidden import metadata and can be plain or styled.",
    de: "PDF nutzt den Druckdialog; Seitennummern sind browserabhängig. Excel enthält versteckte Importmetadaten und kann schlicht oder gestaltet ausgegeben werden.",
  },
  printPdf: { ar: "طباعة / PDF", en: "Print / PDF", de: "Drucken / PDF" },
  reduceSpacingAndMargins: {
    ar: "توفير المساحات والهوامش",
    en: "Reduce spacing and margins",
    de: "Abstände und Ränder reduzieren",
  },
  rightToLeft: { ar: "من اليمين لليسار", en: "Right to left", de: "Rechts nach links" },
  rightToLeftDirection: {
    ar: "اتجاه من اليمين لليسار",
    en: "Right-to-left direction",
    de: "Schreibrichtung rechts nach links",
  },
  // Transfer > Export > Property text and contents
  selectedCustomProperties: {
    ar: "الخصائص الخاصة المحددة",
    en: "Selected custom properties",
    de: "Ausgewählte eigene Eigenschaften",
  },
  shortContentInTwoColumns: {
    ar: "المحتوى القصير بعمودين",
    en: "Short content in two columns",
    de: "Kurze Inhalte in zwei Spalten",
  },
  showDescriptions: { ar: "إظهار الأوصاف", en: "Show descriptions", de: "Beschreibungen anzeigen" },
  showPropertyNamesBeforeValues: {
    ar: "إظهار اسم الخاصية قبل قيمتها",
    en: "Show property names before values",
    de: "Eigenschaftsnamen vor den Werten anzeigen",
  },
  size: { ar: "الحجم", en: "Size", de: "Größe" },
  space: { ar: "مسافة", en: "Space", de: "Leerzeichen" },
  sumNumericColumns: {
    ar: "مجموع الأعمدة الرقمية",
    en: "Sum numeric columns",
    de: "Zahlenspalten summieren",
  },
  tableOfContents: { ar: "فهرس", en: "Table of contents", de: "Inhaltsverzeichnis" },
  textColor: { ar: "لون النص", en: "Text color", de: "Textfarbe" },
  // Transfer > Export > Defaults and DOCX fidelity
  theContentsSectionUsesSeparatePagesAnd: {
    ar: "الفهرس في صفحات منفصلة وبنفس عدد أعمدة المحتوى. تُرقّم صفحاته إذا فعّلت ترقيم الصفحات. قد يطلب Word تحديث الفهرس عند فتح الملف.",
    en: "The contents section uses separate pages and the same column count as the body. Its pages are numbered when page numbering is enabled. Word may ask to update the contents field on opening.",
    de: "Das Inhaltsverzeichnis steht auf eigenen Seiten mit derselben Spaltenzahl wie der Inhalt. Bei aktivierter Seitennummerierung werden auch diese Seiten nummeriert. Word kann beim Öffnen eine Aktualisierung verlangen.",
  },
  useTheseSettingsAsDefaultsForTrees: {
    ar: "اعتماد هذه الإعدادات كافتراضية للأشجار",
    en: "Use these settings as defaults for trees",
    de: "Diese Einstellungen als Standard für Bäume verwenden",
  },
  wordDefaultColor: {
    ar: "لون Word الافتراضي",
    en: "Word default color",
    de: "Word-Standardfarbe",
  },
  wordFileDocx: { ar: "ملف Word .docx", en: "Word file .docx", de: "Word-Datei .docx" },
  wordPreservesHeadingsAndParagraphsExcelIncludes: {
    ar: "Word يحافظ على العناوين والفقرات. Excel يضم أعمدة بنية مخفية لضمان استعادة التفرعات عند الاستيراد.",
    en: "Word preserves headings and paragraphs. Excel includes hidden structural columns to restore branches on import.",
    de: "Word enthält Überschriften und Absätze. Excel enthält ausgeblendete Strukturspalten, um Zweige beim Import wiederherzustellen.",
  },

  // Storage > Drafts & updates > Notices
  checkForAppUpdates: {
    ar: "التحقق من تحديث",
    en: "Check for updates",
    de: "Nach Updates suchen",
  },
  checkingForAppUpdates: {
    ar: "جارٍ التحقق من التحديث…",
    en: "Checking for updates…",
    de: "Updates werden gesucht…",
  },
  appVersionLabel: {
    ar: "إصدار التطبيق: {0}",
    en: "App version: {0}",
    de: "App-Version: {0}",
  },
  appUpdateVersionAvailable: {
    ar: "التحديث {0} متاح.",
    en: "Update {0} is available.",
    de: "Update {0} ist verfügbar.",
  },
  appIsUpToDate: {
    ar: "معك أحدث إصدار.",
    en: "You’re on the latest version.",
    de: "Du nutzt die neueste Version.",
  },
  appUpdateCheckFailed: {
    ar: "تعذّر التحقق من التحديث. تحقّق من الاتصال وحاول مجددًا.",
    en: "Couldn’t check for updates. Check your connection and try again.",
    de: "Die Updatesuche ist fehlgeschlagen. Prüfe deine Verbindung und versuche es erneut.",
  },
  saveBeforeAppUpdate: {
    ar: "احفظ تعديلاتك قبل تحديث التطبيق.",
    en: "Save your edits before updating the app.",
    de: "Speichere deine Änderungen, bevor du die App aktualisierst.",
  },
  anUpdateIsAvailable: {
    ar: "تحديث جديد متاح",
    en: "An update is available",
    de: "Ein Update ist verfügbar",
  },
  // Storage > Drafts & updates > Draft list and actions
  deleteDraft: { ar: "حذف المسودة", en: "Delete draft", de: "Entwurf löschen" },
  deleteThisDraftFromTheDevice: {
    ar: "حذف هذه المسودة من الجهاز؟",
    en: "Delete this draft from the device?",
    de: "Diesen Entwurf vom Gerät löschen?",
  },
  discardChanges: { ar: "تجاهل التغييرات", en: "Discard changes", de: "Änderungen verwerfen" },
  draft: { ar: "مسودة", en: "Draft", de: "Entwurf" },
  draftsArePrivateAndStoredOnThis: {
    ar: "المسودات شخصية ومحفوظة على هذا الجهاز. استعادتها لا تحفظ الشجرة تلقائياً.",
    en: "Drafts are private and stored on this device. Restoring does not automatically save the tree.",
    de: "Entwürfe sind privat und auf diesem Gerät gespeichert. Wiederherstellen speichert den Baum nicht automatisch.",
  },
  draftsOnThisDevice: {
    ar: "المسودات على هذا الجهاز",
    en: "Drafts on this device",
    de: "Entwürfe auf diesem Gerät",
  },
  later24Hours: { ar: "لاحقاً (24 ساعة)", en: "Later (24 hours)", de: "Später (24 Stunden)" },
  noSavedDrafts: {
    ar: "لا توجد مسودات محفوظة.",
    en: "No saved drafts.",
    de: "Keine gespeicherten Entwürfe.",
  },
  refresh: { ar: "تحديث", en: "Refresh", de: "Aktualisieren" },
  restoreAsAPrivateCopy: {
    ar: "استعادة كنسخة خاصة",
    en: "Restore as a private copy",
    de: "Als private Kopie wiederherstellen",
  },
  restoreDraft: { ar: "استعادة المسودة", en: "Restore draft", de: "Entwurf wiederherstellen" },
  // Storage > Drafts & updates > Restore and persistence
  saveAsDraft: { ar: "حفظ كمسودة", en: "Save as draft", de: "Als Entwurf speichern" },
  theOriginalTreeHasChangedRestoreThe: {
    ar: "تغيّرت الشجرة الأصلية. استعد المسودة كنسخة خاصة.",
    en: "The original tree has changed. Restore the draft as a private copy.",
    de: "Der ursprüngliche Baum wurde geändert. Entwurf als private Kopie wiederherstellen.",
  },
  unableToSaveTheDraftOnThis: {
    ar: "تعذّر حفظ المسودة على هذا الجهاز.",
    en: "Unable to save the draft on this device.",
    de: "Entwurf konnte auf diesem Gerät nicht gespeichert werden.",
  },
  unsavedChanges: {
    ar: "تغييرات غير محفوظة",
    en: "Unsaved changes",
    de: "Ungespeicherte Änderungen",
  },
  unsavedChangesSaveOptions: {
    ar: "احفظ التغييرات أو تجاهلها للعودة إلى آخر نسخة محفوظة. ستبقى الشجرة مفتوحة.",
    en: "Save your changes or discard them to restore the last saved version. The current tree will stay open.",
    de: "Speichere oder verwirf deine Änderungen. Beim Verwerfen wird die zuletzt gespeicherte Version geladen. Der Baum bleibt geöffnet.",
  },
  // Storage > Drafts & updates > Reload and unsaved changes
  updateReadySaveYourWorkAndClose: {
    ar: "تحديث جاهز. احفظ عملك وأغلق الحوار لتحديث الصفحة.",
    en: "Update ready. Save your work and close the dialog to refresh.",
    de: "Update bereit. Arbeit speichern und Dialog schließen.",
  },
  updateReadySelectUpdateToChooseHow: {
    ar: "تحديث جاهز. اضغط تحديث لاختيار حفظ تغييراتك قبل المتابعة.",
    en: "Update ready. Select Update to choose how to save your changes before continuing.",
    de: "Update bereit. Wählen Sie Aktualisieren, um Ihre Änderungen vor dem Fortfahren zu speichern.",
  },
  updateReadyYourChangesWillBeSaved: {
    ar: "تحديث جاهز. ستُحفظ تغييراتك كمسودة قبل التحديث.",
    en: "Update ready. Your changes will be saved as a draft before updating.",
    de: "Update bereit. Ihre Änderungen werden vor dem Aktualisieren als Entwurf gespeichert.",
  },
  whatWouldYouLikeToDoWith: {
    ar: "كيف تريد التعامل مع تغييرات الشجرة قبل المغادرة؟",
    en: "What would you like to do with the tree changes before leaving?",
    de: "Was möchten Sie vor dem Verlassen mit den Änderungen am Baum tun?",
  },
  youHaveUnsavedChanges: {
    ar: "لديك تغييرات غير محفوظة",
    en: "You have unsaved changes",
    de: "Du hast ungespeicherte Änderungen",
  },
  youHaveUnsavedChangesDiscardThem: {
    ar: "توجد تغييرات غير محفوظة. هل تريد تركها؟",
    en: "You have unsaved changes. Discard them?",
    de: "Du hast ungespeicherte Änderungen. Verwerfen?",
  },

  // Storage > Backups > Retention and creation
  atLeast14BackupsAreRetainedPlus: {
    ar: "نحتفظ بـ 14 نسخة على الأقل، وبكل النسخ الأحدث من 14 يومًا. تُنظّف أجزاء الحفظ غير المستخدمة بعد 24 ساعة فقط.",
    en: "At least 14 backups are retained, plus every backup newer than 14 days. Unused revision chunks are cleaned up only after 24 hours.",
    de: "Mindestens 14 Sicherungen sowie alle Sicherungen der letzten 14 Tage bleiben erhalten. Ungenutzte Revisionsblöcke werden erst nach 24 Stunden bereinigt.",
  },
  backupAndRestore: {
    ar: "النسخ الاحتياطي والاستعادة",
    en: "Backup and restore",
    de: "Sicherung und Wiederherstellung",
  },
  backupCreatedAndVerifiedOldRevisionsSafely: {
    ar: "تم إنشاء النسخة والتحقق منها وتنظيف الإصدارات القديمة بأمان.",
    en: "Backup created and verified; old revisions safely cleaned up.",
    de: "Sicherung erstellt und geprüft; alte Revisionen sicher bereinigt.",
  },
  backUpNow: { ar: "نسخ احتياطي الآن", en: "Back up now", de: "Jetzt sichern" },
  backupsArePrivateToTheAdminAnd: {
    ar: "النسخ خاصة بالأدمن وتشمل البيانات والصور. الاستعادة تنشئ شجرة خاصة جديدة ولا تستبدل الأشجار الحالية.",
    en: "Backups are private to the admin and include data and images. Restore creates a new private tree without replacing current trees.",
    de: "Sicherungen sind nur für den Admin zugänglich und enthalten Daten und Bilder. Eine Wiederherstellung erstellt einen neuen privaten Baum und ersetzt keine bestehenden Bäume.",
  },
  // Storage > Backups > Restore chooser and preview
  chooseABackup: { ar: "اختر نسخة احتياطية", en: "Choose a backup", de: "Sicherung auswählen" },
  chooseATree: { ar: "اختر شجرة", en: "Choose a tree", de: "Baum auswählen" },
  createANewPrivateCopyOfThis: {
    ar: "إنشاء نسخة خاصة جديدة من هذه الشجرة؟ لن تُستبدل البيانات الحالية.",
    en: "Create a new private copy of this tree? Current data will be preserved.",
    de: "Neue private Kopie dieses Baums erstellen? Bestehende Daten bleiben erhalten.",
  },
  image2: { ar: "صورة", en: "image", de: "Bild" },
  noCompletedBackupsYet: {
    ar: "لا توجد نسخ مكتملة بعد.",
    en: "No completed backups yet.",
    de: "Noch keine abgeschlossenen Sicherungen.",
  },
  recoveryPoint: { ar: "نقطة الاستعادة", en: "Recovery point", de: "Wiederherstellungspunkt" },
  refreshList: { ar: "تحديث القائمة", en: "Refresh list", de: "Liste aktualisieren" },
  saveYourCurrentChangesBeforeRestoring: {
    ar: "احفظ تغييراتك الحالية قبل الاستعادة.",
    en: "Save your current changes before restoring.",
    de: "Aktuelle Änderungen vor der Wiederherstellung speichern.",
  },
  treeRestoredAsANewPrivateCopy: {
    ar: "تمت استعادة الشجرة كنسخة خاصة جديدة.",
    en: "Tree restored as a new private copy.",
    de: "Baum als neue private Kopie wiederhergestellt.",
  },
  treeToRestore: {
    ar: "الشجرة المراد استعادتها",
    en: "Tree to restore",
    de: "Wiederherzustellender Baum",
  },
  verifyAndPreviewRestore: {
    ar: "فحص ومعاينة الاستعادة",
    en: "Verify and preview restore",
    de: "Wiederherstellung prüfen und anzeigen",
  },

  // Admin > Management > Types and access
  addType: { ar: "إضافة النوع", en: "Add type", de: "Typ hinzufügen" },
  administratorsOnly: {
    ar: "للأدمن فقط.",
    en: "Administrators only.",
    de: "Nur für Administratoren.",
  },
  advancedManagement: {
    ar: "إدارة متقدمة",
    en: "Advanced management",
    de: "Erweiterte Verwaltung",
  },
  advancedManagementUsesActualLibraryFieldsOnly: {
    ar: "الإدارة المتقدمة تستخدم خصائص المكتبة الفعلية فقط.",
    en: "Advanced management uses actual library fields only.",
    de: "Die erweiterte Verwaltung verwendet nur tatsächliche Bibliotheksfelder.",
  },
  // Admin > Management > Publication and placement
  approvePublication: {
    ar: "قبول النشر",
    en: "Approve publication",
    de: "Veröffentlichung genehmigen",
  },
  awaitingAdministratorApproval: {
    ar: "بانتظار موافقة الأدمن",
    en: "Awaiting administrator approval",
    de: "Wartet auf Zustimmung des Administrators",
  },
  baseBehavior: { ar: "السلوك الأساسي", en: "Base behavior", de: "Grundverhalten" },
  bulkDeleteLibraryCounts: {
    ar: "سيُحذف {0} من المجلدات و{1} من الأشجار، بما فيها محتويات المجلدات المحددة. التغيير يصير نهائيًا عند حفظ الإدارة المتقدمة.",
    en: "This deletes {0} folders and {1} trees, including contents of selected folders. Saving advanced management makes the change permanent.",
    de: "Es werden {0} Ordner und {1} Bäume gelöscht, einschließlich der Inhalte ausgewählter Ordner. Wirksam wird dies beim Speichern der erweiterten Verwaltung.",
  },
  confirmOpenMetaTree: {
    ar: "هل تريد الانتقال إلى شجرة الإدارة المتقدمة؟",
    en: "Do you want to open the advanced management tree?",
    de: "Möchtest du den Baum der erweiterten Verwaltung öffnen?",
  },
  copyingAndMovingBetweenAdvancedManagementAnd: {
    ar: "النسخ والنقل بين الإدارة المتقدمة والأشجار العادية غير متاح.",
    en: "Copying and moving between advanced management and regular trees is unavailable.",
    de: "Kopieren und Verschieben zwischen der erweiterten Verwaltung und normalen Bäumen ist nicht verfügbar.",
  },
  deleting0WillDeleteItsRepresentedFolders: {
    ar: "حذف «{0}» سيحذف المجلدات والأشجار التي يمثلها ومحتواها عند الحفظ. يمكنك التراجع قبل الحفظ.",
    en: "Deleting “{0}” will delete its represented folders and trees, including their contents, when saved. You can undo before saving.",
    de: "Beim Speichern werden die von „{0}“ dargestellten Ordner und Bäume samt Inhalt gelöscht. Vor dem Speichern kannst du dies rückgängig machen.",
  },
  // Admin > Management > Public library and tree types
  explorePublicTrees: {
    ar: "استكشف الأشجار العامة",
    en: "Explore public trees",
    de: "Öffentliche Bäume entdecken",
  },
  icon: { ar: "الأيقونة", en: "Icon", de: "Symbol" },
  invalidVisibility: {
    ar: "رؤية غير صالحة.",
    en: "Invalid visibility setting.",
    de: "Ungültige Sichtbarkeitseinstellung.",
  },
  newType: { ar: "نوع جديد", en: "New type", de: "Neuer Typ" },
  noPendingRequests: {
    ar: "لا توجد طلبات معلقة.",
    en: "No pending requests.",
    de: "Keine offenen Anfragen.",
  },
  noPublishedTreesYet: {
    ar: "لا توجد أشجار منشورة بعد.",
    en: "No published trees yet.",
    de: "Noch keine veröffentlichten Bäume.",
  },
  openAdvancedManagementTree: { ar: "الانتقال إلى الشجرة", en: "Open the tree", de: "Baum öffnen" },
  othersPublicTrees: {
    ar: "الأشجار العامة للآخرين",
    en: "Others’ public trees",
    de: "Öffentliche Bäume anderer",
  },
  // Admin > Management > Publication requests and review
  publicationRequests: {
    ar: "طلبات النشر",
    en: "Publication requests",
    de: "Veröffentlichungsanfragen",
  },
  publicationRequestSentToTheAdministrator: {
    ar: "تم إرسال طلب النشر للأدمن.",
    en: "Publication request sent to the administrator.",
    de: "Veröffentlichungsanfrage an den Administrator gesendet.",
  },
  publicTrees: { ar: "الأشجار العامة", en: "Public trees", de: "Öffentliche Bäume" },
  publishPublicly: { ar: "نشر للعامة", en: "Publish publicly", de: "Öffentlich veröffentlichen" },
  rejectPublication: { ar: "رفض النشر", en: "Reject publication", de: "Veröffentlichung ablehnen" },
  requestPublication: {
    ar: "طلب النشر للعامة",
    en: "Request publication",
    de: "Veröffentlichung beantragen",
  },
  review: { ar: "مراجعة", en: "Review", de: "Prüfen" },
  saveFailed: { ar: "تعذّر الحفظ.", en: "Could not save.", de: "Speichern fehlgeschlagen." },
  // Admin > Management > Validation and state
  theAdvancedManagementTreeCannotBeCopied: {
    ar: "شجرة الإدارة المتقدمة لا تُنسخ ولا تُنشر ولا تُحذف.",
    en: "The advanced management tree cannot be copied, published or deleted.",
    de: "Der Baum der erweiterten Verwaltung kann nicht kopiert, veröffentlicht oder gelöscht werden.",
  },
  theCopySourceIsInvalidOrDoes: {
    ar: "مصدر النسخ غير صالح أو غير مملوك للحساب.",
    en: "The copy source is invalid or does not belong to this account.",
    de: "Die Kopierquelle ist ungültig oder gehört nicht zu diesem Konto.",
  },
  theKindOfAnExistingFolderOr: {
    ar: "لا يمكن تغيير تمثيل مجلد أو شجرة موجودة.",
    en: "The kind of an existing folder or tree cannot be changed.",
    de: "Der Typ eines bestehenden Ordners oder Baums kann nicht geändert werden.",
  },
  treePublicationRequests: {
    ar: "طلبات نشر الأشجار",
    en: "Tree publication requests",
    de: "Veröffentlichungsanfragen für Bäume",
  },
  typeAdded: { ar: "تمت إضافة النوع.", en: "Type added.", de: "Typ hinzugefügt." },
  unpublish: { ar: "إلغاء النشر", en: "Unpublish", de: "Veröffentlichung aufheben" },
  workspaceAdministrator: {
    ar: "مدير الموقع",
    en: "Site administrator",
    de: "Website-Administrator",
  },

  // Assistant > Service > Availability and limits
  aiConnectionFailed: {
    ar: "تعذّر الاتصال بخدمة الذكاء الاصطناعي.",
    en: "Could not connect to the AI service.",
    de: "Der KI-Dienst konnte nicht erreicht werden.",
  },
  aiContextTooLarge: {
    ar: "اختر فرعًا أصغر: سياق المحادثة الآلية حتى 300 عقدة في الطلب، دون تحديد عدد عقد الشجرة.",
    en: "Choose a smaller branch: AI chat supports up to 300 nodes per request, but the tree itself is not limited.",
    de: "Wähle einen kleineren Zweig: Der KI-Chat verarbeitet bis zu 300 Knoten pro Anfrage. Der Baum selbst ist nicht begrenzt.",
  },
  aiNotConfigured: {
    ar: "الذكاء الاصطناعي غير مفعّل. اربط مفتاح الخدمة أو استخدم مساعد الأوامر.",
    en: "AI is not enabled. Configure a service key or use the command assistant.",
    de: "KI ist nicht aktiviert. Hinterlege einen Dienstschlüssel oder nutze den Befehlsassistenten.",
  },
  aiPlanMissing: {
    ar: "لم تنتج الخدمة خطة قابلة للتطبيق.",
    en: "The service did not return a usable plan.",
    de: "Der Dienst hat keinen umsetzbaren Plan geliefert.",
  },
  aiRequiresServiceConnection: {
    ar: "ذكاء اصطناعي — يتطلب ربط الخدمة",
    en: "AI — requires service connection",
    de: "KI — erfordert eine Dienstverbindung",
  },
  // Assistant > Plan > Create and apply
  applyPlanToTheTree: {
    ar: "تطبيق الخطة على الشجرة",
    en: "Apply plan to the tree",
    de: "Plan auf den Baum anwenden",
  },
  applyRequest: { ar: "تنفيذ الطلب", en: "Apply request", de: "Anweisung ausführen" },
  // Assistant > Commands > Examples and input
  assistantAdd: { ar: "إضافة", en: "Add", de: "Hinzufügen" },
  assistantEdit: { ar: "تعديل", en: "Edit", de: "Bearbeiten" },
  cannotMoveIntoOwnBranch: {
    ar: "لا يمكن نقل العقدة إلى فرع منها.",
    en: "A node cannot be moved into one of its own branches.",
    de: "Ein Knoten kann nicht in einen seiner eigenen Zweige verschoben werden.",
  },
  commandAssistantWorksLocally: {
    ar: "مساعد الأوامر — يعمل محليًا",
    en: "Command assistant — works locally",
    de: "Befehlsassistent — funktioniert lokal",
  },
  commandExamples: {
    ar: "استخدم: أضف صنف «الاسم»، أضف عنصر «الاسم» تحت «الأصل»، عدّل «الاسم» إلى «اسم جديد»، انقل «الاسم» تحت «الأصل»، احذف «الاسم».",
    en: "Try: add category “name”, add item “name” under “parent”, rename “name” to “new name”, move “name” under “parent”, or delete “name”.",
    de: "Beispiele: erstelle Kategorie „Name“, erstelle Element „Name“ unter „Elternknoten“, benenne „Name“ in „Neuer Name“ um, verschiebe „Name“ unter „Elternknoten“ oder lösche „Name“.",
  },
  dataAssistant: { ar: "مساعد البيانات", en: "Data assistant", de: "Datenassistent" },
  dataManagementAssistant: {
    ar: "مساعد إدارة البيانات",
    en: "Data management assistant",
    de: "Assistent zur Datenverwaltung",
  },
  deleteBranch: { ar: "حذف الفرع", en: "Delete branch", de: "Zweig löschen" },
  enterARequestToApplyToThe: {
    ar: "اكتب طلبك لتنفيذه على الشجرة مباشرة. يمكنك التراجع، ثم اضغط حفظ لاعتماد التغييرات.",
    en: "Enter a request to apply to the tree. You can undo it, then save to keep changes.",
    de: "Anweisung für den Baum eingeben. Änderungen können rückgängig gemacht und danach gespeichert werden.",
  },
  // Assistant > Plan > Validation, review and conflicts
  invalidMessage: { ar: "رسالة غير صالحة.", en: "Invalid message.", de: "Ungültige Nachricht." },
  invalidPlan: { ar: "خطة غير صالحة.", en: "Invalid plan.", de: "Ungültiger Plan." },
  mode: { ar: "الوضع", en: "Mode", de: "Modus" },
  moreThanOneObjectHasThisName: {
    ar: "يوجد أكثر من غرض بهذا الاسم. استخدم المعرّف.",
    en: "More than one object has this name. Use its identifier.",
    de: "Mehrere Objekte haben diesen Namen. Verwende die Kennung.",
  },
  moveBranch: { ar: "نقل الفرع", en: "Move branch", de: "Zweig verschieben" },
  operationNotAllowed: {
    ar: "عملية غير مسموحة.",
    en: "Operation not allowed.",
    de: "Vorgang nicht erlaubt.",
  },
  planAppliedLocallyUseSaveToPersist: {
    ar: "تم تطبيق الخطة محليًا. اضغط حفظ لاعتمادها.",
    en: "Plan applied locally. Use Save to persist it.",
    de: "Plan lokal angewendet. Mit Speichern dauerhaft übernehmen.",
  },
  planPreparationFailed: {
    ar: "تعذّر تجهيز الخطة.",
    en: "The plan could not be prepared.",
    de: "Der Plan konnte nicht vorbereitet werden.",
  },
  preparePlan: { ar: "تجهيز خطة", en: "Prepare plan", de: "Plan vorbereiten" },
  proposeAnEditReviewThePlanThen: {
    ar: "اقترح تغييرًا، راجع الخطة، ثم طبّقها. لا تُحفظ التغييرات إلا بزر الحفظ.",
    en: "Propose an edit, review the plan, then apply it. Changes are only persisted with Save.",
    de: "Schlage eine Änderung vor, prüfe den Plan und wende ihn an. Erst Speichern übernimmt die Änderungen dauerhaft.",
  },
  quoteNodeAndParent: {
    ar: "استخدم اسم العقدة والأصل بين علامتي اقتباس.",
    en: "Put the node and parent names in quotation marks.",
    de: "Setze die Namen des Knotens und des übergeordneten Knotens in Anführungszeichen.",
  },
  quoteOldAndNewNames: {
    ar: "استخدم الاسم الحالي والجديد بين علامتي اقتباس.",
    en: "Put the current and new names in quotation marks.",
    de: "Setze den bisherigen und den neuen Namen in Anführungszeichen.",
  },
  requestedNodeNotFound: {
    ar: "العقدة المطلوبة غير موجودة.",
    en: "The requested node was not found.",
    de: "Der gewünschte Knoten wurde nicht gefunden.",
  },
  // Assistant > Service > Progress, failure and privacy
  theAiServiceIsNotConnectedYet: {
    ar: "خدمة الذكاء الاصطناعي غير مربوطة بعد.",
    en: "The AI service is not connected yet.",
    de: "Der KI-Dienst ist noch nicht verbunden.",
  },
  theRequestedNodeWasNotFound: {
    ar: "لم أجد العقدة المطلوبة.",
    en: "The requested node was not found.",
    de: "Der gewünschte Knoten wurde nicht gefunden.",
  },
  theRequestWasAppliedSaveToKeep: {
    ar: "تم تنفيذ الطلب على الشجرة. اضغط حفظ لاعتماد التغييرات.",
    en: "The request was applied. Save to keep the changes.",
    de: "Die Anweisung wurde angewendet. Änderungen bitte speichern.",
  },
  theRequestWasAppliedToTheTree: {
    ar: "تم تنفيذ الطلب على الشجرة.",
    en: "The request was applied to the tree.",
    de: "Die Anweisung wurde auf den Baum angewendet.",
  },
  theTreeChangedAfterThisPlanWas: {
    ar: "تغيّرت الشجرة بعد إعداد الخطة. اطلب خطة جديدة.",
    en: "The tree changed after this plan was prepared. Request a new plan.",
    de: "Der Baum wurde nach der Planung geändert. Fordere einen neuen Plan an.",
  },
  theTreeChangedWhilePreparingTheRequest: {
    ar: "تغيّرت الشجرة أثناء تجهيز الطلب. أعد المحاولة.",
    en: "The tree changed while preparing the request. Try again.",
    de: "Der Baum wurde während der Vorbereitung geändert. Bitte erneut versuchen.",
  },
  yourMessageAndSelectedBranchDataWill: {
    ar: "سيُرسل نص رسالتك وبيانات الفرع المحدد إلى OpenAI لتجهيز الخطة. سياق الطلب حتى 300 عقدة.",
    en: "Your message and selected-branch data will be sent to OpenAI to prepare the plan. Each request can include up to 300 nodes.",
    de: "Deine Nachricht und die Daten des ausgewählten Zweigs werden zur Planung an OpenAI gesendet. Eine Anfrage kann bis zu 300 Knoten enthalten.",
  },
  yourMessageToTheAssistant: {
    ar: "رسالتك للمساعد",
    en: "Your message to the assistant",
    de: "Deine Nachricht an den Assistenten",
  },
  // Admin > Accounts > Search and table
  adminManageUsers: { ar: "إدارة المستخدمين", en: "Manage users", de: "Benutzer verwalten" },
  adminUserSearch: {
    ar: "ابحث بالاسم أو البريد",
    en: "Search by name or email",
    de: "Nach Name oder E-Mail suchen",
  },
  adminUserLoading: {
    ar: "جارٍ تحميل الحسابات…",
    en: "Loading accounts…",
    de: "Konten werden geladen…",
  },
  adminUserNoResults: {
    ar: "لا توجد حسابات مطابقة.",
    en: "No matching accounts.",
    de: "Keine passenden Konten.",
  },
  adminUserRoleColumn: { ar: "الدور", en: "Role", de: "Rolle" },
  adminUserOtherInfo: { ar: "معلومات أخرى", en: "Other information", de: "Weitere Informationen" },
  adminUserRegistered: { ar: "تاريخ التسجيل", en: "Registered on", de: "Registriert am" },
  adminUserEmailVerified: { ar: "البريد مؤكّد", en: "Email verified", de: "E-Mail bestätigt" },
  adminUserEmailUnverified: {
    ar: "البريد غير مؤكّد",
    en: "Email not verified",
    de: "E-Mail nicht bestätigt",
  },
  // Admin > Accounts > Status and moderation
  adminUserActive: { ar: "حساب نشط", en: "Active account", de: "Aktives Konto" },
  adminUserSuspended: { ar: "حساب موقوف", en: "Suspended account", de: "Gesperrtes Konto" },
  adminUserSuspend: { ar: "إيقاف الحساب", en: "Suspend account", de: "Konto sperren" },
  adminUserReactivate: {
    ar: "إعادة تفعيل الحساب",
    en: "Reactivate account",
    de: "Konto entsperren",
  },
  adminUserRevoke: { ar: "إنهاء الجلسات", en: "End sessions", de: "Sitzungen beenden" },
  // Admin > Accounts > Confirmations and update feedback
  adminUserSuspendConfirm: {
    ar: "رح تنتهي كل جلسات هذا الحساب، وما رح يقدر يسجّل الدخول حتى تعيد تفعيله.",
    en: "All sessions will end, and this account cannot sign in until reactivated.",
    de: "Alle Sitzungen enden. Eine Anmeldung ist erst nach der Entsperrung möglich.",
  },
  adminUserRevokeConfirm: {
    ar: "سيُسجّل خروج المستخدم من جميع أجهزته. يمكنه تسجيل الدخول مجدداً.",
    en: "The user will be signed out on all devices. They can sign in again.",
    de: "Der Benutzer wird auf allen Geräten abgemeldet. Er kann sich erneut anmelden.",
  },
  adminUserReactivateConfirm: {
    ar: "إعادة السماح لهذا المستخدم بتسجيل الدخول؟",
    en: "Allow this user to sign in again?",
    de: "Diesem Benutzer die Anmeldung wieder erlauben?",
  },
  adminUserProtected: {
    ar: "هذا الحساب محمي من هذه العمليات.",
    en: "This account is protected from these actions.",
    de: "Dieses Konto ist vor diesen Aktionen geschützt.",
  },
  adminAccountUnavailable: {
    ar: "الحساب غير متاح لتسجيل الدخول. تواصل مع مدير الموقع.",
    en: "This account cannot sign in. Contact the site administrator.",
    de: "Die Anmeldung ist für dieses Konto nicht verfügbar. Kontaktiere die Website-Administration.",
  },
  adminUserRole: { ar: "مستخدم", en: "User", de: "Benutzer" },
  adminUserUpdated: { ar: "تم تنفيذ العملية.", en: "Action completed.", de: "Aktion ausgeführt." },
  adminUserAccountMissing: {
    ar: "الحساب غير موجود.",
    en: "Account not found.",
    de: "Konto nicht gefunden.",
  },

  // Admin > Account recovery > Requests and delivery
  adminRecoveryRequests: {
    ar: "طلبات استعادة كلمة المرور",
    en: "Password recovery requests",
    de: "Anfragen zur Passwortwiederherstellung",
  },
  adminRecoveryPending: {
    ar: "طلب استعادة كلمة المرور قيد الانتظار",
    en: "Password recovery request pending",
    de: "Anfrage zur Passwortwiederherstellung offen",
  },
  adminRecoveryAlreadySent: {
    ar: "أُرسل رابط الاستعادة وما زال صالحًا.",
    en: "A recovery link was sent and is still valid.",
    de: "Ein Wiederherstellungslink wurde gesendet und ist noch gültig.",
  },
  adminRecoverySend: {
    ar: "إرسال رابط إعادة ضبط كلمة المرور",
    en: "Send password reset link",
    de: "Link zum Zurücksetzen des Passworts senden",
  },
  adminRecoverySendConfirm: {
    ar: "سيُرسل رابط صالح للاستخدام مرة واحدة إلى عنوان البريد الإلكتروني المسجّل. يختار صاحب الحساب كلمة المرور الجديدة بنفسه. سيُلغى أي رابط استعادة سابق بعد نجاح الإرسال.",
    en: "Send a single-use link to the registered address? The user chooses their own new password. Once sent, the new link replaces any previous recovery link.",
    de: "Einen einmalig nutzbaren Link an die registrierte E-Mail senden? Der Benutzer wählt sein neues Passwort selbst. Nach dem Versand ersetzt der neue Link alle bisherigen Wiederherstellungslinks.",
  },
  adminRecoverySent: {
    ar: "قَبِل مزوّد البريد إرسال رابط الاستعادة.",
    en: "The email provider accepted the recovery link for delivery.",
    de: "Der E-Mail-Anbieter hat den Wiederherstellungslink zum Versand angenommen.",
  },
  adminRecoveryUnavailable: {
    ar: "طلب الاستعادة غير متاح لهذا الحساب الآن.",
    en: "Recovery is not available for this account right now.",
    de: "Die Wiederherstellung ist für dieses Konto derzeit nicht verfügbar.",
  },
  adminRecoveryBusy: {
    ar: "جرت محاولة إرسال مؤخرًا. يُرجى إعادة المحاولة بعد قليل.",
    en: "A delivery attempt was made recently. Wait a little and try again.",
    de: "Kürzlich wurde ein Versand versucht. Bitte warte kurz und versuche es erneut.",
  },
  // Admin > Account recovery > Manual links and verification
  passwordRecoveryManualInstructions: {
    ar: "أدخل عنوان البريد الإلكتروني المرتبط بحسابك. الإرسال التلقائي غير متاح حاليًا؛ يتولّى مدير الموقع معالجة طلبات الاستعادة.",
    en: "Enter the email address associated with your account. Automatic delivery is currently unavailable; the site administrator handles recovery requests.",
    de: "Gib die E-Mail-Adresse deines Kontos ein. Der automatische Versand ist derzeit nicht verfügbar; die Website-Administration bearbeitet Wiederherstellungsanfragen.",
  },
  adminRecoveryCreateLink: {
    ar: "إنشاء رابط الاستعادة",
    en: "Create recovery link",
    de: "Wiederherstellungslink erstellen",
  },
  adminRecoveryCopyLink: {
    ar: "نسخ رابط الاستعادة",
    en: "Copy recovery link",
    de: "Wiederherstellungslink kopieren",
  },
  adminRecoveryCreatingLink: {
    ar: "جارٍ إنشاء رابط الاستعادة…",
    en: "Creating the recovery link…",
    de: "Der Wiederherstellungslink wird erstellt…",
  },
  requestPasswordRecovery: {
    ar: "طلب استعادة كلمة المرور",
    en: "Request password recovery",
    de: "Passwortwiederherstellung anfragen",
  },

  adminRecoveryVerifyFirst: {
    ar: "تحقّق من هوية صاحب الحساب قبل إنشاء الرابط.",
    en: "Verify the account holder’s identity before creating the link.",
    de: "Bestätige vor dem Erstellen des Links die Identität des Kontoinhabers.",
  },
  // Admin > Account recovery > Configured delivery and generated links
  adminRecoveryUseConfiguredEmail: {
    ar: "البريد مفعّل. استخدم خيار إرسال رابط الاستعادة.",
    en: "Email delivery is enabled. Use the send recovery link option.",
    de: "Der E-Mail-Versand ist aktiviert. Nutze die Option zum Senden des Wiederherstellungslinks.",
  },
  adminRecoveryLinkStillActive: {
    ar: "يوجد رابط استعادة صالح لهذا الحساب.",
    en: "This account already has an active recovery link.",
    de: "Für dieses Konto gibt es bereits einen gültigen Wiederherstellungslink.",
  },
  adminRecoveryManualReady: {
    ar: "أُنشئ رابط يدوي صالح ولم يُرسل بالبريد.",
    en: "A manual link is active and was not sent by email.",
    de: "Ein manueller Link ist gültig und wurde nicht per E-Mail gesendet.",
  },
  adminRecoveryManualCreate: {
    ar: "إنشاء رابط استعادة للمشاركة يدويًا",
    en: "Create a recovery link to share manually",
    de: "Wiederherstellungslink zum manuellen Teilen erstellen",
  },
  adminRecoveryManualConfirm: {
    ar: "أؤكد أنني تحقّقت من هوية صاحب الحساب خارج التطبيق، وأنني سأشارك الرابط معه وحده وبطريقة خاصة. سيُلغى أي رابط استعادة سابق عند إنشاء الرابط الجديد.",
    en: "I verified the account holder’s identity outside the app and will share the link with them privately. Creating a new link invalidates any previous recovery link.",
    de: "Ich habe die Identität des Kontoinhabers außerhalb der App geprüft und teile den Link nur vertraulich mit ihm. Ein neuer Link macht alle bisherigen Wiederherstellungslinks ungültig.",
  },
  adminRecoveryManualNote: {
    ar: "يصلح هذا الرابط لمدة ٣٠ دقيقة، ويُستخدم مرة واحدة فقط. شاركه على نحو خاص مع صاحب الحساب ليختار كلمة المرور الجديدة.",
    en: "Share only with the verified account holder. The link expires in 30 minutes, works once, and lets them choose a new password.",
    de: "Teile den Link nur mit dem verifizierten Kontoinhaber. Er gilt 30 Minuten, ist einmal nutzbar und ermöglicht die Wahl eines neuen Passworts.",
  },
  adminRecoveryLink: {
    ar: "رابط الاستعادة الخاص",
    en: "Private recovery link",
    de: "Privater Wiederherstellungslink",
  },
  adminRecoveryManualCopied: {
    ar: "نُسخ الرابط. شاركه على نحو خاص مع صاحب الحساب وحده.",
    en: "Link copied. Share it privately with the account holder only.",
    de: "Link kopiert. Teile ihn nur vertraulich mit dem Kontoinhaber.",
  },

  // Account > Community > Save profile and discoverability
  accountProfileSaved: {
    ar: "تم حفظ إعدادات الملف الشخصي.",
    en: "Profile settings saved.",
    de: "Profileinstellungen gespeichert.",
  },
  accountPhotoSaveHelp: {
    ar: "لن يُطبَّق تغيير الصورة حتى تضغط على «حفظ التغييرات».",
    en: "Photo changes apply when you select Save changes.",
    de: "Die Bildänderung wird erst mit „Änderungen speichern“ übernommen.",
  },
  communityTitle: {
    ar: "الأشخاص والرسائل",
    en: "People and messages",
    de: "Personen und Nachrichten",
  },
  communityChangePhoto: {
    ar: "اختر صورة شخصية",
    en: "Choose a profile photo",
    de: "Profilbild auswählen",
  },
  communityPhotoError: {
    ar: "تعذّر تحميل الصورة. اختر صورة صالحة وحجمها أقل من 8 ميغابايت.",
    en: "Could not upload the image. Choose a valid image under 8 MB.",
    de: "Das Bild konnte nicht hochgeladen werden. Wähle ein gültiges Bild unter 8 MB.",
  },
  communityDiscoverable: {
    ar: "إظهار اسمي وصورتي للمستخدمين المسجّلين",
    en: "Show my name and photo to signed-in users",
    de: "Meinen Namen und mein Bild für angemeldete Benutzer anzeigen",
  },
  communityVisibilityHelp: {
    ar: "ملفك الشخصي مخفي افتراضيًا. عند تفعيل الظهور، يمكن للمستخدمين المسجّلين العثور عليك بالاسم وإرسال طلب تواصل إليك. لن يظهر لهم بريدك الإلكتروني المخصّص لتسجيل الدخول. لا يؤدّي إخفاء ملفك لاحقًا إلى إنهاء المحادثات القائمة. لا يسري التغيير إلا بعد الضغط على «حفظ التغييرات».",
    en: "Your profile is hidden by default. When you enable visibility, signed-in users can find you by name and request contact. Your sign-in email is never shown to them. Hiding the profile later does not end accepted conversations. Changes take effect when you select Save changes.",
    de: "Dein Profil ist standardmäßig verborgen. Nach der Freigabe können angemeldete Benutzer dich per Namen finden und Kontakt anfragen. Deine Anmelde-E-Mail bleibt verborgen. Das spätere Verbergen des Profils beendet keine angenommenen Unterhaltungen. Die Änderung wird erst mit „Änderungen speichern“ übernommen.",
  },
  communityNameRequired: {
    ar: "احفظ اسم العرض في إعدادات الحساب أولاً.",
    en: "Save a display name in account settings first.",
    de: "Speichere zuerst einen Anzeigenamen in den Kontoeinstellungen.",
  },
  // Account > Community > People search and availability
  communitySearch: {
    ar: "البحث عن مستخدم بالاسم",
    en: "Search for people by name",
    de: "Personen nach Namen suchen",
  },
  communitySearchHint: {
    ar: "اكتب حرفين على الأقل للبحث بالاسم.",
    en: "Enter at least two characters to search by name.",
    de: "Gib mindestens zwei Zeichen für die Namenssuche ein.",
  },
  communityNoPeople: {
    ar: "لا يوجد مستخدمون ظاهرون بهذا الاسم.",
    en: "No visible users match that name.",
    de: "Keine sichtbaren Benutzer mit diesem Namen gefunden.",
  },
  communityNoConnections: {
    ar: "ليس لديك طلبات تواصل أو محادثات بعد.",
    en: "No requests or conversations yet.",
    de: "Noch keine Anfragen oder Unterhaltungen.",
  },
  communityPrivateLink: {
    ar: "فعّل الظهور في إعدادات الحساب لإرسال طلب تواصل. يجب أن يوافق الطرف الآخر على الطلب قبل أن تتمكّنا من تبادل الرسائل.",
    en: "Enable visibility in account settings to send a request. The other person must accept before either of you can send messages.",
    de: "Aktiviere die Sichtbarkeit in den Kontoeinstellungen, um eine Anfrage zu senden. Nachrichten sind erst nach Zustimmung der anderen Person möglich.",
  },
  // Account > Community > Contact requests
  communityRequest: { ar: "طلب تواصل", en: "Request contact", de: "Kontakt anfragen" },
  communityPendingSent: { ar: "بانتظار الرد", en: "Waiting for a reply", de: "Antwort steht aus" },
  communityPendingReceived: {
    ar: "طلب تواصل وارد",
    en: "Incoming contact request",
    de: "Eingehende Kontaktanfrage",
  },
  communityAccept: { ar: "قبول التواصل", en: "Accept contact", de: "Kontakt annehmen" },
  communityDecline: { ar: "رفض الطلب", en: "Decline request", de: "Anfrage ablehnen" },
  communityCancel: { ar: "إلغاء الطلب", en: "Cancel request", de: "Anfrage zurückziehen" },
  // Account > Community > End contact and conversations
  communityEnd: { ar: "إنهاء التواصل", en: "End contact", de: "Kontakt beenden" },
  communityConfirmEnd: {
    ar: "هل تريد إنهاء التواصل؟ سيؤدي ذلك إلى إغلاق المحادثة لكلا الطرفين.",
    en: "End this contact? The conversation will close for both of you.",
    de: "Diesen Kontakt beenden? Die Unterhaltung wird für beide Seiten geschlossen.",
  },
  communityConnections: {
    ar: "طلبات التواصل والمحادثات",
    en: "Contact requests and conversations",
    de: "Kontaktanfragen und Unterhaltungen",
  },
  communityOpen: { ar: "فتح المحادثة", en: "Open conversation", de: "Unterhaltung öffnen" },
  communityRefresh: {
    ar: "تحديث المحادثات",
    en: "Refresh conversations",
    de: "Unterhaltungen aktualisieren",
  },
  // Account > Community > Messaging and errors
  communityMessage: { ar: "اكتب رسالة", en: "Write a message", de: "Nachricht schreiben" },
  communitySend: { ar: "إرسال الرسالة", en: "Send message", de: "Nachricht senden" },
  communityNoMessages: {
    ar: "لا توجد رسائل في هذه المحادثة بعد.",
    en: "No messages in this conversation yet.",
    de: "Noch keine Nachrichten in dieser Unterhaltung.",
  },
  communityUnavailable: {
    ar: "الحساب أو المحادثة غير متاحة.",
    en: "The account or conversation is unavailable.",
    de: "Das Konto oder die Unterhaltung ist nicht verfügbar.",
  },
  communityUpdated: {
    ar: "تغيّرت المحادثة. حدّث القائمة وحاول مرة أخرى.",
    en: "The conversation changed. Refresh and try again.",
    de: "Die Unterhaltung wurde geändert. Aktualisiere die Liste und versuche es erneut.",
  },
  communityError: {
    ar: "تعذّر إتمام العملية.",
    en: "The operation could not be completed.",
    de: "Der Vorgang konnte nicht abgeschlossen werden.",
  },
  communityLoading: { ar: "جارٍ التحميل…", en: "Loading…", de: "Wird geladen…" },
  communitySignIn: {
    ar: "سجّل الدخول لاستخدام التواصل.",
    en: "Sign in to use contacts.",
    de: "Melde dich an, um Kontakte zu nutzen.",
  },
  communityRate: {
    ar: "عدد الطلبات كبير. حاول مرة أخرى لاحقًا.",
    en: "Too many requests. Try again later.",
    de: "Zu viele Anfragen. Versuche es später erneut.",
  },
} satisfies Record<string, { ar: string; en: string; de: string }>;

// Keep Arabic source values for existing API responses, stored defaults and imports.
// Both views are derived from the same catalog; no translation is duplicated.
export const messages = Object.fromEntries(
  Object.entries(catalog).map(([key, copy]) => [key, copy.ar]),
) as { [Key in keyof typeof catalog]: string };

export const dictionary: Record<string, { ar: string; en: string; de: string }> =
  Object.fromEntries(Object.values(catalog).map((copy) => [copy.ar, copy]));

// These pages deliberately show all their language sections at once.
export const languageNames = { ar: messages.arabic, en: "English", de: "Deutsch" };

export const documentContentsTitles = { ...catalog.tableOfContents, en: "Contents" };

export const legalCopy = {
  // Legal pages > Deletion > Titles, email template and links
  deletionTitle: "Aghsan — Request account deletion / طلب حذف الحساب",
  deletionEmailSubject: "Aghsan account and data deletion request",
  deletionEmailBody:
    "Please delete my Aghsan account and associated data. My registered email is: \nPlease explain any retained data, including backups, before completing the request.\nDo not include your password.",
  siteLink: "أغصان / Aghsan",
  privacyLink: "الخصوصية / Privacy",
  // Legal pages > Deletion > Arabic
  deletionHeadingAr: "طلب حذف حساب أغصان وبياناته",
  deletionIntroAr:
    "يمكنك طلب حذف حسابك والبيانات المرتبطة به حتى بعد إزالة التطبيق من الهاتف، دون تسجيل الدخول.",
  deletionEmailIntroAr: "أرسل من بريد الحساب المسجّل إلى",
  deletionEmailSubjectNoteAr: "، بعنوان «طلب حذف حساب أغصان وبياناته».",
  deletionIncludeAr:
    "اذكر البريد المسجّل واطلب حذف الحساب وكل بياناته، بما فيها الأشجار والصور. لا ترسل كلمة السر.",
  deletionVerificationAr:
    "يتحقق المطوّر Fadi Suleiman من ملكية الحساب قبل معالجة الطلب، ويرد لتوضيح النطاق وأي بيانات يلزم الاحتفاظ بها. إرسال البريد يبدأ طلبًا يدويًا ولا يحذف الحساب فورًا.",
  deletionScopeAr:
    "يشمل الطلب معلومات الحساب والأشجار الخاصة والعامة المملوكة لك وخصائصها ومجلداتها والصور المرتبطة بها والجلسات. إذا أردت نسخة من أشجارك، صدّرها قبل إتمام الحذف.",
  deletionBackupsAr:
    "قد تتضمن النسخ الاحتياطية نسخًا سابقة؛ يراجع المطوّر هذه النسخ عند معالجة الطلب ويوضح ما يبقى وسبب الاحتفاظ به. راجع سياسة الخصوصية لتفاصيل التدوير. لا يمكننا حذف نسخ صدّرها الآخرون سابقًا من محتوى منشور.",
  deletionCtaAr: "إرسال طلب حذف الحساب",
  deletionFallbackAr: "إذا لم يفتح برنامج البريد، انسخ العنوان أعلاه وأرسل الطلب يدويًا.",
  // Legal pages > Deletion > English
  deletionHeadingEn: "Request deletion of your Aghsan account and data",
  deletionEmailIntroEn: "Email",
  deletionEmailDetailsEn:
    "from your registered address with the subject “Aghsan account and data deletion request”. Include your registered email and request deletion of the account and all associated data. Never include your password. You do not need to sign in or reinstall the app.",
  deletionVerificationEn:
    "Fadi Suleiman verifies account ownership and replies to explain the deletion scope and any necessary retention before completing the request. This is a manual request, not instant deletion. The request covers account details, owned private/public trees, properties, folders, associated images and sessions. Export anything you wish to keep first. Backup copies are reviewed as part of the request; see the privacy policy for rotation details. Copies others already exported from public trees are outside our control.",
  deletionCtaEn: "Email a deletion request",
  // Legal pages > Deletion > German
  deletionHeadingDe: "Aghsan-Konto und Daten löschen lassen",
  deletionEmailIntroDe: "Schreiben Sie von Ihrer registrierten E-Mail-Adresse an",
  deletionEmailDetailsDe:
    "mit dem Betreff „Aghsan account and data deletion request“. Nennen Sie Ihr registriertes Konto und bitten Sie um Löschung des Kontos und aller zugehörigen Daten. Senden Sie niemals Ihr Passwort. Eine Anmeldung oder erneute Installation ist nicht nötig.",
  deletionVerificationDe:
    "Fadi Suleiman prüft die Kontoinhaberschaft und erläutert vor Abschluss den Umfang und erforderliche Aufbewahrung. Dies ist ein manueller Antrag und keine sofortige Löschung. Sicherungskopien werden bei der Bearbeitung geprüft; Einzelheiten stehen in der Datenschutzerklärung.",
  deletionCtaDe: "Löschung per E-Mail beantragen",
  // Legal pages > Privacy > Title and multilingual policy sections
  privacyTitle: "Aghsan — Privacy policy / سياسة الخصوصية",
  privacySections: [
    {
      id: "ar",
      dir: "rtl",
      lang: "ar",
      title: "سياسة خصوصية أغصان — Aghsan",
      items: [
        [
          "المطوّر والتواصل",
          "المسؤول عن أغصان هو Fadi Suleiman، مطوّر مستقل. للاستفسارات وطلبات الخصوصية: fadi.sle@gmail.com. آخر تحديث: 13 ديسمبر 2026.",
        ],
        [
          "البيانات التي نعالجها",
          "عند إنشاء حساب، نحفظ البريد الإلكتروني ومعرّف الحساب وتمثيلًا مشتقًا من كلمة المرور للتحقق منها، لا كلمة المرور الأصلية. نحفظ الأشجار والعقد والخصائص والمجلدات والأنواع والصور التي تختار حفظها، إضافة إلى معلومات الجلسة وحالة الحساب وطلبات نشر الأشجار.",
        ],
        [
          "الصورة الشخصية والتواصل الاختياري",
          "يمكنك إضافة صورة شخصية واختيار إظهار اسمك وصورتك للمستخدمين المسجّلين. الظهور مغلق افتراضيًا، ولا يعرض البحث بريد تسجيل الدخول. يخزّن التطبيق طلبات التواصل والرسائل اللازمة لإتاحتها لطرفَي المحادثة. لا تُرسل الرسائل إلى البريد الإلكتروني.",
        ],
        [
          "الملفات والاستيراد",
          "تختار الملفات بنفسك من جهازك. يجري استخراج محتوى المستندات والتعرّف على النصوص في الواجهة على الجهاز؛ المحتوى الذي تحفظه كشجرة والصور التي ترفعها ينتقل إلى الخادم. لا نطلب وصولًا عامًا إلى ملفات جهازك أو جهات الاتصال أو الموقع أو الميكروفون.",
        ],
        [
          "الغرض ومقدمو الخدمة",
          "نعالج البيانات لتسجيل الدخول وحفظ مساحة عملك واسترجاعها وحمايتها. تستضيف خدمة Sites التطبيق باستخدام بنية Cloudflare وقاعدة D1 وتخزين R2. تعالج بنية الاستضافة عناوين IP وطلبات الشبكة اللازمة للتشغيل؛ نستخدم عنوان IP مع البريد بصورة مشتقة للحد من محاولات الدخول. لا تضيف النسخة الحالية شبكات إعلانية أو أدوات تحليلات داخل التطبيق، ولا نبيع البيانات.",
        ],
        [
          "الخصوصية والمشاركة",
          "الأشجار الخاصة لا تظهر للزوار أو المستخدمين الآخرين. الأشجار التي يوافق المدير على نشرها تصبح متاحة للعموم. النسخ التي يصدرها أو يحتفظ بها الآخرون بعد نشر المحتوى قد تبقى خارج سيطرتنا. تحفظ إعدادات الواجهة والمسودات محليًا، وتستخدم جلسات تسجيل الدخول ملفات ارتباط آمنة.",
        ],
        [
          "الخدمات الاختيارية",
          "البريد الآلي والمحادثة بالذكاء الاصطناعي والترجمة التلقائية تتطلب إعداد مزوّد. عند تفعيل الترجمة واختيارها صراحةً، يرسل أغصان النصوص المطلوب ترجمتها إلى OpenAI، وليس الملفات أو بيانات تسجيل الدخول. تبقى النصوص الأصلية محفوظة.",
        ],
        [
          "ملفات اللغات الإضافية",
          "ملف اللغة وترجمات البيانات الخاصة به محفوظان لحسابك فقط. لا يدخلان في الشجرة العامة أو في ملفات تصدير الأشجار. حذف اللغة الإضافية يحذف ملفها وترجماتها الخاصة من حسابك، لا المحتوى الأصلي.",
        ],
        [
          "الاحتفاظ والأمان",
          "تبقى بيانات الحساب والمحتوى المحفوظ ما دام الحساب قائمًا أو حتى حذفها. تُنقل البيانات عبر HTTPS وتُقيّد صلاحيات الحسابات. تحتوي النقاط الجديدة على الأشجار ومرفقاتها فقط؛ قد تتضمّن النقاط القديمة بيانات حسابات حتى موعد تدويرها. بالنسبة إلى هذه النسخ الخاصة: تُحفظ أحدث 14 نقطة استعادة على الأقل وكل النسخ الأحدث من 14 يومًا، وقد تبقى أكثر إذا توقفت عملية تدوير النسخ. الحذف من البيانات النشطة لا يعني اختفاء النسخ الاحتياطية فورًا؛ يراجع المطوّر نطاقها عند معالجة طلب الحذف. لا نعِد بمدة حذف تلقائية غير مطبّقة.",
        ],
        [
          "حقوقك وحذف الحساب",
          "يمكنك تعديل محتواك وتصديره وحذف أشجارك من التطبيق. لطلب حذف الحساب والبيانات المرتبطة به، استخدم صفحة طلب حذف الحساب أو أرسل طلبًا من بريدك المسجّل إلى بريد الدعم. نتحقق من ملكيتك قبل معالجة الطلب ونوضح نطاق الحذف وأي احتفاظ لازم قبل إتمامه. لا ترسل كلمة مرورك. التطبيق موجّه لمن يبلغون 16 عامًا فأكثر.",
        ],
      ],
    },
    {
      id: "en",
      dir: "ltr",
      lang: "en",
      title: "Aghsan privacy policy",
      items: [
        [
          "Operator and contact",
          "Aghsan is operated by Fadi Suleiman, an independent developer. Privacy contact: fadi.sle@gmail.com. Updated 13 December 2026.",
        ],
        [
          "Account and content data",
          "We store your email, account ID, a password-derived verifier (not the original password), account/session status, trees, nodes, properties, folders, types, publication requests and images you choose to save.",
        ],
        [
          "Optional profile and messaging",
          "You can add a profile photo and opt in to showing your name and photo to signed-in users. Search visibility is off by default and does not reveal your sign-in email. The app stores contact requests and messages so they are available to the participants. It does not send them by email.",
        ],
        [
          "Selected files",
          "You choose documents and images through the system picker. Document parsing and OCR run in the interface on your device. Extracted content saved as trees and uploaded images are sent to the server. No broad file, contacts, location or microphone access is requested.",
        ],
        [
          "Purposes and providers",
          "Data supports authentication, your saved workspace, recovery and security. Sites hosts the service on Cloudflare infrastructure with D1 and R2. Hosting processes network requests and IP addresses; a derived email/IP key limits login attempts. The current app adds no advertising network or in-app analytics SDK and does not sell data.",
        ],
        [
          "Private and public trees",
          "Private trees are not visible to other users or visitors. Administrator-approved public trees are visible publicly. Copies others export from public content may remain outside our control. Interface preferences and drafts use local storage; authentication uses secure session cookies.",
        ],
        [
          "Optional services",
          "Automated email, AI chat and automatic translation require a configured provider. When translation is enabled and explicitly selected, Aghsan sends the text to be translated to OpenAI, not files or login details. The original text stays saved.",
        ],
        [
          "Additional language files",
          "A custom language file and its private data translations are stored for your account only. They are not included in public trees or tree exports. Removing an additional language removes its file and private translations, not the original content.",
        ],
        [
          "Retention and security",
          "Account data and saved content remain while the account exists or until deleted. HTTPS protects transport and account permissions restrict access. New private recovery points contain trees and their attachments only; older points may contain account records until rotation. Backups retain at least the latest 14 recovery points and all points younger than 14 days; retention may be longer if rotation stops. Removal from active data does not immediately purge backups. The developer reviews backup scope when handling deletion requests. No unimplemented automatic deletion deadline is promised.",
        ],
        [
          "Your choices and deletion",
          "You can edit, export and delete your trees. Request deletion of your account and associated data through the deletion page or email support from your registered address. Ownership is verified before processing; scope and any necessary retention are explained before completion. Never send your password. Aghsan targets users aged 16 and above.",
        ],
      ],
    },
    {
      id: "de",
      dir: "ltr",
      lang: "de",
      title: "Aghsan — Datenschutz",
      items: [
        [
          "Verantwortlicher",
          "Fadi Suleiman, unabhängiger Entwickler. Kontakt: fadi.sle@gmail.com. Stand: 13. Dezember 2026.",
        ],
        [
          "Daten und Zweck",
          "Für Anmeldung, Arbeitsbereich, Wiederherstellung und Sicherheit speichern wir E-Mail, Konto-ID, einen aus dem Passwort abgeleiteten Prüfwert, Sitzungen, Bäume, Knoten, Eigenschaften, Ordner, Typen, Veröffentlichungsanträge und hochgeladene Bilder. Das ursprüngliche Passwort wird nicht gespeichert.",
        ],
        [
          "Optionales Profil und Nachrichten",
          "Sie können ein Profilbild hinzufügen und freiwillig Ihren Namen und Ihr Bild für angemeldete Personen sichtbar machen. Die Sichtbarkeit ist standardmäßig ausgeschaltet; die Anmelde-E-Mail wird in der Suche nicht angezeigt. Kontaktanfragen und Nachrichten werden für die beteiligten Konten gespeichert und nicht per E-Mail versendet.",
        ],
        [
          "Dateien und Anbieter",
          "Dokumentanalyse und Texterkennung laufen auf Ihrem Gerät. Gespeicherte Bauminhalte und hochgeladene Bilder werden an den Server übertragen. Sites verwendet Cloudflare, D1 und R2. Die Infrastruktur verarbeitet Netzwerkanfragen/IP-Adressen; ein abgeleiteter E-Mail/IP-Schlüssel begrenzt Anmeldeversuche. Keine Werbenetzwerke oder Analyse-SDKs wurden hinzugefügt. Daten werden nicht verkauft. Automatische E-Mails und KI-Chat sind ohne Anbieter-Konfiguration nicht aktiv.",
        ],
        [
          "Optionale Übersetzung",
          "Die automatische Übersetzung benötigt einen eingerichteten Anbieter. Wenn du sie ausdrücklich auswählst, werden die zu übersetzenden Texte an OpenAI gesendet, keine Dateien oder Anmeldedaten. Der Originaltext bleibt gespeichert.",
        ],
        [
          "Zusätzliche Sprachdateien",
          "Zusätzliche Sprachdateien und ihre privaten Datenübersetzungen sind nur in deinem Konto gespeichert. Sie sind nicht in öffentlichen Bäumen oder Baumexporten enthalten. Entfernst du eine Sprache, werden ihre Datei und privaten Übersetzungen gelöscht, nicht die ursprünglichen Inhalte.",
        ],
        [
          "Öffentlichkeit und Aufbewahrung",
          "Private Bäume sind nicht öffentlich. Vom Administrator freigegebene Bäume sind öffentlich; fremde exportierte Kopien liegen außerhalb unserer Kontrolle. Daten bleiben bis zur Löschung bzw. solange das Konto besteht. HTTPS und Kontoberechtigungen schützen den Zugriff. Neue private Wiederherstellungspunkte enthalten nur Bäume und zugehörige Anhänge. Ältere Punkte können bis zur Rotation Kontodaten enthalten. Sicherungen behalten mindestens die neuesten 14 Wiederherstellungspunkte und alle Punkte der letzten 14 Tage; bei ausbleibender Rotation auch länger. Eine Löschung aktiver Daten entfernt Sicherungen nicht sofort; ihr Umfang wird bei Löschanträgen geprüft.",
        ],
        [
          "Ihre Möglichkeiten",
          "Sie können Bäume bearbeiten, exportieren und löschen. Für die Löschung Ihres Kontos und zugehöriger Daten nutzen Sie die Löschseite oder schreiben vom registrierten Postfach an den Support. Vor der Bearbeitung prüfen wir die Kontoinhaberschaft und erläutern Umfang sowie erforderliche Aufbewahrung. Senden Sie niemals Ihr Passwort. Zielgruppe: ab 16 Jahren.",
        ],
      ],
    },
  ],
  // Legal pages > Privacy > Account deletion navigation
  privacyDeletionNav: "طلب حذف الحساب / Delete account",
  privacyDeletionCta: "طلب حذف الحساب / Request account deletion",
};
