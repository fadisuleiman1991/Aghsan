/** Expand by one render batch near the end of the currently mounted table.
 * Keep the full projection available for filters, counts and editing. */
export function progressiveTableLimit(
  current: number,
  total: number,
  viewport: Pick<HTMLElement, "scrollTop" | "scrollHeight" | "clientHeight">,
): number {
  if (
    current >= total ||
    viewport.clientHeight <= 0 ||
    viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight > 480
  ) return current;
  return Math.min(total, current + 200);
}
