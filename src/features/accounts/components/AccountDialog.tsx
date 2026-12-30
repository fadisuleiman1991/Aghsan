"use client";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import { Mail, Cloud } from "lucide-react";
import ProfileCommunitySettings from "./ProfileCommunitySettings";
import ExternalIdentityActions from "./ExternalIdentityActions";
import AccountProfile from "./AccountProfile";
import AccountSafetySettings from "./AccountSafetySettings";
import { useWorkspace } from "../../../workspace/context";

export default function AccountDialog() {
  const { modal, user, $tr, busy, accountAction, capabilities, openChildModal, setAuth, auth } =
    useWorkspace();
  return (
    modal === "account" &&
    user && (
      <div>
        <AccountProfile />
        <ProfileCommunitySettings key={user.id} />
        <hr className="account-settings-divider" />
        <p>
          <bdi>{user.email}</bdi>
        </p>
        <p>{user.email_verified ? $tr(messages.emailVerified) : $tr(messages.emailNotVerified)}</p>
        <ActionButton
          className="button full"
          disabled={busy || !!user.email_verified}
          onClick={() => accountAction("sendVerification")}
        >
          <Mail size={17} />
          {$tr(messages.sendEmailVerificationLink)}
        </ActionButton>
        {!capabilities.emailEnabled && (
          <p className="service-note">{$tr(messages.emailDeliveryIsWaitingForAProvider)}</p>
        )}
        <button className="button full" onClick={() => openChildModal("password")}>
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
        <ExternalIdentityActions mode="link" />
        {user.role==="admin"&&!user.must_change&&<ActionButton className="button full" onClick={()=>openChildModal("googleSources")}><Cloud size={17}/>{$tr(messages.googleSources)}</ActionButton>}
        <AccountSafetySettings />
        <footer className="account-legal-links">
          <a className="text-button" href="/privacy">
            {$tr(messages.privacyPolicy)}
          </a>
          <a className="text-button" href="/terms">
            {$tr(messages.termsOfUse)}
          </a>
          <a className="text-button" href="/delete-account">
            {$tr(messages.requestAccountDeletion)}
          </a>
        </footer>
      </div>
    )
  );
}
