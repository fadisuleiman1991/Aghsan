"use client";
import PasswordInput from "../../password-input";
import { api } from "../api";
import { useWorkspace } from "../context";

export default function ResetDialog() {
  const {
    modal,
    run,
    recoveryToken,
    auth,
    setRecoveryToken,
    setAuth,
    setModal,
    workspace,
    setNotice,
    $tr,
    busy,
  } = useWorkspace();
  return (
    modal === "reset" && (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api("/api/account", {
              action: "reset",
              token: recoveryToken,
              password: auth.newPassword,
            });
            setRecoveryToken("");
            setAuth({ ...auth, newPassword: "" });
            setModal("auth");
            await workspace();
            setNotice($tr("تم تعيين كلمة المرور. سجّل الدخول من جديد."));
          });
        }}
      >
        <p>{$tr("سيتم تسجيل خروج جميع الجلسات السابقة لحسابك.")}</p>
        <label>
          {$tr("كلمة المرور الجديدة")}
          <PasswordInput
            value={auth.newPassword}
            onChange={(e) => setAuth({ ...auth, newPassword: e.target.value })}
            minLength={12}
            maxLength={128}
            required
            autoComplete="new-password"
          />
        </label>
        <button className="button primary full" disabled={busy}>
          {$tr("اعتماد كلمة المرور الجديدة")}
        </button>
      </form>
    )
  );
}
