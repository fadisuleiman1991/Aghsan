"use client";
import { useEffect, useRef, useState } from "react";
import { Download, FileUp, Languages, Trash2 } from "lucide-react";
import { usePreferences } from "../preferences";
import type { LanguagePack } from "../language-packs";
import { messages } from "../../../shared/i18n/translations";
import { api } from "../../../infrastructure/browser/workspace-api";
import { usePreferencesState } from "../../../workspace/context";
import { languagePackTemplate, readLanguagePackFile } from "../language-pack-file";
import ActionButton from "../../../shared/ui/ActionButton";
import Dialog from "../../../shared/ui/Dialog";

type PendingAction = { kind: "remove"; code: string } | { kind: "translate"; code: string; treeId: string };

export default function LanguagePacksDialog({ onClose }: { onClose: () => void }) {
  const { $tr, tree, owned, busy: workspaceBusy } = usePreferencesState();
  const { activeLanguage, languagePacks, setActiveLanguage, installLanguagePack,
    removeLanguagePack, translateDataForLanguage } = usePreferences();
  const [file, setFile] = useState<File | null>(null);
  const [replacement, setReplacement] = useState<LanguagePack | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [translationAvailable, setTranslationAvailable] = useState<boolean | undefined>(undefined);
  const [confirmation, setConfirmation] = useState<PendingAction | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const canTranslate = !!tree && owned && languagePacks.length > 0;
  useEffect(() => {
    if (!canTranslate) return;
    let current = true;
    setTranslationAvailable(undefined);
    void api("/api/translate-tree").then(
      result => { if (current) setTranslationAvailable(result?.available === true); },
      () => { if (current) setTranslationAvailable(false); },
    );
    return () => { current = false; };
  }, [canTranslate, tree?.id]);

  async function doAction(action: () => Promise<void | false>, success: string) {
    if (busy || workspaceBusy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (await action() === false) return;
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
    if (fileInput.current) fileInput.current.value = "";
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
    <Dialog open className="modal wide" title={$tr(messages.manageLanguagePacks)}
      busy={busy} onCloseRequest={onClose}>
      <p className="muted">{$tr(messages.languagePackPrivate)}</p>
      {error && <p className="form-error" role="alert">{$tr(error)}</p>}
      {notice && <p role="status">{$tr(notice)}</p>}
      <form onSubmit={event => {
        event.preventDefault();
        if (!file || replacement) return;
        void doAction(async () => {
          const pack = await readLanguagePackFile(file);
          if (languagePacks.some(current => current.code === pack.code)) {
            setReplacement(pack);
            return false;
          }
          await install(pack);
        }, messages.languagePackInstalled);
      }}>
        <label>
          {$tr(messages.languagePackChoose)}
          <input ref={fileInput} type="file" accept=".json,application/json"
            onChange={event => {
              setReplacement(null);
              setFile(event.target.files?.[0] ?? null);
            }} disabled={busy || workspaceBusy} />
        </label>
        <div className="export-actions">
          <ActionButton type="submit" className="button primary" disabled={!file || !!replacement || busy || workspaceBusy}>
            <FileUp size={16} aria-hidden="true" />
            {$tr(messages.languagePackInstall)}
          </ActionButton>
          <ActionButton className="button" disabled={busy} onClick={downloadTemplate}>
            <Download size={16} aria-hidden="true" />
            {$tr(messages.languagePackTemplate)}
          </ActionButton>
        </div>
        <p className="muted">{$tr(messages.languagePackTemplateHelp, "{0}")}</p>
        {replacement && (
          <div className="language-pack-confirmation">
            <p>{$tr(messages.languagePackReplaceConfirm)}</p>
            <div className="export-actions">
              <ActionButton className="button primary" disabled={busy || workspaceBusy}
                onClick={() => {
                  const previous = languagePacks.find(pack => pack.code === replacement.code);
                  void doAction(() => install({
                    ...replacement,
                    ...(previous?.data ? { data: { ...previous.data, ...replacement.data } } : {}),
                  }), messages.languagePackInstalled);
                }}>
                <FileUp size={16} aria-hidden="true" />
                {$tr(messages.languagePackReplace)}
              </ActionButton>
              <button type="button" className="button" disabled={busy} onClick={() => setReplacement(null)}>
                {$tr(messages.cancel)}
              </button>
            </div>
          </div>
        )}
      </form>
      {languagePacks.length ? (
        <div className="language-pack-list">
          {languagePacks.map(pack => (
            <section key={pack.code} className="language-pack-entry">
              <h3><bdi lang={pack.code} dir={pack.direction}>{pack.name}</bdi> <small className="muted"><bdi>{pack.code}</bdi></small></h3>
              <div className="export-actions">
                <ActionButton className="button" disabled={activeLanguage === pack.code || busy || workspaceBusy}
                  onClick={() => setActiveLanguage(pack.code)}>
                  <Languages size={16} aria-hidden="true" />
                  {$tr(activeLanguage === pack.code ? messages.languagePackInUse : messages.languagePackUse)}
                </ActionButton>
                {canTranslate && (
                  <ActionButton className="button" disabled={busy || workspaceBusy || translationAvailable !== true}
                    onClick={() => tree && setConfirmation({ kind: "translate", code: pack.code, treeId: tree.id })}>
                    <Languages size={16} aria-hidden="true" />
                    {$tr(messages.languagePackTranslateTree)}
                  </ActionButton>
                )}
                <ActionButton className="button danger" disabled={busy || workspaceBusy}
                  onClick={() => setConfirmation({ kind: "remove", code: pack.code })}>
                  <Trash2 size={16} aria-hidden="true" />
                  {$tr(messages.languagePackRemove)}
                </ActionButton>
              </div>
              {confirmation?.code === pack.code &&
                (confirmation.kind !== "translate" || confirmation.treeId === tree?.id) && (
                <div className="language-pack-confirmation">
                  <p>
                    {confirmation.kind === "translate" && <><strong><bdi>{tree?.name}</bdi></strong>{" "}</>}
                    {$tr(confirmation.kind === "translate" ? messages.languagePackTranslateConsent : messages.languagePackRemoveConfirm)}
                  </p>
                  <div className="export-actions">
                    <ActionButton className={confirmation.kind === "translate" ? "button primary" : "button danger"}
                      disabled={busy || workspaceBusy || (confirmation.kind === "translate" && (!canTranslate || translationAvailable !== true))}
                      onClick={() => {
                        if (confirmation.kind === "remove") {
                          void doAction(() => removeLanguagePack(pack.code), messages.languagePackRemoved);
                        } else if (tree?.id === confirmation.treeId && owned && translationAvailable === true) {
                          void doAction(() => translateDataForLanguage(pack.code, tree), messages.languagePackTranslated);
                        }
                      }}>
                      {confirmation.kind === "translate" ? <Languages size={16} aria-hidden="true" /> : <Trash2 size={16} aria-hidden="true" />}
                      {$tr(confirmation.kind === "translate" ? messages.languagePackTranslateTree : messages.languagePackRemove)}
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
      ) : <p className="muted">{$tr(messages.languagePackNone)}</p>}
      {canTranslate && translationAvailable === false && (
        <p className="service-note">{$tr(messages.treeTranslateSetupRequired)}</p>
      )}
    </Dialog>
  );
}
