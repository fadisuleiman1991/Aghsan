"use client";
import { useEffect, useState } from "react";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import RequiredMark from "../../../shared/ui/RequiredMark";
import PasswordInput from "../../../shared/ui/PasswordInput";
import { api } from "../../../infrastructure/browser/workspace-api";
import { useWorkspace } from "../../../workspace/context";

type ResetStatus = "checking" | "valid" | "invalid" | "unavailable";
const invalidLink = (error: unknown) =>
  error instanceof Error && [messages.invalidLink, messages.theLinkHasExpiredOrWasAlready].includes(error.message);

export default function ResetDialog() {
  const {
    modal, run, recoveryToken, setRecoveryToken, setAuth, setAuthMode,
    setModal, workspace, setNotice, $tr, busy,
  } = useWorkspace();
  // Password entries belong only to this dialog. Never carry a password typed
  // here across to a registration, sign-in or another recovery link.
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [checked, setChecked] = useState<{ token: string; status: ResetStatus; error?: string } | null>(null);
  const status = checked?.token === recoveryToken ? checked.status : "checking";

  useEffect(() => {
    setPassword("");
    setConfirmation("");
    setMismatch(false);
    if (modal !== "reset") {
      setChecked(null);
      return;
    }
    const token = recoveryToken;
    if (!/^[a-f0-9]{64}$/.test(token)) {
      setChecked({ token, status: "invalid" });
      return;
    }
    const controller = new AbortController();
    setChecked({ token, status: "checking" });
    api("/api/account", { action: "checkReset", token }, "POST", controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setChecked({ token, status: "valid" });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setChecked({
          token,
          status: invalidLink(error) ? "invalid" : "unavailable",
          error: error instanceof Error ? error.message : messages.couldNotCompleteTheOperation,
        });
      });
    return () => controller.abort();
  }, [modal, recoveryToken, attempt]);

  if (modal !== "reset") return null;
  if (status === "checking") return <p role="status">{$tr(messages.checkingResetLink)}</p>;
  if (status === "invalid") return <div className="account-recovery-form">
    <p role="alert">{$tr(messages.theLinkHasExpiredOrWasAlready)}</p>
    <div className="account-recovery-actions">
      <ActionButton type="button" className="button primary" onClick={() => {
        setRecoveryToken("");
        setAuthMode("login");
        setModal("forgot");
      }}>{$tr(messages.requestPasswordRecovery)}</ActionButton>
    </div>
  </div>;
  if (status === "unavailable") return <div className="account-recovery-form">
    <p role="alert">{$tr(checked?.error || messages.couldNotCompleteTheOperation)}</p>
    <ActionButton type="button" onClick={() => setAttempt((n) => n + 1)}>{$tr(messages.retryResetLink)}</ActionButton>
  </div>;

  return (
    <form
      className="account-recovery-form"
      aria-busy={busy}
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        if (password !== confirmation) { setMismatch(true); return; }
        run(async () => {
          try {
            // The check above is only a preview. The server independently
            // claims a still-valid token and revokes sessions atomically.
            await api("/api/account", { action: "reset", token: recoveryToken, password });
          } catch (error) {
            if (invalidLink(error)) {
              setPassword(""); setConfirmation("");
              setChecked({ token: recoveryToken, status: "invalid" });
              return;
            }
            throw error;
          }
          setPassword(""); setConfirmation(""); setRecoveryToken("");
          setAuth({ displayName: "", email: "", password: "", currentPassword: "", newPassword: "" });
          setAuthMode("login");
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
          value={password}
          onChange={(e) => { setPassword(e.target.value); setMismatch(false); }}
          minLength={12}
          maxLength={128}
          required
          autoComplete="new-password"
        />
        <small className="action-hint">{$tr(messages.passwordLength)}</small>
      </label>
      <label>
        <span>{$tr(messages.confirmNewPassword)}<RequiredMark /></span>
        <PasswordInput
          value={confirmation}
          onChange={(e) => { setConfirmation(e.target.value); setMismatch(false); }}
          minLength={12}
          maxLength={128}
          required
          autoComplete="new-password"
        />
      </label>
      {mismatch && <p role="alert" className="form-error">{$tr(messages.resetPasswordsMismatch)}</p>}
      <div className="account-recovery-actions">
        <ActionButton type="submit" className="button primary" disabled={busy}>
          {$tr(busy ? messages.working : messages.setNewPassword)}
        </ActionButton>
      </div>
    </form>
  );
}
