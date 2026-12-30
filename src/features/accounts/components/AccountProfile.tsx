"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useWorkspace } from "../../../workspace/context";
import { messages } from "../../../shared/i18n/translations";
import { Camera, UserRound, X } from "lucide-react";
import { communityApi, communityPhotoUrl, compressProfilePhoto } from "../community-browser";
import { communityText } from "../../../shared/i18n/community-copy";
import {usernameCandidate,usernameMaxLength} from "../../../shared/accounts/username";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { useSavedState, useSettings } from "../../preferences/settings-store";
import {
  type DisplayProfile,
  displayProfileKey,
  emptyDisplayProfile,
  maxDisplayNameLength,
  normalizeDisplayProfile,
} from "../../../shared/accounts/display-profile";

export default function AccountProfile() {
  const { modal, user, $tr, busy, setNotice, language } = useWorkspace();
  const settings = useSettings();
  const [stored, save] = useSavedState(displayProfileKey, emptyDisplayProfile);
  if (modal !== "account" || !user) return null;
  const ready = settings.ready && settings.owner === user.id;
  return (
    <>
      {settings.owner === user.id && settings.error && (
        <p className="form-error" role="alert">
          {$tr(settings.error)}
        </p>
      )}
      <ProfileFields
        key={user.id + JSON.stringify(ready ? stored : emptyDisplayProfile)}
        profile={ready ? stored : emptyDisplayProfile}
        disabled={!ready || busy}
        photoUserId={user.must_change || settings.isolated ? undefined : user.id}
        language={language}
        onSave={(value, remoteSaved) => {
          if (remoteSaved) settings.adoptSaved(user.id, displayProfileKey, value);
          else if (JSON.stringify(value) !== JSON.stringify(stored)) save(value);
          setNotice(messages.accountProfileSaved);
        }}
        translate={$tr}
      />
    </>
  );
}

function ProfileFields({
  profile,
  disabled,
  onSave,
  translate,
  photoUserId,
  language,
}: {
  profile: DisplayProfile;
  photoUserId?: string;
  language: string;
  disabled: boolean;
  onSave: (value: DisplayProfile, remoteSaved: boolean) => void;
  translate: (message: string) => string;
}) {
  const [draft, setDraft] = useState(profile);
  const [storedUsername,setStoredUsername]=useState<string|null>(null);
  const [usernameDraft,setUsernameDraft]=useState<string>();
  const [invalid, setInvalid] = useState(false);
  const [storedPhoto, setStoredPhoto] = useState<boolean | null>(null);
  const [storedVisibility, setStoredVisibility] = useState<boolean | null>(null);
  const [visibilityDraft, setVisibilityDraft] = useState<boolean>();
  const [photoDraft, setPhotoDraft] = useState<string | null | undefined>();
  const [revision, setRevision] = useState(0);
  const [working, setWorking] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  useEffect(() => {
    let current = true;
    if (photoUserId)
      void communityApi(language)
        .then((result) => {
          if (current) {
            setStoredPhoto(!!result.photo);
            setStoredVisibility(!!result.visible);
            setStoredUsername(result.username??"");
          }
        })
        .catch(() => {
          if (current) setPhotoError(communityText("error", language));
        });
    return () => {
      current = false;
    };
  }, [photoUserId, language]);
  async function choosePhoto(file: File) {
    if (pending.current) return;
    pending.current = true;
    setWorking(true);
    setPhotoError("");
    try {
      setPhotoDraft(await compressProfilePhoto(file));
    } catch {
      setPhotoError(communityText("photoError", language));
    } finally {
      pending.current = false;
      setWorking(false);
    }
  }
  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (disabled || pending.current) return;
    const value = normalizeDisplayProfile(draft);
    setInvalid(!value);
    if (!value) return;
    if(usernameDraft!==undefined){
      const candidate=usernameCandidate(usernameDraft);
      if(!candidate.ok){setPhotoError(translate(candidate.reason==="invalid"?messages.accountUsernameInvalid:messages.accountUsernameUnavailable));return;}
    }
    if (photoUserId) {
      pending.current = true;
      setWorking(true);
      setPhotoError("");
      try {
        const result = await communityApi(
          language,
          {},
          {
            action: "profile",
            owner: photoUserId,
            profile: value,
            ...(usernameDraft!==undefined?{username:usernameDraft}:{}),
            base64: photoDraft,
            enabled: visibilityDraft,
          },
        );
        if (photoDraft !== undefined) {
          setStoredPhoto(!!photoDraft);
          setPhotoDraft(undefined);
          setRevision(Date.now());
          window.dispatchEvent(new Event("aghsan-profile-photo"));
        }
        if (visibilityDraft !== undefined) {
          setStoredVisibility(visibilityDraft);
          setVisibilityDraft(undefined);
        }
        if(usernameDraft!==undefined){setStoredUsername(result.username??"");setUsernameDraft(undefined);}
        onSave(result.profile, true);
      } catch (issue) {
        setPhotoError(
          issue instanceof Error ? issue.message : communityText("photoError", language),
        );
        return;
      } finally {
        pending.current = false;
        setWorking(false);
      }
      return;
    }
    onSave(value, false);
  }
  const hasPhoto = photoDraft === undefined ? storedPhoto : !!photoDraft;
  const photoSrc = photoDraft
    ? `data:image/jpeg;base64,${photoDraft}`
    : photoUserId && storedPhoto
      ? communityPhotoUrl(photoUserId, revision)
      : "";
  return (
    <form onSubmit={handleSubmit}>
      {photoUserId && (
        <section className="account-profile-photo" aria-labelledby="account-photo-heading">
          <h3 id="account-photo-heading">{communityText("photo", language)}</h3>
          <div className="community-photo-tools">
            <span className="community-avatar" aria-hidden="true">
              {hasPhoto ? <img src={photoSrc} alt="" /> : <UserRound size={20} />}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              hidden
              tabIndex={-1}
              ref={input}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void choosePhoto(file);
              }}
            />
            <button
              type="button"
              className="button"
              disabled={disabled || working || storedPhoto === null}
              onClick={() => input.current?.click()}
            >
              <Camera size={16} aria-hidden="true" />
              {communityText("changePhoto", language)}
            </button>
            {hasPhoto && (
              <button
                type="button"
                className="button"
                disabled={disabled || working}
                onClick={() => {
                  setPhotoDraft(storedPhoto ? null : undefined);
                  setPhotoError("");
                }}
              >
                <X size={15} aria-hidden="true" />
                {communityText("removePhoto", language)}
              </button>
            )}
          </div>
          {photoDraft !== undefined && (
            <p className="muted" role="status">
              {translate(messages.accountPhotoPendingSave)}
            </p>
          )}
        </section>
      )}
      <label>
        <span>
          {translate(messages.accountDisplayName)}
          <RequiredMark />
        </span>
        <input
          required
          autoComplete="name"
          maxLength={maxDisplayNameLength}
          value={draft.primaryName}
          disabled={disabled || working}
          onChange={(e) => setDraft({ ...draft, primaryName: e.target.value })}
        />
      </label>
      {photoUserId && (
        <label>
          <span>{translate(messages.accountUsername)}</span>
          <input
            autoComplete="off"
            dir="ltr"
            maxLength={usernameMaxLength}
            value={usernameDraft??storedUsername??""}
            disabled={disabled||working||storedUsername===null}
            onChange={(event)=>setUsernameDraft(event.currentTarget.value===storedUsername?undefined:event.currentTarget.value)}
          />
        </label>
      )}
      <label className="check-label settings-field-label">
        <input
          type="checkbox"
          checked={draft.followLanguage}
          disabled={disabled || working}
          onChange={(e) => setDraft({ ...draft, followLanguage: e.target.checked })}
        />
        {translate(messages.accountNameFollowsLanguage)}
      </label>
      {draft.followLanguage && (
        <label>
          <span>
            {translate(messages.accountNameArabic)}
            <RequiredMark />
          </span>
          <input
            required
            autoComplete="off"
            dir="rtl"
            maxLength={maxDisplayNameLength}
            value={draft.arabicName}
            disabled={disabled || working}
            onChange={(e) => setDraft({ ...draft, arabicName: e.target.value })}
          />
        </label>
      )}
      {photoUserId && (
        <div className="community-profile">
          <label className="inline-preference-check">
            <input
              type="checkbox"
              checked={visibilityDraft ?? storedVisibility ?? false}
              disabled={disabled || working || storedVisibility === null}
              onChange={(event) => {
                const enabled = event.currentTarget.checked;
                setVisibilityDraft(enabled === storedVisibility ? undefined : enabled);
              }}
            />
            <span>{communityText("discoverable", language)}</span>
          </label>
        </div>
      )}
      {photoError && (
        <p className="form-error" role="alert">
          {photoError}
        </p>
      )}
      {invalid && (
        <p className="form-error" role="alert">
          {translate(messages.enterDisplayName)}
        </p>
      )}
      <button className="button primary full" disabled={disabled || working}>
        {translate(messages.saveChanges)}
      </button>
    </form>
  );
}
