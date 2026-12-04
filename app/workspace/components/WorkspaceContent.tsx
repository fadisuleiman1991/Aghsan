"use client";
import { GitBranch, LogIn, Plus } from "lucide-react";
import { baseTypes } from "../../lib/model";
import { useWorkspace } from "../context";
import Breadcrumb from "./Breadcrumb";
import TreeCanvas from "./TreeCanvas";
import TreeHeading from "./TreeHeading";
import WorkspaceFooter from "./WorkspaceFooter";
import WorkspaceToolbar from "./WorkspaceToolbar";

export default function WorkspaceContent() {
  const { $tr, user, tree, loading, setModal, typeName, protect } =
    useWorkspace();
  return loading ? (
    <div className="welcome">
      <GitBranch size={40} />
      <h1>{$tr("جارٍ تجهيز مساحة العمل\u2026")}</h1>
    </div>
  ) : !tree ? (
    <div className="welcome">
      <div className="welcome-symbol">
        <GitBranch size={62} />
      </div>
      <span className="eyebrow">{$tr("كل فكرة تبدأ بغصن")}</span>
      <h1>
        {$tr("امنح أفكارك")}
        <br />
        <em>{$tr("مساحة لتنمو.")}</em>
      </h1>
      <p>
        {$tr("نظّم المهام والمحتوى والخصائص والمعرفة في أشجار مترابطة.")}
        <br />
        {$tr("انتقل من الصورة الكبيرة إلى أدق التفاصيل.")}
      </p>
      <div className="inline welcome-actions">
        <button
          className="primary button"
          onClick={() => {
            if (protect()) setModal("tree");
          }}
        >
          <Plus size={18} />
          {$tr("أنشئ شجرتك الأولى")}
        </button>
        {!user && (
          <button className="button" onClick={() => setModal("auth")}>
            <LogIn size={18} />
            {$tr("تسجيل الدخول")}
          </button>
        )}
      </div>
      <div className="type-showcase">
        {baseTypes.map((t) => (
          <div key={t.id}>
            <span style={{ color: t.color, background: t.color + "15" }}>
              {t.icon}
            </span>
            <strong>{typeName(t)}</strong>
            <p>
              {
                (
                  {
                    tasks: $tr("حوّل الأهداف إلى خطوات"),
                    content: $tr("ضع كل عنصر في مكانه"),
                    properties: $tr("اكتشف تفاصيل الأشياء"),
                    knowledge: $tr("اربط فروع معرفتك"),
                  } as any
                )[t.id]
              }
            </p>
          </div>
        ))}
      </div>
    </div>
  ) : (
    <div className="tree-workspace">
      <TreeHeading />
      <WorkspaceToolbar />
      <Breadcrumb />
      <TreeCanvas />
      <WorkspaceFooter />
    </div>
  );
}
