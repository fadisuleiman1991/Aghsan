"use client";
import { useRef, useState } from "react";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { Download, FileUp, Languages, Trash2 } from "lucide-react";
import { usePreferences } from "../preferences";
import type { LanguagePack } from "../language-packs";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";
import {
  languagePackTemplate,
  readLanguagePackFile,
} from "../language-pack-file";
import ActionButton from "../../../shared/ui/ActionButton";
import Dialog from "../../../shared/ui/Dialog";
import SettingsField from "./SettingsField";
import LanguageSelect from "./LanguageSelect";

type PendingAction = { code: string };

export default function LanguagePacksDialog({
  onClose,
  canManagePacks,
}: {
  onClose: () => void;
  canManagePacks: boolean;
}) {
  const { $tr, busy: workspaceBusy } = useWorkspace();
  const {
    activeLanguage,
    languagePacks,
    setActiveLanguage,
    installLanguagePack,
    removeLanguagePack,
  } = usePreferences();
  const [file, setFile] = useState<File | null>(null);
  const [replacement, setReplacement] = useState<LanguagePack | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<PendingAction | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  async function doAction(
    action: () => Promise<void | false>,
    success: string,
  ) {
    if (busy || workspaceBusy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if ((await action()) === false) return;
      setConfirmation(null);
      setNotice(success);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : messages.languagePackFailed,
      );
    } finally {
      setBusy(false);
    }
  }

  async function install(pack: LanguagePack) {
    await installLanguagePack(pack);
    setReplacement(null);
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  function downloadTemplate() {
    const data = JSON.stringify(languagePackTemplate(), null, 2) + "\n";
    const url = URL.createObjectURL(
      new Blob([data], { type: "application/json" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "aghsan-language-pack.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 20_000);
  }

  return (
    <Dialog
      open
      className={canManagePacks ? "modal wide" : "modal"}
      title={$tr(messages.languageSettings)}
      busy={busy || workspaceBusy}
      onCloseRequest={onClose}
    >
      <SettingsField icon={Languages} label={$tr(messages.interfaceLanguage)}>
        <LanguageSelect
          label={$tr(messages.interfaceLanguage)}
          canManagePacks={canManagePacks}
          disabled={busy || workspaceBusy}
        />
      </SettingsField>
      {canManagePacks && (
        <section className="language-pack-settings">
          <h3>{$tr(messages.manageLanguagePacks)}</h3>
          <p className="muted">{$tr(messages.languagePackPrivate)}</p>
          {error && (
            <p className="form-error" role="alert">
              {$tr(error)}
            </p>
          )}
          {notice && <p role="status">{$tr(notice)}</p>}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!file || replacement) return;
              void doAction(async () => {
                const pack = await readLanguagePackFile(file);
                if (
                  languagePacks.some((current) => current.code === pack.code)
                ) {
                  setReplacement(pack);
                  return false;
                }
                await install(pack);
              }, messages.languagePackInstalled);
            }}
          >
            <label>
              <span>{$tr(messages.languagePackChoose)}<RequiredMark /></span>
              <input
                ref={fileInput}
                type="file"
                aria-required="true"
                accept=".json,application/json"
                onChange={(event) => {
                  setReplacement(null);
                  setFile(event.target.files?.[0] ?? null);
                }}
                disabled={busy || workspaceBusy}
              />
            </label>
            <div className="export-actions">
              <ActionButton
                type="submit"
                className="button primary"
                disabled={!file || !!replacement || busy || workspaceBusy}
              >
                <FileUp size={16} aria-hidden="true" />
                {$tr(messages.languagePackInstall)}
              </ActionButton>
              <ActionButton
                className="button"
                disabled={busy}
                onClick={downloadTemplate}
              >
                <Download size={16} aria-hidden="true" />
                {$tr(messages.languagePackTemplate)}
              </ActionButton>
            </div>
            <p className="muted">
              {$tr(messages.languagePackTemplateHelp, "{0}")}
            </p>
            {replacement && (
              <div className="language-pack-confirmation">
                <p>{$tr(messages.languagePackReplaceConfirm)}</p>
                <div className="export-actions">
                  <ActionButton
                    className="button primary"
                    disabled={busy || workspaceBusy}
                    onClick={() => {
                      const previous = languagePacks.find(
                        (pack) => pack.code === replacement.code,
                      );
                      void doAction(
                        () =>
                          install({
                            ...replacement,
                            ...(previous?.data
                              ? {
                                  data: {
                                    ...previous.data,
                                    ...replacement.data,
                                  },
                                }
                              : {}),
                          }),
                        messages.languagePackInstalled,
                      );
                    }}
                  >
                    <FileUp size={16} aria-hidden="true" />
                    {$tr(messages.languagePackReplace)}
                  </ActionButton>
                  <button
                    type="button"
                    className="button"
                    disabled={busy}
                    onClick={() => setReplacement(null)}
                  >
                    {$tr(messages.cancel)}
                  </button>
                </div>
              </div>
            )}
          </form>
          {languagePacks.length ? (
            <div className="language-pack-list">
              {languagePacks.map((pack) => (
                <section key={pack.code} className="language-pack-entry">
                  <h3>
                    <bdi lang={pack.code} dir={pack.direction}>
                      {pack.name}
                    </bdi>{" "}
                    <small className="muted">
                      <bdi>{pack.code}</bdi>
                    </small>
                  </h3>
                  <div className="export-actions">
                    <ActionButton
                      className="button"
                      disabled={
                        activeLanguage === pack.code || busy || workspaceBusy
                      }
                      onClick={() => setActiveLanguage(pack.code)}
                    >
                      <Languages size={16} aria-hidden="true" />
                      {$tr(
                        activeLanguage === pack.code
                          ? messages.languagePackInUse
                          : messages.languagePackUse,
                      )}
                    </ActionButton>
                    <ActionButton
                      className="button danger"
                      disabled={busy || workspaceBusy}
                      onClick={() =>
                        setConfirmation({ code: pack.code })
                      }
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      {$tr(messages.languagePackRemove)}
                    </ActionButton>
                  </div>
                  {confirmation?.code === pack.code && (
                    <div className="language-pack-confirmation">
                      <p>{$tr(messages.languagePackRemoveConfirm)}</p>
                      <div className="export-actions">
                        <ActionButton className="button danger" disabled={busy || workspaceBusy}
                          onClick={() => void doAction(() => removeLanguagePack(pack.code), messages.languagePackRemoved)}>
                          <Trash2 size={16} aria-hidden="true" />
                          {$tr(messages.languagePackRemove)}
                        </ActionButton>
                        <button type="button" className="button" disabled={busy} onClick={() => setConfirmation(null)}>
                          {$tr(messages.cancel)}
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              ))}
            </div>
          ) : (
            <p className="muted">{$tr(messages.languagePackNone)}</p>
          )}
        </section>
      )}
    </Dialog>
  );
}
