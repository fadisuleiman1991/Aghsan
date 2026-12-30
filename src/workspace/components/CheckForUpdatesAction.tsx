"use client";
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { appReleaseStatus } from "../../features/tree-editor/update-policy";
import { appBuildId, appVersion, releaseLabel } from "../../shared/app-release";
import { messages } from "../../shared/i18n/translations";
import ActionButton from "../../shared/ui/ActionButton";
import { useWorkspace } from "../context";

const statusMessage = {
  checking: messages.checkingForAppUpdates,
  latest: messages.appIsUpToDate,
  available: messages.anUpdateIsAvailable,
  unavailable: messages.appUpdateCheckFailed,
};

export default function CheckForUpdatesAction() {
  const { $tr, dirty, busy, leaving, updateApplication } = useWorkspace();
  const [remoteRelease, setRemoteRelease] = useState<string>();
  const [status, setStatus] = useState<keyof typeof statusMessage | null>(null);

  async function check() {
    setStatus("checking");
    setRemoteRelease(undefined);
    try {
      const response = await fetch("/api/release", {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error("Release check failed");
      const data: { version?: unknown; release?: unknown } = await response.json();
      setRemoteRelease(releaseLabel(data.release));
      setStatus(appReleaseStatus(appBuildId, data.version));
    } catch {
      setStatus("unavailable");
    }
  }

  return (
    <>
      <ActionButton disabled={status === "checking"} onClick={() => void check()}>
        <RefreshCw aria-hidden="true" />
        {$tr(messages.checkForAppUpdates)}
      </ActionButton>
      <small className="update-check-version">{$tr(messages.appVersionLabel, appVersion)}</small>
      {status && (
        <small className="update-check-status" role="status">
          {status === "available" && !dirty && remoteRelease
            ? $tr(messages.appUpdateVersionAvailable, remoteRelease)
            : $tr(status === "available" && dirty ? messages.saveBeforeAppUpdate : statusMessage[status])}
        </small>
      )}
      {status === "available" && (
        <ActionButton disabled={dirty || !!busy || !!leaving} onClick={() => {
          if (!dirty) void updateApplication();
        }}>
          <RefreshCw aria-hidden="true" />
          {$tr(messages.refresh)}
        </ActionButton>
      )}
    </>
  );
}
