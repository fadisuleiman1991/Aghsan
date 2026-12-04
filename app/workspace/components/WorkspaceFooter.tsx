"use client";
import { useWorkspace } from "../context";

export default function WorkspaceFooter() {
  const { owned, $tr, dirty, tree } = useWorkspace();
  if (!tree) return null;
  return (
    <div className="workspace-footer">
      <span>
        {owned
          ? $tr("التغييرات تُحفظ بزر الحفظ")
          : $tr("يمكنك حفظ نسخة خاصة من الأشجار المشتركة")}
      </span>
      <span>
        {dirty
          ? $tr("لديك تغييرات غير محفوظة")
          : $tr("النسخة المحفوظة ") + tree.version}
      </span>
    </div>
  );
}
