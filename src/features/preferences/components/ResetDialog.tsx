"use client";
import { messages } from "../../../shared/i18n/translations";
import RequiredMark from "../../../shared/ui/RequiredMark";
import PasswordInput from "../../../shared/ui/PasswordInput";
import { api } from "../../../infrastructure/browser/workspace-api";
import { useWorkspace } from "../../../workspace/context";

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
            setNotice(messages.passwordResetLogInAgain);
          });
        }}
      >
        <p>{$tr(messages.allPreviousSessionsForThisAccountWill)}</p>
        <label>
          <span>{$tr(messages.newPassword)}<RequiredMark /></span>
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
          {$tr(messages.setNewPassword)}
        </button>
      </form>
    )
  );
}
