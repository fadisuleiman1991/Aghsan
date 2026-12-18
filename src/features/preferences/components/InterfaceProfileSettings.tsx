"use client";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../shared/ui/Dialog";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import { messages as m } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";

import {
  changeInterfaceFeature,
  defaultInterfaceProfiles,
  interfaceFeatures,
  interfaceModeLabels,
  interfaceModes,
  normalizeInterfaceProfiles,
  type InterfaceFeature,
  type InterfaceMode,
} from "../../../shared/preferences/interface-profiles";
import { useInterfaceProfile } from "../hooks/useInterfaceProfile";

export default function InterfaceProfileSettings() {
  const { $tr } = useWorkspace();
  const { profile, set } = useInterfaceProfile();
  const [target, setTarget] = useState<InterfaceMode>();
  const edit = target ?? profile.active;
  return (
    <>
      <div className="settings-interface-modes">
        <div
          role="group"
          aria-label={$tr(m.interfaceMode)}
          className="settings-interface-mode-tabs"
        >
          {interfaceModes.map((mode) => (
            <ActionButton
              key={mode}
              aria-pressed={profile.active === mode}
              onClick={() => {
                set((old) => ({ ...normalizeInterfaceProfiles(old), active: mode }));
                setTarget(mode);
              }}
            >
              {$tr(interfaceModeLabels[mode])}
            </ActionButton>
          ))}
        </div>
        <DialogAdvancedToggle />
        <DialogAdvanced>
          <h3 className="settings-group-label">{$tr(m.customizeInterfaceModes)}</h3>
          <p className="action-hint">{$tr(m.interfaceModeHint)}</p>
          <div
            role="group"
            aria-label={$tr(m.customizeInterfaceModes)}
            className="settings-interface-mode-tabs"
          >
            {interfaceModes.map((mode) => (
              <ActionButton key={mode} aria-pressed={edit === mode} onClick={() => setTarget(mode)}>
                {$tr(interfaceModeLabels[mode])}
              </ActionButton>
            ))}
          </div>
          {(Object.entries(interfaceFeatures) as [InterfaceFeature, string][]).map(
            ([feature, label]) => (
              <label className="inline-preference-check" key={feature}>
                <input
                  type="checkbox"
                  checked={profile.shown[edit].includes(feature)}
                  onChange={(event) => {
                    const visible = event.currentTarget.checked;
                    set((old) => changeInterfaceFeature(old, edit, feature, visible));
                  }}
                />
                <span>{$tr(label)}</span>
              </label>
            ),
          )}
          <ActionButton
            onClick={() =>
              set((old) => ({
                ...normalizeInterfaceProfiles(old),
                shown: defaultInterfaceProfiles.shown,
              }))
            }
          >
            <RotateCcw aria-hidden="true" />
            {$tr(m.restoreInterfaceModes)}
          </ActionButton>
        </DialogAdvanced>
      </div>
    </>
  );
}
