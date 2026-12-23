export const UPDATE_INTERVAL = 2 * 60 * 1000;
export const UPDATE_SNOOZE = 24 * 60 * 60 * 1000;
export function updateAvailable(
  current: string,
  remote: string,
  now: number,
  snoozedUntil: number,
) {
  return !!current && !!remote && current !== remote && now >= snoozedUntil;
}

export function appReleaseStatus(current: string | undefined, remote: unknown) {
  if (!current || typeof remote !== "string" || !remote.trim()) return "unavailable";
  if (current === remote) return "latest";
  const currentTime = Date.parse(current);
  const remoteTime = Date.parse(remote);
  if (!Number.isFinite(currentTime) || !Number.isFinite(remoteTime)) return "unavailable";
  return remoteTime > currentTime ? "available" : "latest";
}

export function snoozedUntilForRelease(saved: string | null, build: string): number {
  try {
    const value = saved ? JSON.parse(saved) : null;
    return value?.build === build && Number.isFinite(value.until) ? value.until : 0;
  } catch {
    return 0;
  }
}
