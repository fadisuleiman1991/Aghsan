"use client";
import { messages } from "../../../shared/i18n/translations";
import { RotateCcw, FileClock } from "lucide-react";
import { useSavedState } from "../settings-store";
import type { MotionMode } from "../../../shared/motion/motion";
import { usePreferencesState } from "../../../workspace/context";
import ActionButton from "../../../shared/ui/ActionButton";
export default function PreferenceActions() {
  const {
    $tr,
    busy,
    resetPreferences,
    openChildModal,
    setDraftTreeId,
    preferences,
    inspectorSize,
    setInspectorSize,
    user,
  } = usePreferencesState();
  const [motion, setMotion] = useSavedState<MotionMode>(
    "account:motion",
    "auto",
  );
  return (
    <>
      <ActionButton
        className="button full"
        disabled={busy}
        onClick={() => {
          setDraftTreeId(null);
          openChildModal("drafts");
        }}
      >
        <FileClock size={17} />
        {$tr(messages.draftsOnThisDevice)}
      </ActionButton>
      <label>
        {$tr(messages.interfaceAnimations)}
        <select
          value={motion}
          onChange={(e) => setMotion(e.target.value as MotionMode)}
        >
          <option value="auto">{$tr(messages.automaticFollowingDeviceSettings)}</option>
          <option value="off">{$tr(messages.turnAnimationsOff)}</option>
        </select>
      </label>
      <label>
        {$tr(messages.itemPanelSizeOnThisDevice)}
        <input
          type="range"
          min="15"
          max="45"
          value={inspectorSize}
          onChange={(e) => setInspectorSize(Number(e.target.value))}
        />
      </label>

      <ActionButton
        className="button full"
        disabled={busy || !preferences.ready}
        onClick={resetPreferences}
      >
        <RotateCcw size={17} />
        {$tr(messages.resetPreferencesToDefaults)}
      </ActionButton>
      {preferences.error && (
        <div role="alert">
          <p>{$tr(preferences.error)}</p>
          <button
            className="button"
            onClick={() => preferences.load(user?.id || null)}
          >
            {$tr(messages.retrySynchronization)}
          </button>
        </div>
      )}
    </>
  );
}
