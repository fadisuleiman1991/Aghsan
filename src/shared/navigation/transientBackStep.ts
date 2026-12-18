type Marker = { token: string; url: string; wrapped: boolean };
let sequence = 0;

/** Own one transient same-route Back step without changing the route or its state. */
export function transientBackStep(
  host: Window,
  { markerKey, baseKey }: { markerKey: string; baseKey: string },
  onBack: () => void,
) {
  function markerOf(state: unknown): Marker | null {
    if (!state || typeof state !== "object" || !Object.hasOwn(state, markerKey)) return null;
    const marker = (state as Record<string, unknown>)[markerKey] as Partial<Marker> | null;
    return marker &&
      typeof marker.token === "string" &&
      typeof marker.url === "string" &&
      typeof marker.wrapped === "boolean"
      ? (marker as Marker)
      : null;
  }

  function removeMarker(state: Record<string, unknown>, marker: Marker) {
    if (marker.wrapped) return state[baseKey];
    const { [markerKey]: _, ...base } = state;
    return base;
  }

  let owned: Marker | null = null;
  let clearing = false;
  let fallback: ReturnType<typeof setTimeout> | null = null;
  const url = () => host.location.href;
  const isOwned = (marker: Marker | null) =>
    !!marker && marker.url === url() && markerOf(host.history.state)?.token === marker.token;
  const clearWait = () => {
    clearing = false;
    if (fallback !== null) clearTimeout(fallback);
    fallback = null;
  };
  function scrubStale() {
    const marker = markerOf(host.history.state);
    if (!marker || marker.url !== url()) return;
    try {
      host.history.replaceState(removeMarker(host.history.state, marker), "");
    } catch {
      /* History is not writable in some embeds. */
    }
  }
  function handlePop() {
    if (clearing) {
      clearWait();
      return;
    }
    if (owned && !isOwned(owned)) {
      owned = null;
      onBack();
    }
    if (!owned) scrubStale();
  }
  host.addEventListener("popstate", handlePop);
  const orphan = markerOf(host.history.state);
  if (orphan && orphan.url === url()) {
    // Reloading a transient entry does not restore its UI. Strip the
    // marker before traversal so a synchronous remount cannot retire it twice.
    scrubStale();
    if (!isOwned(orphan)) requestBack(orphan);
  }
  function enter() {
    if (clearing) return false;
    if (isOwned(owned)) return true;
    owned = null;
    const state = host.history.state;
    const plain =
      state !== null &&
      typeof state === "object" &&
      Object.getPrototypeOf(state) === Object.prototype;
    const marker: Marker = {
      token: Date.now() + ":" + ++sequence,
      url: url(),
      wrapped: !plain,
    };
    try {
      const next = plain ? { ...state } : { [baseKey]: state };
      Object.defineProperty(next, markerKey, { value: marker, enumerable: true });
      // This synchronous call is made directly from the opening control gesture.
      host.history.pushState(next, "", marker.url);
      owned = marker;
    } catch {
      /* The overlay can still open without the history API. */
    }
    return true;
  }
  function requestBack(marker: Marker) {
    clearing = true;
    // Back is asynchronous. Do not start a second transient entry until it
    // resolves; a failed traversal only scrubs our marker, not someone else's.
    fallback = setTimeout(() => {
      if (isOwned(marker)) scrubStale();
      clearWait();
    }, 750);
    try {
      host.history.back();
    } catch {
      if (isOwned(marker)) scrubStale();
      clearWait();
    }
  }
  function leave() {
    if (clearing || !owned) return;
    const marker = owned;
    owned = null;
    if (isOwned(marker)) requestBack(marker);
  }
  return {
    enter,
    leave,
    dispose() {
      leave();
      host.removeEventListener("popstate", handlePop);
      clearWait();
    },
  };
}
