"use client";
import { ContextHelpButton } from "../../../workspace/components/DialogHelp";
import {CompactField} from "../../../shared/ui/CompactField";
import { useContext, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Upload, X } from "lucide-react";
import Dialog, { DialogChildLayer } from "../../../shared/ui/Dialog";
import { DataTranslationTrigger, useDataLanguages } from "../../../shared/ui/DataLanguagePicker";
import ActionButton from "../../../shared/ui/ActionButton";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { planLanguageImport } from "../language-files";
import { messages } from "../../../shared/i18n/translations";
import { usePreferences } from "../../preferences/preferences";
import { useWorkspace } from "../../../workspace/context";

export default function ImportLanguageTrigger({ text }: { text: string }) {
  const { $tr, busy, error, importFlow } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const languages = useDataLanguages();
  const id = useId();
  const layer = useContext(DialogChildLayer);
  const setChildActive = layer?.setActive;
  const [open, setOpen] = useState(false);
  const [sourceLanguage, setSourceLanguage] = useState("");
  const [manualLanguageChoice, setManualLanguageChoice] = useState("");
  const [preferFile, setPreferFile] = useState(false);
  const [files, setFiles] = useState<Record<string, File>>({});
  const pickers = useRef<Record<string, HTMLInputElement | null>>({});
  const manual = !!text.trim();
  const manualLanguage = languages.some(({ code }) => code === manualLanguageChoice)
    ? manualLanguageChoice
    : activeLanguage;
  const hasSource = (code: string) => !!files[code] || (manual && code === manualLanguage);
  const base = hasSource(sourceLanguage)
    ? sourceLanguage
    : (manual ? manualLanguage : Object.keys(files)[0]) || "";
  const label = $tr(messages.importFileLanguages);
  useLayoutEffect(() => {
    if (!open || !setChildActive) return;
    setChildActive(true);
    return () => setChildActive(false);
  }, [open, setChildActive]);
  function start() {
    const plan = planLanguageImport(files, base, manual ? {
      language: manualLanguage,
      file: new File([text], $tr(messages.treeFromText) + ".txt", { type: "text/plain" }),
      preferFile,
    } : undefined);
    if (plan) return importFlow.selectFile(plan.file, plan.manual, plan.languages);
  }

  const child = open && (
    <Dialog
      id={id}
      open={!layer || layer.active}
      title={label}
      headingActions={<ContextHelpButton topic="importLanguages" title={label} disabled={busy}/>}
      className="modal translation-child-dialog"
      busy={busy}
      onCloseRequest={() => setOpen(false)}
    >
      <div className="data-translation-form">
        {manual && (
          <CompactField label={$tr(messages.importManualTextLanguage)}>
              <FieldMenu
              value={manualLanguage}
              disabled={busy}
              aria-label={$tr(messages.importManualTextLanguage)}
              onValueChange={(code) => {
                setManualLanguageChoice(code);
                setPreferFile(false);
              }}
            >
              {languages.map(({ code, name }) => <option key={code} value={code} lang={code}>{name}</option>)}
            </FieldMenu>
          </CompactField>
        )}
        {importFlow.importProgress && <p role="status">{importFlow.importProgress}</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="data-translation-languages">
          {languages.map(({ code, name }) => (
            <div className="data-translation-language import-language-row" key={code}>
              <bdi lang={code}>{name}</bdi>
              <ActionButton
                className="button"
                aria-label={`${$tr(messages.chooseFile)} · ${name}`}
                disabled={busy}
                onClick={() => pickers.current[code]?.click()}
              >
                <Upload size={16} aria-hidden="true" />
                {$tr(messages.chooseFile)}
              </ActionButton>
              <input
                hidden
                type="file"
                accept=".json,.yaml,.yml,.txt,.csv,.tsv,.docx,.xlsx,.pdf,.jpg,.jpeg,.png,.webp"
                ref={(el) => {
                  pickers.current[code] = el;
                }}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = "";
                  if (!file) return;
                  setFiles((previous) => ({ ...previous, [code]: file }));
                }}
              />
              {files[code] && (
                <div className="import-language-filename">
                  <small className="muted">
                    <bdi>{files[code].name}</bdi>
                  </small>
                  <button
                    className="icon-button"
                    type="button"
                    disabled={busy}
                    aria-label={`${$tr(messages.removeAttachment)} · ${name}`}
                    onClick={() =>
                      setFiles((previous) => {
                        const next = { ...previous };
                        delete next[code];
                        return next;
                      })
                    }
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>
              )}
              {manual && code === manualLanguage && (files[code] ? (
                <FieldMenu
                  className="import-language-source"
                  value={preferFile ? "file" : "text"}
                  disabled={busy}
                  aria-label={$tr(messages.importSourceForLanguage)}
                  onValueChange={(value) => setPreferFile(value === "file")}
                >
                  <option value="text">{$tr(messages.manualTextEntry)}</option>
                  <option value="file">{$tr(messages.importChosenFile)}</option>
                </FieldMenu>
              ) : (
                <small className="muted">{$tr(messages.manualTextEntry)}</small>
              ))}
              <label className="check-label">
                <input
                  type="radio"
                  name={id + "-base"}
                  checked={base === code}
                  disabled={busy || !hasSource(code)}
                  onChange={() => setSourceLanguage(code)}
                />
                {$tr(messages.importBaseLanguage)}
              </label>
            </div>
          ))}
        </div>
        <ActionButton
          className="button primary full"
          disabled={busy || !base}
          onClick={start}
        >
          {$tr(messages.previewImportedData)}
        </ActionButton>
      </div>
    </Dialog>
  );
  return (
    <>
      <DataTranslationTrigger
        label={label}
        active={open}
        controls={open ? id : undefined}
        disabled={busy}
        onClick={() => setOpen(true)}
      />
      {open && (layer ? layer.host && createPortal(child, layer.host) : child)}
    </>
  );
}
