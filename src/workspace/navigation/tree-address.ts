import { propertySourceId } from "../../domain/properties/property-tree";
import { isMetaTree } from "../../domain/meta/meta-tree";

export function validTreeAddressId(id: string | null): id is string {
  return !!id && /^[a-zA-Z0-9_-]{1,128}$/.test(id) && !id.startsWith("system-") && !isMetaTree({ id }) && !propertySourceId(id);
}

export function treeShareUrl(id: string, page: string): string {
  if (!validTreeAddressId(id)) throw new Error("Invalid tree address");
  const url = new URL(page);
  url.search = "";
  url.hash = "";
  url.searchParams.set("tree", id);
  return url.href;
}

export function replaceTreeAddress(host: Pick<Window, "location" | "history">, id: string | null) {
  if (!host.location?.href || typeof host.history?.replaceState !== "function") return;
  const state = host.history.state;
  // A mobile sidebar or fullscreen view owns its temporary Back entry.
  // Synchronize after that entry is removed, not while it is active.
  if (state?.__aghsanMobileSidebar || state?.__aghsanWorkspaceFullscreen || state?.__aghsanPropertyWorkspace) return;
  const url = new URL(host.location.href);
  if (validTreeAddressId(id)) url.searchParams.set("tree", id);
  else url.searchParams.delete("tree");
  if (url.href !== host.location.href) {
    try {
      host.history.replaceState(state, "", url);
    } catch {
      /* Embedded history can be read-only. */
    }
  }
}
