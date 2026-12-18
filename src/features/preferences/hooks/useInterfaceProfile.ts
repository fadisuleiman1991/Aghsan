"use client";
import { useMemo } from "react";
import {
  defaultInterfaceProfiles,
  interfaceProfileKey,
  normalizeInterfaceProfiles,
  type InterfaceFeature,
} from "../../../shared/preferences/interface-profiles";
import { useSavedState } from "../settings-store";

export function useInterfaceProfile() {
  const [stored, set] = useSavedState(interfaceProfileKey, defaultInterfaceProfiles);
  const profile = useMemo(() => normalizeInterfaceProfiles(stored), [stored]);
  const shown = useMemo(() => new Set(profile.shown[profile.active]), [profile]);
  return { profile, set, shows: (feature: InterfaceFeature) => shown.has(feature) };
}
