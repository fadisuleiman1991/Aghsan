"use client";
import { useWorkspace } from "../context";

export default function ForgotDialog() {
  const { modal, accountAction, $tr, auth, setAuth, capabilities, busy } =
    useWorkspace();
  return (
    modal === "forgot" && (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          accountAction("forgotPassword");
        }}
      >
        <p>{$tr("أدخل بريد حسابك لإرسال رابط آمن صالح لمدة 30 دقيقة.")}</p>
        <label>
          {$tr("البريد الإلكتروني")}
          <input
            type="email"
            value={auth.email}
            onChange={(e) => setAuth({ ...auth, email: e.target.value })}
            required
          />
        </label>
        {!capabilities.emailEnabled && (
          <p className="service-note">
            {$tr("إرسال البريد ينتظر ربط مزوّد الخدمة.")}
          </p>
        )}
        <button className="button primary full" disabled={busy}>
          {$tr("إرسال رابط الاستعادة")}
        </button>
      </form>
    )
  );
}
