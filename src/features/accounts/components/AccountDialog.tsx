"use client";
import { messages } from "../../../shared/i18n/translations";
import PreferenceActions from "../../preferences/components/PreferenceActions";
import ActionButton from "../../../shared/ui/ActionButton";
import { Mail } from "lucide-react";
import { useAccountsState } from "../../../workspace/context";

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
  } = useAccountsState();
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
            ? $tr(messages.emailVerified)
            : $tr(messages.emailNotVerified)}
        </p>
        <ActionButton
          className="button full"
          disabled={busy || !!user.email_verified}
          onClick={() => accountAction("sendVerification")}
        >
          <Mail size={17} />
          {$tr(messages.sendEmailVerificationLink)}
        </ActionButton>
        {!capabilities.emailEnabled && (
          <p className="service-note">
            {$tr(messages.emailDeliveryIsWaitingForAProvider)}
          </p>
        )}
        <button
          className="button full"
          onClick={() => openChildModal("password")}
        >
          {$tr(messages.changePassword)}
        </button>
        <button
          className="text-button full"
          onClick={() => {
            setAuth({ ...auth, email: user.email });
            openChildModal("forgot");
          }}
        >
          {$tr(messages.requestAPasswordReset)}
        </button>
        <a
          className="text-button full"
          style={{ display: "block", paddingBlock: 10 }}
          href="/privacy"
        >
          {$tr(messages.privacyPolicy)}
        </a>
        <a
          className="text-button full"
          style={{ display: "block", paddingBlock: 10 }}
          href="/delete-account"
        >
          {$tr(messages.requestAccountDeletion)}
        </a>
      </div>
    )
  );
}
