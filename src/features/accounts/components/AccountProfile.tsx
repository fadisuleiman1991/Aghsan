"use client";
import { useState, type FormEvent } from "react";
import { useWorkspace } from "../../../workspace/context";
import { messages } from "../../../shared/i18n/translations";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { useSavedState, useSettings } from "../../preferences/settings-store";
import {
  type DisplayProfile,
  displayProfileKey,
  emptyDisplayProfile,
  maxDisplayNameLength,
  normalizeDisplayProfile,
} from "../display-profile";

export default function AccountProfile() {
  const { modal, user, $tr, busy, setNotice } = useWorkspace();
  const settings = useSettings();
  const [stored, save] = useSavedState(displayProfileKey, emptyDisplayProfile);
  if (modal !== "account" || !user) return null;
  const ready = settings.ready && settings.owner === user.id;
  return (
    <>
      {settings.owner === user.id && settings.error && (
        <p className="form-error" role="alert">{$tr(settings.error)}</p>
      )}
      <ProfileFields key={user.id + JSON.stringify(ready ? stored : emptyDisplayProfile)}
        profile={ready ? stored : emptyDisplayProfile}
        disabled={!ready || busy}
        onSave={(value) => {
          save(value);
          setNotice(messages.accountDisplayNameUpdated);
        }}
        translate={$tr}
      />
    </>
  );
}

function ProfileFields({ profile, disabled, onSave, translate }: {
  profile: DisplayProfile;
  disabled: boolean;
  onSave: (value: DisplayProfile) => void;
  translate: (message: string) => string;
}) {
  const [draft, setDraft] = useState(profile);
  const [invalid, setInvalid] = useState(false);
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (disabled) return;
    const value = normalizeDisplayProfile(draft);
    setInvalid(!value);
    if (value) onSave(value);
  }
  return (
    <form onSubmit={handleSubmit}>
      <label>
        <span>{translate(messages.accountDisplayName)}<RequiredMark /></span>
        <input required autoComplete="name"
          maxLength={maxDisplayNameLength}
          value={draft.primaryName}
          disabled={disabled}
          onChange={(e) => setDraft({ ...draft, primaryName: e.target.value })}
        />
      </label>
      <label className="check-label settings-field-label">
        <input type="checkbox" checked={draft.followLanguage} disabled={disabled}
          onChange={(e) => setDraft({ ...draft, followLanguage: e.target.checked })}
        />
        {translate(messages.accountNameFollowsLanguage)}
      </label>
      {draft.followLanguage && (
        <label>
          <span>{translate(messages.accountNameArabic)}<RequiredMark /></span>
          <input required autoComplete="off" dir="rtl"
            maxLength={maxDisplayNameLength}
            value={draft.arabicName}
            disabled={disabled}
            onChange={(e) => setDraft({ ...draft, arabicName: e.target.value })}
          />
        </label>
      )}
      {invalid && <p className="form-error" role="alert">{translate(messages.enterDisplayName)}</p>}
      <button className="button primary full" disabled={disabled}>{translate(messages.saveChanges)}</button>
    </form>
  );
}
