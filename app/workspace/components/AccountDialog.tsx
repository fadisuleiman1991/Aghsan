"use client";
import PreferenceActions from "./PreferenceActions";
import ActionButton from "./ui/ActionButton";
import { Mail } from "lucide-react";
import { useWorkspace } from "../context";

export default function AccountDialog() {
  const {
    modal,
    user,
    $tr,
    busy,
    accountAction,
    capabilities,
    openChildModal,
    setAuth,
    auth,
  } = useWorkspace();
  return (
    modal === "account" &&
    user && (
      <div>
        <PreferenceActions />
        <p>
          <bdi>{user.email}</bdi>
        </p>
        <p>
          {user.email_verified
            ? $tr("البريد الإلكتروني مؤكّد")
            : $tr("البريد الإلكتروني غير مؤكّد")}
        </p>
        <ActionButton
          className="button full"
          disabled={busy || !!user.email_verified}
          onClick={() => accountAction("sendVerification")}
        >
          <Mail size={17} />
          {$tr("إرسال رابط تأكيد البريد")}
        </ActionButton>
        {!capabilities.emailEnabled && (
          <p className="service-note">
            {$tr("إرسال البريد ينتظر ربط مزوّد الخدمة.")}
          </p>
        )}
        <button
          className="button full"
          onClick={() => openChildModal("password")}
        >
          {$tr("تغيير كلمة المرور")}
        </button>
        <button
          className="text-button full"
          onClick={() => {
            setAuth({ ...auth, email: user.email });
            openChildModal("forgot");
          }}
        >
          {$tr("طلب إعادة تعيين كلمة المرور")}
        </button>
        <a
          className="text-button full"
          style={{ display: "block", paddingBlock: 10 }}
          href="/privacy"
        >
          {$tr("سياسة الخصوصية")}
        </a>
        <a
          className="text-button full"
          style={{ display: "block", paddingBlock: 10 }}
          href="/delete-account"
        >
          {$tr("طلب حذف الحساب والبيانات")}
        </a>
      </div>
    )
  );
}
