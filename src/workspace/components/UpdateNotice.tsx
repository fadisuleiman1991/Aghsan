"use client";
import { appBuildId, releaseLabel } from "../../shared/app-release";
import { messages } from "../../shared/i18n/translations";
import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { useWorkspace } from "../context";
import {
  appReleaseStatus,
  UPDATE_INTERVAL,
  UPDATE_SNOOZE,
  snoozedUntilForRelease,
  updateAvailable,
} from "../../features/tree-editor/update-policy";
export default function UpdateNotice() {
  const { $tr, dirty, updateApplication, busy, leaving } = useWorkspace();
  const [available, setAvailable] = useState<{ build: string; label?: string } | null>(null);
  const last = useRef(0);

  useEffect(() => {
    let alive = true;
    let fetching = false;
    const check = async (now = Date.now()) => {
      if (document.visibilityState === "hidden" || fetching || now - last.current < 5_000) return;
      last.current = now;
      fetching = true;
      try {
        const response = await fetch("/api/release", {
          cache: "no-store",
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) return;
        const data: { version?: unknown; release?: unknown } = await response.json();
        if (!alive || typeof data.version !== "string") return;
        const build = data.version;
        let snooze = 0;
        try {
          snooze = snoozedUntilForRelease(localStorage.getItem("aghsan-release-snooze"), build);
        } catch {}
        setAvailable(appReleaseStatus(appBuildId, build) === "available" &&
          updateAvailable(appBuildId, build, Date.now(), snooze)
          ? { build, label: releaseLabel(data.release) } : null);
      } catch {
        /* Silent offline failure; never interrupt editing. */
      } finally {
        fetching = false;
      }
    };
    const recheck = () => void check();
    recheck();
    const timer = setInterval(recheck, UPDATE_INTERVAL);
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, []);
  if (!available) return null;
  return (
    <aside className="update-notice" role="status">
      <span>
        {dirty
          ? $tr(messages.updateReadyYourChangesWillBeSaved)
          : available.label
            ? $tr(messages.appUpdateVersionAvailable, available.label)
            : $tr(messages.anUpdateIsAvailable)}
      </span>
      <button
        className="button"
        disabled={!!busy || !!leaving}
        onClick={() => void updateApplication()}
      >
        <RefreshCw size={15} />
        {$tr(messages.refresh)}
      </button>
      <button
        className="icon-button"
        aria-label={$tr(messages.later24Hours)}
        title={$tr(messages.later24Hours)}
        onClick={() => {
          try {
            localStorage.setItem("aghsan-release-snooze", JSON.stringify({
              build: available.build,
              until: Date.now() + UPDATE_SNOOZE,
            }));
          } catch {}
          setAvailable(null);
        }}
      >
        <X size={16} />
      </button>
    </aside>
  );
}
