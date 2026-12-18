"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../../infrastructure/browser/workspace-api";

export function useAdminRecoveryCount(adminId: string | null, settingsOpen: boolean) {
  const [value, setValue] = useState<{ adminId: string; count: number } | null>(null);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    if (!adminId || typeof document === "undefined") return;
    let alive = true;
    const refresh = () => {
      if (document.visibilityState === "hidden") return;
      void api("/api/admin-users?summary=1")
        .then((result) => {
          if (
            alive &&
            Number.isSafeInteger(result.recoveryRequests) &&
            result.recoveryRequests >= 0
          )
            setValue({ adminId, count: result.recoveryRequests });
        })
        .catch(() => {
          /* Keep the last confirmed value while offline. */
        });
    };
    refresh();
    const timer = setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [adminId, settingsOpen, revision]);
  return { count: value?.adminId === adminId ? (value?.count ?? 0) : 0, refresh };
}
