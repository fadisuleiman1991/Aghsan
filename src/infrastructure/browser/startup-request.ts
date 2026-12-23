/** A network deadline, not a display delay. A stalled initialization request
 * settles through its existing error/fallback path rather than masking forever. */
export const startupNetworkDeadlineMs = 12000;
export function startupRequestDeadline(ms = startupNetworkDeadlineMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return {
    signal: controller.signal,
    finish: () => clearTimeout(timer),
  };
}
