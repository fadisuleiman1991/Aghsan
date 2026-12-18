type ShareHost = Pick<Window, "matchMedia" | "navigator"> & {
  aghsanShareTree?: (url: string) => boolean;
};

/** Returns false when the app should show its copy-link dialog. */
export async function shareTreeFromMobile(host: ShareHost, data: ShareData & { url: string }) {
  try {
    if (host.aghsanShareTree?.(data.url)) return true;
  } catch {
    // Older Android shells may not provide the native bridge.
  }
  if (!host.matchMedia?.("(pointer: coarse)").matches || typeof host.navigator.share !== "function")
    return false;
  try {
    await host.navigator.share(data);
    return true;
  } catch (error) {
    // Dismissal is intentional; don't reopen a dialog over the user.
    return error instanceof DOMException && error.name === "AbortError";
  }
}
