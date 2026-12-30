"use client";
import { messages } from "../../../shared/i18n/translations";
import ExternalIdentityActions from "./ExternalIdentityActions";
import RequiredMark from "../../../shared/ui/RequiredMark";
import PasswordInput from "../../../shared/ui/PasswordInput";
import { useWorkspace } from "../../../workspace/context";
import { maxDisplayNameLength } from "../../../shared/accounts/display-profile";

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
              <p>{$tr(messages.yourPasswordIsTemporaryChooseANew)}</p>
            ) : (
              <p>{$tr(messages.useAPasswordYouDoNotUse)}</p>
            )}
            <label>
              <span>
                {$tr(messages.currentPassword)}
                <RequiredMark />
              </span>
              <PasswordInput
                autoComplete="current-password"
                required
                value={auth.currentPassword}
                onChange={(e) => setAuth({ ...auth, currentPassword: e.target.value })}
              />
            </label>
            <label>
              <span>
                {$tr(messages.newPassword)}
                <RequiredMark />
              </span>
              <PasswordInput
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
                value={auth.newPassword}
                onChange={(e) => setAuth({ ...auth, newPassword: e.target.value })}
              />
            </label>
          </>
        ) : (
          <>
            {authMode === "register" && (
              <label>
                <span>
                  {$tr(messages.accountDisplayName)}
                  <RequiredMark />
                </span>
                <input
                  autoComplete="name"
                  maxLength={maxDisplayNameLength}
                  required
                  value={auth.displayName}
                  onChange={(e) => setAuth({ ...auth, displayName: e.target.value })}
                />
              </label>
            )}
            <label>
              <span>
                {$tr(messages.emailAddress)}
                <RequiredMark />
              </span>
              <input
                type="email"
                autoComplete="username"
                required
                value={auth.email}
                onChange={(e) => setAuth({ ...auth, email: e.target.value })}
              />
            </label>
            <label>
              <span>
                {$tr(messages.password)}
                <RequiredMark />
              </span>
              <PasswordInput
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                minLength={12}
                maxLength={128}
                required
                value={auth.password}
                onChange={(e) => setAuth({ ...auth, password: e.target.value })}
              />
            </label>
            <small className="action-hint">{$tr(messages.atLeast12Characters)}</small>
          </>
        )}
        <button className="button primary full" disabled={busy}>
          {busy
            ? $tr(messages.working)
            : modal === "password"
              ? $tr(messages.savePassword)
              : authMode === "login"
                ? $tr(messages.logIn2)
                : $tr(messages.createAccount)}
        </button>
        {modal === "auth" && authMode === "login" && (
          <button
            type="button"
            className="text-button full"
            onClick={() => openChildModal("forgot")}
          >
            {$tr(messages.forgotPassword)}
          </button>
        )}
        {modal === "auth" && (
          <button
            type="button"
            className="text-button full"
            onClick={() => setAuthMode((m) => (m === "login" ? "register" : "login"))}
          >
            {authMode === "login"
              ? $tr(messages.noAccountCreateOne)
              : $tr(messages.alreadyHaveAnAccountLogIn)}
          </button>
        )}
        {modal === "auth" && <ExternalIdentityActions mode={authMode === "register" ? "register" : "login"} />}
      </form>
    )
  );
}
