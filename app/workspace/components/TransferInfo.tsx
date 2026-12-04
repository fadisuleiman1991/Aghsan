"use client";
import Dialog from "./ui/Dialog";
import { useRef } from "react";
import { Info } from "lucide-react";
import { useWorkspace } from "../context";
export default function TransferInfo({ kind }: { kind: "import" | "export" }) {
  const { importWarnings, $tr } = useWorkspace();
  const dialog = useRef<HTMLDialogElement>(null);

  const title =
    kind === "import" ? $tr("معلومات الاستيراد") : $tr("معلومات التصدير");
  const text =
    kind === "import"
      ? [
          $tr(
            "الاستيراد العام ينشئ شجرة خاصة جديدة. الاستيراد من عمليات الشجرة يُدرج العقد في الشجرة الحالية تحت الأصل وبالموضع المختارين، دون استبدال بياناتها.",
          ),
          $tr(
            "الإدراج في شجرة حالية قابل للتراجع؛ اضغط حفظ لاعتماد التغييرات. تبقى الأصناف قبل العناصر، ولا يُسمح بصنف تحت عنصر. تعريفات الخصائص المتوافقة تُدمج؛ التعارض يحتاج معالجة قبل الإدراج.",
          ),
          $tr(
            "تلقائي يكتشف الصيغة من اسم الملف أو نوعه. الصيغ المدعومة: JSON، YAML، TXT، DOCX، XLSX، PDF، JPG، PNG، WebP.",
          ),
          $tr(
            "طابق حقول الاسم والأصل والخصائص ثم حدّث المعاينة. للنص استخدم نفس قالب التصدير والمسافات البادئة، وتنتهي الأصناف بنقطتين وتبدأ العناصر بشرطة. الخصائص غير المصدرة لا يمكن استعادتها، وقراءة PDF والصور تقديرية.",
          ),
        ]
      : [
          $tr(
            "اختر خصائص العقدة واكتب الفواصل بينها في التعبير. الأصناف تتحول إلى عناوين حسب عمقها، والعناصر إلى قوائم. لون العناوين الافتراضي هو لون تنسيق Word ويمكن تخصيصه.",
          ),
          $tr(
            "الفهرس في صفحات منفصلة وبنفس عدد أعمدة المحتوى. تُرقّم صفحاته إذا فعّلت ترقيم الصفحات. قد يطلب Word تحديث الفهرس عند فتح الملف.",
          ),
          $tr(
            "PDF يستخدم نافذة الطباعة؛ دعمه لترقيم الصفحات يعتمد على المتصفح. Excel يحفظ بنية مخفية للاستيراد ويمكن إخراجه سادة أو ملوّناً.",
          ),
          $tr(
            "JSON وYAML يتيحان اختيار الخصائص؛ التصدير الجزئي ليس نسخة احتياطية كاملة. الصور روابط افتراضياً، أو PNG مضمنة عند اختيار الأيقونات. TXT نصي، فيظهر فيه رابط أو رمز للصورة وتبقى كل عقدة بسطر واحد.",
          ),
        ];
  return (
    <>
      <button
        type="button"
        className="icon-button transfer-info-button"
        aria-label={title}
        title={title}
        onClick={() => dialog.current?.showModal()}
      >
        <Info size={18} />
      </button>
      <Dialog
        ref={dialog}
        className="transfer-info-dialog"
        aria-label={title}
        title={title}
      >
        {text.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {kind === "import" &&
          importWarnings?.map((w) => (
            <p className="import-warning" key={w}>
              {$tr(w)}
            </p>
          ))}
      </Dialog>
    </>
  );
}
