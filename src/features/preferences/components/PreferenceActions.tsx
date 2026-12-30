"use client";
import { useId, useState } from "react";
import { FileClock, PanelsTopLeft, RotateCcw, Settings, Sparkles } from "lucide-react";
import { messages } from "../../../shared/i18n/translations";
import { useSavedState } from "../settings-store";
import type { MotionMode } from "../../../shared/motion/motion";
import { useWorkspace } from "../../../workspace/context";
import ActionButton from "../../../shared/ui/ActionButton";
import SettingsChoiceRow from "./SettingsChoiceRow";

export function WorkspaceViewPreferences() {
  const { $tr, inspectorSize, setInspectorSize } = useWorkspace();
  const [motion, setMotion] = useSavedState<MotionMode>("account:motion", "auto");
  const [sizeOpen, setSizeOpen] = useState(false);
  const sizeId = useId();
  const sizeLabel = $tr(messages.itemPanelSizeOnThisDevice);

  return (
    <>
      <SettingsChoiceRow<MotionMode>
        icon={Sparkles}
        label={$tr(messages.interfaceAnimations)}
        value={motion}
        options={[
          { value: "auto", label: $tr(messages.automaticFollowingDeviceSettings) },
          { value: "off", label: $tr(messages.turnAnimationsOff) },
        ]}
        onChange={setMotion}
      />
      <ActionButton
        aria-expanded={sizeOpen}
        aria-controls={sizeId}
        onClick={() => setSizeOpen((open) => !open)}
      >
        <PanelsTopLeft aria-hidden="true" />
        {sizeLabel}
      </ActionButton>
      <div id={sizeId} className="settings-size-control" hidden={!sizeOpen}>
        <input
          type="range"
          min="15"
          max="45"
          aria-label={sizeLabel}
          value={inspectorSize}
          onChange={(event) => setInspectorSize(Number(event.target.value))}
        />
        <output aria-hidden="true">
          <bdi>{inspectorSize}%</bdi>
        </output>
      </div>
    </>
  );
}

export function WorkspaceDeviceActions() {
  const syncMessageId = useId();
  const { $tr, busy, openChildModal, setDraftTreeId, preferences, user } =
    useWorkspace();
  return (
    <>
      <ActionButton
        disabled={busy}
        onClick={() => {
          setDraftTreeId(null);
          openChildModal("drafts");
        }}
      >
        <FileClock aria-hidden="true" />
        {$tr(messages.draftsOnThisDevice)}
      </ActionButton>
      <ActionButton disabled={busy || !preferences.ready} aria-haspopup="dialog" onClick={() => openChildModal("applicationSettings")}>
        <Settings aria-hidden="true" />
        {$tr(messages.applicationSettings)}
      </ActionButton>
      {preferences.error && (
        <div className="settings-sync-notice">
          <p className="action-hint" id={syncMessageId} role="alert">
            {$tr(preferences.error)}
          </p>
          <ActionButton
            aria-describedby={syncMessageId}
            onClick={() => preferences.load(user?.id || null)}
          >
            <RotateCcw aria-hidden="true" />
            {$tr(messages.retrySynchronization)}
          </ActionButton>
        </div>
      )}
    </>
  );
}
