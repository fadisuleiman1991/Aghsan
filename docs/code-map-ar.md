# خريطة كود أغصان للمطوّر

إذا أردت تعديل ميزة، ابدأ من الملف الأقرب للسلوك الذي تريد تغييره بدل قراءة المشروع ملفاً ملفاً.

## أربعة مداخل للقراءة

| الجزء | ابدأ من | ما تجده بعد المدخل |
| --- | --- | --- |
| الواجهة الأمامية | `app/page.tsx` | `src/workspace/` لتركيب الشاشة، و`src/features/` للمكونات وتدفق الاستخدام حسب الميزة. |
| الواجهة الخلفية | `app/api/` | `src/application/http/` لاستقبال الطلبات، و`src/application/` لتنفيذها. |
| قاعدة البيانات | `db/schema.ts` | تعريف الجداول؛ وتاريخ تغييراتها في `drizzle/`. |
| البنية التحتية | `worker/index.ts` | نقطة التشغيل؛ وربط التخزين والخدمات في `src/infrastructure/`. |

الأمامي والخلفي يتواصلان عبر الطلبات والردود، لا باستيراد ملفات بعضهما. يأخذ الطرفان القواعد المشتركة من `src/domain/` وتعريفات الحسابات والملفات والتفضيلات من `src/shared/`. أدوات العرض في `src/shared/ui/` للواجهة فقط.

مثالان: مربع حوار النسخ يستدعي `/api/backups`، والخادم ينفّذ النسخ في `src/application/backups/`. وتبديل طريقة العرض من القائمة أو الشريط أو ملء الشاشة يستدعي الأمر نفسه `runViewChoice`، من دون أن تكبس القائمة زر الشريط برمجياً.

## أين أغيّر السلوك؟

| إذا أردت تعديل…                            | ابدأ من…                                                                                                                                                                                                           |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| فتح التطبيق وتركيب مساحة العمل             | `app/page.tsx` ثم `src/workspace/controller.tsx`                                                                                                                                                                   |
| شكل واجهة مساحة العمل وشريط العمليات       | `src/workspace/components/WorkspaceScreen.tsx` و`src/workspace/styles/workspace-command-bar.scss`                                                                                                                  |
| شكل العقدة والشجرة في البيانات             | `src/domain/trees/model.ts`؛ هذا يعرّف الحقول ولا يرسم الواجهة                                                                                                                                                     |
| ترتيب العقد أو قراءة الأبناء ومسار الأسلاف | `src/domain/trees/tree-traversal.ts`                                                                                                                                                                               |
| التحقق من عقدة أو رفض شجرة غير صالحة       | `src/domain/trees/tree-validation.ts`؛ الخادم يعتمد عليه عند الحفظ                                                                                                                                                 |
| البحث والفلترة والفرز                      | `useTreeFilters.ts` في `src/features/tree-editor/hooks/` يدير قواعد الفلترة. `tree-search.ts` يحدد النصوص التي نبحث فيها، و`tree-sort.ts` يقارن القيم عند الفرز.                                                   |
| أعمدة الجدول وقيمها                        | `useTreeColumns.ts` في `src/features/tree-editor/hooks/` يحدد الأعمدة الظاهرة وعناوينها والقيم التي تُعرض وتُقارن.                                                                                                 |
| حالة العرض والمفضّلة                       | `useTreePresentation.ts` يربط نتائج البحث بطريقة العرض والتحديد. `tree-row-projections.ts` يبني الأسطر المعروضة دون تعديل الشجرة.                                                                                  |
| عمليات التعديل الجماعي                     | ملفات `BulkActions.tsx` للقائمة، و`BulkEditForm.tsx` لحقول التعديل، و`BulkOperationPanels.tsx` لنماذج الإضافة والتأكيد، و`useBulkOperations.ts` لتنفيذها، داخل `src/features/tree-editor/components/node-actions/` |
| شكل الجدول أو البطاقات أو الشرائح          | `src/features/tree-editor/components/`؛ التنسيق في `src/features/tree-editor/styles/`                                                                                                                              |
| الأشجار المتقدمة                           | `system-tree-model.ts` يختار البنية؛ `system-interface-tree.ts` للواجهة، و`system-operations-tree.ts` للعمليات، و`system-code-tree.ts` للكود، في `src/features/app-management/`.                                   |
| حركات الواجهة                              | `src/shared/motion/motion.ts` يشغّل الحركات، و`motion-snapshot.ts` يقيس العناصر، و`keyframes.ts` يحسب الحركة                                                                                                       |
| نصوص الواجهة أو الألوان                    | `src/shared/i18n/translations.ts` أو `src/shared/theme/colors.ts`                                                                                                                                                  |
| فتح شجرة أو حفظها                          | `app/api/trees/route.ts` يربط الطلب؛ القراءة في `src/application/http/tree-reading.ts` والكتابة في `src/application/http/trees.ts`                                                                                 |
| بنية التخزين أو ملفات الترحيل              | `db/schema.ts` و`drizzle/`. لا تعدّل ترحيلاً سبق نشره؛ أنشئ ترحيلاً جديداً عند تغيير البنية                                                                                                                        |

## مجلدات مكوّنات محرّر الشجرة

داخل `src/features/tree-editor/components/`:

- `table/`: الجدول وأعمدته، و`outline/`: العرض الشجري.
- `cards/`: البطاقات والشبكات والشرائح ووجها البطاقة.
- `node-actions/`: عمليات العقد الفردية والجماعية وتعديلها واختصاراتها.
- `fields/`: حقول العرض والتحرير المشتركة، و`tasks/`: لوحة المهام وتعيينها ومراحلها.
- `tree-settings/`: إعدادات الشجرة وبنيتها ومشاركتها، و`toolbar/`: البحث والفلاتر وطُرق العرض والعمليات.
- في المجلد الرئيسي تبقى المكوّنات التي تربط العروض معاً، مثل `TreeCanvas.tsx` و`TreeFullscreen.tsx`.

## شاشة الأشجار المتقدمة

ابدأ من `SystemTreeWorkspace.tsx` داخل `src/features/app-management/` لمعرفة كيف تُركَّب مساحة العمل. خيارات العقدة ومربعات الحوار في `SystemTreeDialogs.tsx`، والتنبيهات أسفل مساحة العمل في `SystemTreeFooter.tsx`. قرار المغادرة عند وجود تغييرات غير محفوظة في `useSystemTreeNavigation.ts`، وفحص توفر إصدار أحدث في `useSystemTreeRelease.ts`.

## مثال: لماذا تظهر عقدة عند البحث؟

حقل البحث في واجهة مساحة العمل يغيّر حالة البحث. يجمع `tree-search.ts` النصوص القابلة للبحث، ثم يحدد `tree-row-projections.ts` الأسطر التي ستظهر. في العرض الشجري تبقى أسلاف النتيجة ظاهرة حتى تعرف موقعها. هذه الخطوات لا تنقل أي عقدة ولا تغيّر علاقة الأب بالابن في البيانات المحفوظة.

## قبل رفع تعديل

- غيّر أصغر طبقة تحل المشكلة. تعديل لون زر لا يحتاج تغيير بيانات الشجرة، وتغيير قاعدة الحفظ لا يكفي أن يُطبّق في الواجهة فقط.
- نسّق الملف الذي عدّلته باستخدام Prettier المثبّت بالمشروع: `node node_modules/prettier/bin/prettier.cjs --write path/to/file.ts`. إعداد المشروع يحدد عرض السطر، والملفات المولّدة لها أدواتها الخاصة.
- افحص الأنواع بـ`node node_modules/typescript/bin/tsc --noEmit`، وشغّل الاختبارات بـ`node --experimental-strip-types --test --test-concurrency=4 tests/*.test.mjs`.
- إذا أضفت ملفاً للمصدر، حدّث فهرس شجرة الكود بـ`node scripts/generate-code-tree.mjs`. إذا غيّرت بيانات مخزّنة أو خطوات استعمال، حدّث المستند المناسب باللغات الثلاث.
