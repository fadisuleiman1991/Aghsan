"use client";
import { messages } from "../../../shared/i18n/translations";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { useWorkspace } from "../../../workspace/context";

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
        <p>{$tr(messages.enterYourAccountEmailToReceiveA)}</p>
        <label>
          <span>{$tr(messages.emailAddress)}<RequiredMark /></span>
          <input
            type="email"
            value={auth.email}
            onChange={(e) => setAuth({ ...auth, email: e.target.value })}
            required
          />
        </label>
        {!capabilities.emailEnabled && (
          <p className="service-note">
            {$tr(messages.emailDeliveryIsWaitingForAProvider)}
          </p>
        )}
        <button className="button primary full" disabled={busy}>
          {$tr(messages.sendRecoveryLink)}
        </button>
      </form>
    )
  );
}
