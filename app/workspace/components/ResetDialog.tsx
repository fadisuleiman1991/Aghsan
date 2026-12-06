"use client";
import { messages } from "../../translations";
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
            setNotice(messages.passwordResetLogInAgain);
          });
        }}
      >
        <p>{$tr(messages.allPreviousSessionsForThisAccountWill)}</p>
        <label>
          {$tr(messages.newPassword)}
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
