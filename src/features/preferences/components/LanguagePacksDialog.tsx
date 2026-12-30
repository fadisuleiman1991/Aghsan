"use client";
import { ContextHelpButton } from "../../../workspace/components/DialogHelp";
import { useState } from "react";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { Download, FileUp, Languages, Trash2 } from "lucide-react";
import { usePreferences } from "../preferences";
import type { LanguagePack } from "../../../shared/i18n/language-packs";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";
import { languagePackTemplate, readLanguagePackFile } from "../language-pack-file";
import FileField from "../../../shared/ui/FileField";
import ActionButton from "../../../shared/ui/ActionButton";
import Dialog, { DialogAdvanced, DialogAdvancedToggle } from "../../../shared/ui/Dialog";
import ConfirmationContent from "../../../shared/ui/ConfirmationContent";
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

  async function doAction(action: () => Promise<void | false>, success: string) {
    if (busy || workspaceBusy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if ((await action()) === false) return;
      setConfirmation(null);
      setNotice(success);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : messages.languagePackFailed);
    } finally {
      setBusy(false);
    }
  }

  async function install(pack: LanguagePack) {
    await installLanguagePack(pack);
    setReplacement(null);
    setFile(null);
  }

  function downloadTemplate() {
    const data = JSON.stringify(languagePackTemplate(), null, 2) + "\n";
    const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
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
      expandable
      open
      className={canManagePacks ? "modal wide" : "modal"}
      title={$tr(messages.languageSettings)}
      headingActions={<ContextHelpButton topic="languagePacks" disabled={busy || workspaceBusy} />}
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
      {canManagePacks && <DialogAdvancedToggle />}
      {canManagePacks && (
        <DialogAdvanced>
          <section className="language-pack-settings">
            <h3>{$tr(messages.manageLanguagePacks)}</h3>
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
                  if (languagePacks.some((current) => current.code === pack.code)) {
                    setReplacement(pack);
                    return false;
                  }
                  await install(pack);
                }, messages.languagePackInstalled);
              }}
            >
              <div className="section-gap">
                <p>
                  {$tr(messages.languagePackChoose)}
                  <RequiredMark />
                </p>
                <FileField
                  t={$tr}
                  label={$tr(messages.languagePackChoose)}
                  accept=".json,application/json"
                  fileName={file?.name}
                  onSelect={(chosen) => {
                    setReplacement(null);
                    setFile(chosen);
                  }}
                  disabled={busy || workspaceBusy}
                />
              </div>
              <div className="export-actions">
                <ActionButton
                  type="submit"
                  className="button primary"
                  disabled={!file || !!replacement || busy || workspaceBusy}
                >
                  <FileUp size={16} aria-hidden="true" />
                  {$tr(messages.languagePackInstall)}
                </ActionButton>
                <ActionButton className="button" disabled={busy} onClick={downloadTemplate}>
                  <Download size={16} aria-hidden="true" />
                  {$tr(messages.languagePackTemplate)}
                </ActionButton>
              </div>
              {replacement && (
                <ConfirmationContent
                  question={$tr(messages.languagePackReplaceConfirm)}
                  confirmLabel={$tr(messages.languagePackReplace)}
                  cancelLabel={$tr(messages.cancel)}
                  tone="warning"
                  busy={busy || workspaceBusy}
                  onConfirm={() => {
                    const previous = languagePacks.find((pack) => pack.code === replacement.code);
                    void doAction(
                      () =>
                        install({
                          ...replacement,
                          ...(previous?.data
                            ? { data: { ...previous.data, ...replacement.data } }
                            : {}),
                        }),
                      messages.languagePackInstalled,
                    );
                  }}
                  onCancel={() => setReplacement(null)}
                />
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
                        disabled={activeLanguage === pack.code || busy || workspaceBusy}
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
                        onClick={() => setConfirmation({ code: pack.code })}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                        {$tr(messages.languagePackRemove)}
                      </ActionButton>
                    </div>
                    {confirmation?.code === pack.code && (
                      <ConfirmationContent
                        question={$tr(messages.languagePackRemoveConfirm)}
                        confirmLabel={$tr(messages.languagePackRemove)}
                        cancelLabel={$tr(messages.cancel)}
                        tone="danger"
                        busy={busy || workspaceBusy}
                        onConfirm={() =>
                          void doAction(
                            () => removeLanguagePack(pack.code),
                            messages.languagePackRemoved,
                          )
                        }
                        onCancel={() => setConfirmation(null)}
                      />
                    )}
                  </section>
                ))}
              </div>
            ) : (
              <p className="muted">{$tr(messages.languagePackNone)}</p>
            )}
          </section>
        </DialogAdvanced>
      )}
    </Dialog>
  );
}
