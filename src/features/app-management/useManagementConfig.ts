"use client";
import { useMemo } from "react";
import { useSavedState } from "../preferences/settings-store";
import { managedConfigKey, normalizeManagementConfig, type ManagementConfig } from "../../shared/preferences/management-config";

export function useManagementConfig() {
  const [stored, save] = useSavedState<ManagementConfig | null>(managedConfigKey, null);
  const config = useMemo(() => normalizeManagementConfig(stored), [stored]);
  return { config, save };
}
