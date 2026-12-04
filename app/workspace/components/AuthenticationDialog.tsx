"use client";
import PasswordInput from "../../password-input";
import { useWorkspace } from "../context";

export default function AuthenticationDialog() {
  const {
    $tr,
    user,
    busy,
    modal,
    openChildModal,
    auth,
    setAuth,
    authMode,
    setAuthMode,
    authenticate,
  } = useWorkspace();
  return (
    (modal === "auth" || modal === "password") && (
      <form onSubmit={authenticate}>
        {modal === "password" ? (
          <>
            {user?.must_change ? (
              <p>
                {$tr(
                  "كلمة المرور الحالية مؤقتة. اختر كلمة جديدة لتفعيل إدارة أشجارك.",
                )}
              </p>
            ) : (
              <p>{$tr("استخدم كلمة مرور مختلفة عن بقية حساباتك.")}</p>
            )}
            <label>
              {$tr("كلمة المرور الحالية")}
              <PasswordInput
                autoComplete="current-password"
                required
                value={auth.currentPassword}
                onChange={(e) =>
                  setAuth({ ...auth, currentPassword: e.target.value })
                }
              />
            </label>
            <label>
              {$tr("كلمة المرور الجديدة")}
              <PasswordInput
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
                value={auth.newPassword}
                onChange={(e) =>
                  setAuth({ ...auth, newPassword: e.target.value })
                }
              />
            </label>
          </>
        ) : (
          <>
            <label>
              {$tr("البريد الإلكتروني")}
              <input
                type="email"
                autoComplete="username"
                required
                value={auth.email}
                onChange={(e) => setAuth({ ...auth, email: e.target.value })}
              />
            </label>
            <label>
              {$tr("كلمة المرور")}
              <PasswordInput
                autoComplete={
                  authMode === "login" ? "current-password" : "new-password"
                }
                minLength={12}
                maxLength={128}
                required
                value={auth.password}
                onChange={(e) => setAuth({ ...auth, password: e.target.value })}
              />
            </label>
            <small>{$tr("12 حرفًا على الأقل.")}</small>
          </>
        )}
        <button className="button primary full" disabled={busy}>
          {busy
            ? $tr("جارٍ التنفيذ\u2026")
            : modal === "password"
              ? $tr("حفظ كلمة المرور")
              : authMode === "login"
                ? $tr("دخول")
                : $tr("إنشاء حساب")}
        </button>
        {modal === "auth" && authMode === "login" && (
          <button
            type="button"
            className="text-button full"
            onClick={() => openChildModal("forgot")}
          >
            {$tr("نسيت كلمة المرور؟")}
          </button>
        )}
        {modal === "auth" && (
          <button
            type="button"
            className="text-button full"
            onClick={() =>
              setAuthMode((m) => (m === "login" ? "register" : "login"))
            }
          >
            {authMode === "login"
              ? $tr("ليس لديك حساب؟ أنشئ حسابًا")
              : $tr("لديك حساب؟ تسجيل الدخول")}
          </button>
        )}
      </form>
    )
  );
}
