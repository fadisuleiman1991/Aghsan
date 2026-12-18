"use client";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import NameField from "../../../shared/ui/NameField";
import { useWorkspace } from "../../../workspace/context";

export default function ForgotDialog() {
  const { modal, accountAction, $tr, auth, setAuth, capabilities, busy } = useWorkspace();
  return (
    modal === "forgot" && (
      <form
        className="account-recovery-form"
        aria-busy={busy}
        onSubmit={(e) => {
          e.preventDefault();
          accountAction("forgotPassword");
        }}
      >
        <p className="action-hint">
          {$tr(
            capabilities.emailEnabled
              ? messages.enterYourAccountEmailToReceiveA
              : messages.passwordRecoveryManualInstructions,
          )}
        </p>
        <NameField
          label={$tr(messages.emailAddress)}
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          dir="ltr"
          maxLength={254}
          value={auth.email}
          onChange={(e) => setAuth({ ...auth, email: e.target.value })}
        />
        <div className="account-recovery-actions">
          <ActionButton type="submit" className="button primary" disabled={busy}>
            {$tr(busy ? messages.working : messages.requestPasswordRecovery)}
          </ActionButton>
        </div>
      </form>
    )
  );
}
