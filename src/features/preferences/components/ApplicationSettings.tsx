"use client";
import { useState } from "react";
import { Download, FileUp, RotateCcw } from "lucide-react";
import { messages as m } from "../../../shared/i18n/translations";
import {
  extractPortableSettings, parsePortableSettings, readPortableDeviceSettings,
  type PortableSettings, type TransferMode,
} from "../../../shared/preferences/portable-settings";
import { useWorkspace } from "../../../workspace/context";
import { download } from "../../../infrastructure/browser/download";
import ActionButton from "../../../shared/ui/ActionButton";
import FileField from "../../../shared/ui/FileField";
import { CompactField } from "../../../shared/ui/CompactField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import CardExpressionControl from "../../tree-editor/components/toolbar/CardExpressionControl";

export function ApplicationSettings() {
  const { $tr, busy, preferences, resetPreferences, openChildModal, run } = useWorkspace();
  const disabled = busy || !preferences.ready;
  return (
    <div className="operation-menu embedded settings-options">
      <div className="operation-group" role="group" aria-label={$tr(m.applicationSettings)}>
        <ActionButton aria-haspopup="dialog" disabled={disabled}
          onClick={() => openChildModal("applicationSettingsImport")}>
          <FileUp aria-hidden="true" />
          {$tr(m.applicationSettingsImport)}
        </ActionButton>
        <ActionButton disabled={disabled} onClick={() => void run(async () => {
          const settings = extractPortableSettings(preferences.values, undefined,
            preferences.isolated ? undefined : readPortableDeviceSettings());
          download(new Blob([JSON.stringify(settings, null, 2) + "\n"], { type: "application/json" }), "aghsan-settings.json");
        })}>
          <Download aria-hidden="true" />
          {$tr(m.applicationSettingsExport)}
        </ActionButton>
        <CardExpressionControl scope="general" disabled={disabled}/>
        <ActionButton disabled={disabled} onClick={resetPreferences}>
          <RotateCcw aria-hidden="true" />
          {$tr(m.resetPreferencesToDefaults)}
        </ActionButton>
      </div>
    </div>
  );
}

export function ApplicationSettingsImport() {
  const { $tr, busy, preferences, run, closeModal, setNotice } = useWorkspace();
  const [fileName, setFileName] = useState("");
  const [bundle, setBundle] = useState<PortableSettings | null>(null);
  const [mode, setMode] = useState<TransferMode | "">("");
  const disabled = busy || !preferences.ready;
  async function chooseFile(file: File) {
    setFileName(file.name);
    setBundle(null);
    setMode("");
    await run(async () => {
      // Read only a bounded JSON document and validate it before revealing the apply action.
      if (file.size > 10_000_000) throw Error(m.applicationSettingsInvalidFile);
      let raw: unknown;
      try { raw = JSON.parse(await file.text()); }
      catch { throw Error(m.applicationSettingsInvalidFile); }
      setBundle(parsePortableSettings(raw, "application"));
    });
  }
  async function apply() {
    if (disabled || !bundle || !mode) return;
    if (await run(() => preferences.importPortableSettings(bundle, mode))) {
      setNotice(m.applicationSettingsImported);
      closeModal();
    }
  }
  return (
    <div className="section-gap">
      <FileField label={$tr(m.applicationSettingsImport)} fileName={fileName} hasFile={!!fileName}
        onSelect={(file) => void chooseFile(file)} t={$tr} accept=".json,application/json" disabled={disabled} />
      <CompactField label={$tr(m.applicationSettingsMode)}>
        <FieldMenu value={mode} disabled={disabled || !bundle} aria-label={$tr(m.applicationSettingsMode)}
          onValueChange={(value) => setMode(value === "merge" || value === "replace" ? value : "")}>
          <option value="" disabled>{$tr(m.applicationSettingsChooseMode)}</option>
          <option value="replace">{$tr(m.applicationSettingsReplace)}</option>
          <option value="merge">{$tr(m.applicationSettingsMerge)}</option>
        </FieldMenu>
      </CompactField>
      {mode && <p className="action-hint">{$tr(mode === "replace" ? m.applicationSettingsReplaceHint : m.applicationSettingsMergeHint)}</p>}
      <ActionButton className="button primary" disabled={disabled || !bundle || !mode} onClick={() => void apply()}>
        {$tr(m.apply)}
      </ActionButton>
    </div>
  );
}
