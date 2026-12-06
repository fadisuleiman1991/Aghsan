"use client";
import { messages } from "../../shared/i18n/translations";
import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { useWorkspaceShellState } from "../context";
import {
  UPDATE_INTERVAL,
  UPDATE_SNOOZE,
  updateAvailable,
} from "../../features/tree-editor/update-policy";
export default function UpdateNotice() {
  const { $tr, dirty, updateApplication, busy, leaving } = useWorkspaceShellState();
  const [available, setAvailable] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (
        document.visibilityState === "hidden" ||
        Date.now() - last.current < 60_000
      )
        return;
      last.current = Date.now();
      try {
        const response = await fetch("/api/release", { cache: "no-store" });
        if (!response.ok) return;
        const data: any = await response.json();
        let snooze = 0;
        try {
          snooze = Number(localStorage.getItem("aghsan-update-snooze")) || 0;
        } catch {}
        if (alive)
          setAvailable(
            updateAvailable(
              process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID || "development",
              data.version,
              Date.now(),
              snooze,
            ),
          );
      } catch {
        /* Silent offline failure; never interrupt editing. */
      }
    };
    void check();
    const timer = setInterval(check, UPDATE_INTERVAL);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  if (!available) return null;
  return (
    <aside className="update-notice" role="status">
      <span>
        {dirty
          ? $tr(messages.updateReadyYourChangesWillBeSaved)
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
            localStorage.setItem(
              "aghsan-update-snooze",
              String(Date.now() + UPDATE_SNOOZE),
            );
          } catch {}
          setAvailable(false);
        }}
      >
        <X size={16} />
      </button>
    </aside>
  );
}
