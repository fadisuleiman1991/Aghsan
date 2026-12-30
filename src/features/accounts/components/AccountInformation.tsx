"use client";
import { ContextHelpButton } from "../../../workspace/components/DialogHelp";
import { messages as m } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";
import { useSettings } from "../../preferences/settings-store";

/** Account guidance belongs beside its title, not between editable fields. */
export function AccountInformation() {
  const { $tr, user, busy } = useWorkspace();
  const { isolated } = useSettings();
  if (!user || user.must_change || isolated) return null;
  return <ContextHelpButton topic="account" label={$tr(m.accountSettingsInformation)} disabled={busy}>
    <div className="export-info-sections">
      <section>
        <h3>{$tr(m.systemProfilePhoto)}</h3>
        <p>{$tr(m.accountPhotoSaveHelp)}</p>
      </section>
      <section>
        <h3>{$tr(m.accountUsername)}</h3>
        <p>{$tr(m.accountUsernameHelp)}</p>
      </section>
      <section>
        <h3>{$tr(m.communityDiscoverable)}</h3>
        <p>{$tr(m.communityVisibilityHelp)}</p>
      </section>
      <section>
        <h3>{$tr(m.communityTitle)}</h3>
        <p>{$tr(m.communityPrivateLink)}</p>
      </section>
    </div>
  </ContextHelpButton>;
}

export function CommunityInformation() {
  const { $tr, user, busy } = useWorkspace();
  if (!user || user.must_change) return null;
  return <ContextHelpButton topic="community" label={$tr(m.communityInformation)} disabled={busy}>
    <p>{$tr(m.communityPrivateLink)}</p>
  </ContextHelpButton>;
}
