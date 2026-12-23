"use client";
import { startupRequestDeadline } from "../../infrastructure/browser/startup-request";
import { displayProfileKey } from "../../shared/accounts/display-profile";
import { propertyPresentationPreference } from "../../domain/properties/property-tree";
import { messages } from "../../shared/i18n/translations";
import React, { createContext, useContext, useRef, useState, useCallback } from "react";
type Values = Record<string, any>;
const Context = createContext({
  provided: false,
  isolated: false,
  owner: null as string | null,
  ready: false,
  values: {} as Values,
  error: "",
  load: async (_owner: string | null) => {},
  set: (_key: string, _value: any) => {},
  adoptSaved: (_owner: string, _key: string, _value: unknown) => {},
  reset: async () => {},
  resetTree: async (_treeId: string) => {},
});
export function SettingsStore({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState({
    owner: null as string | null,
    ready: false,
    values: {} as Values,
    error: "",
  });
  const current = useRef(state);
  current.current = state;
  const generation = useRef(0),
    queue = useRef(Promise.resolve()),
    timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const load = useCallback(async (owner: string | null) => {
    if (current.current.ready && current.current.owner === owner && !current.current.error) return;
    const gen = ++generation.current;
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    setState({ owner, ready: false, values: {}, error: "" });
    const deadline = startupRequestDeadline();
    try {
      const response = await fetch("/api/preferences", { cache: "no-store", signal: deadline.signal });
      if (!response.ok) throw Error();
      const data: any = await response.json();
      if (gen !== generation.current) return;
      if (data.owner !== owner) throw Error();
      let cached: Values = {};
      try {
        cached = JSON.parse(localStorage.getItem("aghsan-settings:" + (owner || "guest")) || "{}");
      } catch {}
      const values = owner ? data.values : cached;
      // Import pre-sync browser preferences once; account values always take precedence.
      const migrated: Values = {};
      try {
        if (owner) {
          const mode = localStorage.getItem("aghsan-library-view:" + owner);
          if (["folders", "type", "visibility"].includes(mode || ""))
            migrated["account:library"] = mode;
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i)!;
            const prefix = "aghsan-columns-v1:" + owner + ":";
            if (k.startsWith(prefix))
              migrated["tree:" + k.slice(prefix.length) + ":columns"] = JSON.parse(
                localStorage.getItem(k)!,
              );
          }
        }
        const language = localStorage.getItem("aghsan-language"),
          theme = localStorage.getItem("aghsan-theme");
        if (language && theme) migrated["account:locale"] = { language, theme };
      } catch {}
      const pending: Values = {};
      try {
        Object.assign(
          pending,
          JSON.parse(localStorage.getItem("aghsan-outbox:" + (owner || "guest")) || "{}"),
        );
      } catch {}
      const imported = Object.fromEntries(
        Object.entries(migrated).filter(([k]) => values[k] === undefined),
      );
      Object.assign(values, imported, pending);
      let syncError = "";
      if (owner) {
        const outboxKey = "aghsan-outbox:" + owner;
        for (const [key, value] of Object.entries({ ...imported, ...pending })) {
          if (gen !== generation.current) return;
          try {
            const response = await fetch("/api/preferences", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ owner, key, value }),
              signal: deadline.signal,
            });
            if (!response.ok) throw Error();
            if (gen !== generation.current) return;
            try {
              const out = JSON.parse(localStorage.getItem(outboxKey) || "{}");
              if (Object.hasOwn(out, key) && JSON.stringify(out[key]) === JSON.stringify(value)) {
                delete out[key];
                if (Object.keys(out).length) localStorage.setItem(outboxKey, JSON.stringify(out));
                else localStorage.removeItem(outboxKey);
              }
            } catch {}
          } catch {
            // A rejected write must not hide valid cloud preferences or lock folder controls.
            syncError = messages.unableToSyncPreferencesChangesAreSaved;
          }
        }
      }
      if (gen === generation.current) setState({ owner, ready: true, values, error: syncError });
    } catch {
      if (gen === generation.current)
        setState({
          owner,
          ready: false,
          values: {},
          error: messages.unableToLoadPreferencesTryAgain,
        });
    } finally {
      deadline.finish();
    }
  }, []);
  const set = useCallback((key: string, value: any) => {
    const s = current.current;
    if (!s.ready) return;
    value = typeof value === "function" ? value(s.values[key]) : value;
    const values = { ...s.values, [key]: value };
    current.current = { ...s, values };
    setState(current.current);
    try {
      localStorage.setItem("aghsan-settings:" + (s.owner || "guest"), JSON.stringify(values));
    } catch {}
    if (!s.owner) return;
    const gen = generation.current,
      owner = s.owner;
    try {
      const out = JSON.parse(localStorage.getItem("aghsan-outbox:" + owner) || "{}");
      localStorage.setItem("aghsan-outbox:" + owner, JSON.stringify({ ...out, [key]: value }));
    } catch {}
    clearTimeout(timers.current.get(key));
    timers.current.set(
      key,
      setTimeout(() => {
        timers.current.delete(key);
        queue.current = queue.current
          .catch(() => {})
          .then(async () => {
            if (gen !== generation.current || current.current.owner !== owner) return;
            try {
              const r = await fetch("/api/preferences", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ owner, key, value }),
              });
              if (!r.ok) throw Error();
              try {
                const out = JSON.parse(localStorage.getItem("aghsan-outbox:" + owner) || "{}");
                if (JSON.stringify(out[key]) === JSON.stringify(value)) {
                  delete out[key];
                  localStorage.setItem("aghsan-outbox:" + owner, JSON.stringify(out));
                }
              } catch {}
              if (gen === generation.current) setState((s) => ({ ...s, error: "" }));
            } catch {
              if (gen === generation.current)
                setState((s) => ({
                  ...s,
                  error: messages.unableToSyncPreferencesChangesAreSaved,
                }));
            }
          });
      }, 350),
    );
  }, []);
  // Reflect an acknowledged server write without sending a second request.
  const adoptSaved = useCallback((owner: string, key: string, value: unknown) => {
    const s = current.current;
    if (!s.ready || s.owner !== owner) return;
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    const values = { ...s.values, [key]: value };
    current.current = { ...s, values };
    setState(current.current);
    try {
      localStorage.setItem("aghsan-settings:" + owner, JSON.stringify(values));
      const outboxKey = "aghsan-outbox:" + owner;
      const out = JSON.parse(localStorage.getItem(outboxKey) || "{}");
      delete out[key];
      if (Object.keys(out).length) localStorage.setItem(outboxKey, JSON.stringify(out));
      else localStorage.removeItem(outboxKey);
    } catch {}
  }, []);
  const resetTree = useCallback(async (treeId: string) => {
    if (!/^[a-zA-Z0-9_-]+$/.test(treeId) || !current.current.ready) return;
    const owner = current.current.owner,
      prefix = "tree:" + treeId + ":";
    // Drain queued writes before deleting; unrelated pending preferences still save.
    for (const [key, timer] of timers.current) {
      if (key.startsWith(prefix)) {
        clearTimeout(timer);
        timers.current.delete(key);
      }
    }
    await queue.current.catch(() => {});
    if (owner) {
      const r = await fetch("/api/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resetTree", owner, treeId }),
      });
      if (!r.ok) throw Error(messages.unableToSavePreferences);
    }
    if (current.current.owner !== owner) return;
    const withoutTree = (values: Values) =>
      Object.fromEntries(Object.entries(values).filter(([key]) => !key.startsWith(prefix)));
    const values = withoutTree(current.current.values);
    try {
      const cacheKey = "aghsan-settings:" + (owner || "guest"),
        outboxKey = "aghsan-outbox:" + (owner || "guest");
      localStorage.setItem(cacheKey, JSON.stringify(values));
      localStorage.setItem(
        outboxKey,
        JSON.stringify(withoutTree(JSON.parse(localStorage.getItem(outboxKey) || "{}"))),
      );
      localStorage.removeItem("aghsan-columns-v1:" + (owner || "guest") + ":" + treeId);
    } catch {}
    current.current = { ...current.current, values, error: "" };
    setState(current.current);
  }, []);
  const reset = useCallback(async () => {
    const displayProfile = current.current.values[displayProfileKey];
    generation.current++;
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    await queue.current.catch(() => {});
    if (current.current.owner) {
      const owner = current.current.owner;
      let profilePending = false;
      try {
        const outbox = JSON.parse(localStorage.getItem("aghsan-outbox:" + owner) || "{}");
        profilePending = Object.hasOwn(outbox, displayProfileKey);
      } catch {}
      if (profilePending && displayProfile) {
        const profileResponse = await fetch("/api/preferences", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ owner, key: displayProfileKey, value: displayProfile }),
        });
        if (!profileResponse.ok) throw Error(messages.unableToSavePreferences);
      }
      const r = await fetch("/api/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset", owner }),
      });
      if (!r.ok) throw Error(messages.unableToSavePreferences);
    }
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (
        (k.startsWith("aghsan-settings:") &&
          k === "aghsan-settings:" + (current.current.owner || "guest")) ||
        k.startsWith("aghsan-columns-v1:" + (current.current.owner || "guest") + ":") ||
        k === "aghsan-library-view:" + (current.current.owner || "guest") ||
        ["aghsan-language", "aghsan-theme", "aghsan-device", "aghsan-update-snooze"].includes(k)
      )
        keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
    localStorage.removeItem("aghsan-outbox:" + (current.current.owner || "guest"));
    setState((s) => ({
      ...s,
      values: displayProfile ? { [displayProfileKey]: displayProfile } : {},
      error: "",
    }));
    window.dispatchEvent(new Event("aghsan-settings-reset"));
  }, []);
  return (
    <Context.Provider
      value={{ ...state, provided: true, isolated: false, load, set, adoptSaved, reset, resetTree }}
    >
      {children}
    </Context.Provider>
  );
}
/** A scoped preferences store for demonstrations: no network or disk writes. */
export function TransientSettings({
  owner,
  children,
}: {
  owner: string;
  children: React.ReactNode;
}) {
  const [values, setValues] = useState<Values>({});
  return (
    <Context.Provider
      value={{
        provided: true,
        isolated: true,
        owner,
        ready: true,
        values,
        error: "",
        load: async () => {},
        set: (key, value) =>
          setValues((old) => ({
            ...old,
            [key]: typeof value === "function" ? value(old[key]) : value,
          })),
        adoptSaved: (_owner, key, value) => setValues((old) => ({ ...old, [key]: value })),
        reset: async () => {
          setValues({});
        },
        resetTree: async (id) => {
          setValues((old) =>
            Object.fromEntries(
              Object.entries(old).filter(([key]) => !key.startsWith("tree:" + id + ":")),
            ),
          );
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}

export const useSettings = () => useContext(Context);
export function useSavedState<T>(
  key: string,
  initial: T,
  legacyKey?: string,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const settings = useSettings();
  const fallbackKey = legacyKey || key;
  const [fallback, setFallback] = useState<{ key: string; value: T } | null>(null);
  React.useEffect(() => {
    if (settings.provided) return;
    let value = initial;
    try {
      const raw = localStorage.getItem(fallbackKey);
      if (raw) {
        try {
          value = JSON.parse(raw);
        } catch {
          value = raw as T;
        }
      }
    } catch {}
    setFallback({ key: fallbackKey, value });
  }, [fallbackKey, settings.provided]);
  const fallbackValue = fallback?.key === fallbackKey ? fallback.value : initial;
  const inherited = propertyPresentationPreference(settings.values, key);
  const value = inherited === undefined ? initial : inherited as T;
  const valueRef = useRef(value);
  valueRef.current = value;
  const setter: React.Dispatch<React.SetStateAction<T>> = (next) =>
    settings.set(key, (stored: any) => {
      const prior = stored === undefined ? valueRef.current : stored;
      return typeof next === "function" ? (next as (x: T) => T)(prior) : next;
    });
  // Legacy values are read only as a fallback; the next edit migrates them to the account.
  let result = value;
  if (settings.ready && !settings.isolated && settings.values[key] === undefined && legacyKey) {
    try {
      const raw = localStorage.getItem(legacyKey);
      if (raw) result = JSON.parse(raw);
    } catch {}
  }
  if (!settings.provided)
    return [
      fallbackValue,
      (next) =>
        setFallback((old) => {
          const previous = old?.key === fallbackKey ? old.value : initial;
          const value = typeof next === "function" ? (next as (x: T) => T)(previous) : next;
          try {
            localStorage.setItem(fallbackKey, JSON.stringify(value));
          } catch {}
          return { key: fallbackKey, value };
        }),
    ];
  return [result, setter];
}
export function useDeviceState<T>(
  key: string,
  initial: T,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(initial);
  React.useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem("aghsan-device") || "{}");
      if (key in data) setState(data[key]);
    } catch {}
    const reset = () => setState(initial);
    window.addEventListener("aghsan-settings-reset", reset);
    return () => window.removeEventListener("aghsan-settings-reset", reset);
  }, [key]);
  return [
    state,
    (next) =>
      setState((old) => {
        const value = typeof next === "function" ? (next as (v: T) => T)(old) : next;
        try {
          const data = JSON.parse(localStorage.getItem("aghsan-device") || "{}");
          localStorage.setItem("aghsan-device", JSON.stringify({ ...data, [key]: value }));
        } catch {}
        return value;
      }),
  ];
}
