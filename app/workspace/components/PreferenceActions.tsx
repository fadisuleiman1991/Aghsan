"use client";
import { RotateCcw, FileClock } from "lucide-react";
import { useSavedState } from "../../settings-store";
import type { MotionMode } from "../../lib/motion";
import { useWorkspace } from "../context";
import ActionButton from "./ui/ActionButton";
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
  } = useWorkspace();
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
        {$tr("المسودات على هذا الجهاز")}
      </ActionButton>
      <label>
        {$tr("حركة الواجهة")}
        <select
          value={motion}
          onChange={(e) => setMotion(e.target.value as MotionMode)}
        >
          <option value="auto">{$tr("تلقائية حسب إعدادات الجهاز")}</option>
          <option value="off">{$tr("إيقاف الحركات")}</option>
        </select>
      </label>
      <label>
        {$tr("حجم لوحة العنصر على هذا الجهاز")}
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
        {$tr("استعادة التفضيلات الافتراضية")}
      </ActionButton>
      {preferences.error && (
        <div role="alert">
          <p>{$tr(preferences.error)}</p>
          <button
            className="button"
            onClick={() => preferences.load(user?.id || null)}
          >
            {$tr("إعادة محاولة المزامنة")}
          </button>
        </div>
      )}
    </>
  );
}
