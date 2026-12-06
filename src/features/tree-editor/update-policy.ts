export const UPDATE_INTERVAL = 15 * 60 * 1000;
export const UPDATE_SNOOZE = 24 * 60 * 60 * 1000;
export function updateAvailable(
  current: string,
  remote: string,
  now: number,
  snoozedUntil: number,
) {
  return !!current && !!remote && current !== remote && now >= snoozedUntil;
}
