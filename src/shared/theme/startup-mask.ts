/** Inlined before the document body: no theme or translated UI is painted
 * while the initial locale/settings are being resolved. Keep layout mounted
 * because workspace initialization is what loads the account preferences. */
export const startupMaskCss = `
html:is([data-startup-pending], [data-startup-failed]) {
  color-scheme: normal !important;
  background: Canvas !important;
}
html[data-startup-pending] body {
  background: Canvas !important;
  visibility: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
}
html:is([data-startup-pending], [data-startup-failed]) body :is(dialog, [popover]),
html:is([data-startup-pending], [data-startup-failed]) body :is(dialog, [popover])::backdrop {
  visibility: hidden !important;
  opacity: 0 !important;
}
#startup-retry { display: none; }
html[data-startup-failed] body {
  background: Canvas !important;
  color: CanvasText !important;
}
html[data-startup-failed] body > :not(#startup-retry) {
  visibility: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
}
html[data-startup-failed] #startup-retry {
  display: grid;
  place-content: center;
  justify-items: center;
  position: fixed;
  inset: 0;
  padding: 1rem;
  background: Canvas;
  color: CanvasText;
  text-align: center;
}
html[data-startup-failed] #startup-retry a { color: LinkText; text-decoration: underline; }
`;
// Static legal pages remain available if JavaScript is disabled.
export const startupNoScriptCss = `
html[data-startup-pending] body {
  visibility: visible !important;
  opacity: 1 !important;
  pointer-events: auto !important;
}
`;


// Only a last-resort failure ceiling for a bundle which never hydrates. Normal
// startup removes the marker as soon as its actual preferences are applied.
export const startupBootDeadlineMs = 45000;
export const startupWatchdogScript = `
(() => {
  const root = document.documentElement;
  window.setTimeout(() => {
    if (root.dataset.startupPending !== undefined) {
      root.dataset.startupFailed = "";
      delete root.dataset.startupPending;
    }
  }, ${startupBootDeadlineMs});
})();
`;
