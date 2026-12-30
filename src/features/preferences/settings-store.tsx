"use client";
import { startupRequestDeadline } from "../../infrastructure/browser/startup-request";
import { applyPreferenceReset, parsePreferenceReset, type PreferenceResetItem } from "../../shared/preferences/reset-preferences";
import { parsePortableSettings, portablePreferenceChanges, readPortableDeviceSettings, type PortableSettings, type TransferMode } from "../../shared/preferences/portable-settings";
import { validPreferenceKey } from "../../shared/preferences/preference-keys";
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
  reset: async (_selection: readonly PreferenceResetItem[]) => {},
  resetTree: async (_treeId: string, _selection: readonly PreferenceResetItem[]) => {},
  importPortableSettings: async (_bundle: PortableSettings, _mode: TransferMode, _treeId?: string): Promise<void> => { throw Error(messages.unableToSavePreferences); },
});
export function SettingsStore({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState({
    owner: null as string | null,
    ready: false,
    values: {} as Values,
    error: "",
  });
  const current = useRef(state);
  const resetting = useRef(false);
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
    if (!s.ready || resetting.current) return;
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
  const resetSelected = useCallback(async (selection: readonly PreferenceResetItem[], treeId?: string) => {
    const chosen = parsePreferenceReset(selection, treeId);
    if (!chosen || !current.current.ready || resetting.current) return;
    if (treeId && !/^[a-zA-Z0-9_-]+$/.test(treeId)) return;
    const owner = current.current.owner, gen = generation.current;
    const cacheKey = "aghsan-settings:" + (owner || "guest");
    const outboxKey = "aghsan-outbox:" + (owner || "guest");
    resetting.current = true;
    try {
      // Finish all prior writes rather than discarding unselected/partially reset values.
      timers.current.forEach(clearTimeout);
      timers.current.clear();
      await queue.current.catch(() => {});
      if (current.current.owner !== owner || generation.current !== gen) return;
      let pending: Values = {};
      try { pending = JSON.parse(localStorage.getItem(outboxKey) || "{}"); } catch {}
      const values = applyPreferenceReset(current.current.values, chosen, treeId);
      if (owner) {
        for (const [key, value] of Object.entries(pending)) {
          if (!validPreferenceKey(key)) continue;
          if (current.current.owner !== owner || generation.current !== gen) return;
          const response = await fetch("/api/preferences", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ owner, key, value }),
          });
          if (!response.ok) throw Error(messages.unableToSavePreferences);
          delete pending[key];
          try { localStorage.setItem(outboxKey, JSON.stringify(pending)); } catch {}
        }
        const response = await fetch("/api/preferences", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: treeId ? "resetTree" : "reset", owner, treeId, selection: chosen }),
        });
        if (!response.ok) throw Error(messages.unableToSavePreferences);
        const { changes } = await response.json() as { changes?: Values };
        if (changes && typeof changes === "object") for (const [key, value] of Object.entries(changes)) {
          if (value === null) delete values[key]; else values[key] = value;
        }
      }
      if (current.current.owner !== owner || generation.current !== gen) return;
      try {
        localStorage.setItem(cacheKey, JSON.stringify(values));
        localStorage.setItem(outboxKey, JSON.stringify(pending));
        const legacyPrefix = "aghsan-columns-v1:" + (owner || "guest") + ":";
        if (chosen.includes("columns")) {
          const keys: string[] = [];
          for (let i=0; i<localStorage.length; i++) {
            const key=localStorage.key(i)!;
            if (treeId ? key === legacyPrefix + treeId : key.startsWith(legacyPrefix)) keys.push(key);
          }
          keys.forEach(key=>localStorage.removeItem(key));
        }
        if (!treeId && chosen.includes("library")) localStorage.removeItem("aghsan-library-view:" + (owner || "guest"));
        if (!treeId && chosen.includes("locale")) {
          localStorage.removeItem("aghsan-language"); localStorage.removeItem("aghsan-theme");
        }
        if (!treeId && chosen.includes("device")) {
          localStorage.removeItem("aghsan-device"); localStorage.removeItem("aghsan-update-snooze");
        }
      } catch {}
      current.current = { ...current.current, values, error: "" };
      setState(current.current);
      if (!treeId && chosen.includes("locale")) window.dispatchEvent(new Event("aghsan-locale-reset"));
      if (!treeId && chosen.includes("device")) window.dispatchEvent(new Event("aghsan-device-reset"));
    } catch (error) {
      if (current.current.owner === owner && generation.current === gen) setState(old => ({ ...old, error: messages.unableToSyncPreferencesChangesAreSaved }));
      throw error;
    } finally { resetting.current = false; }
  }, []);
  const importPortableSettings = useCallback(async (bundle: PortableSettings, mode: TransferMode, treeId?: string) => {
    const clean = parsePortableSettings(bundle, treeId === undefined ? "application" : "tree");
    if (!current.current.ready || resetting.current) throw Error(messages.unableToSavePreferences);
    // Validate the entire incoming file before cancelling timers or changing persisted state.
    portablePreferenceChanges(current.current.values, clean, mode, treeId);
    const owner = current.current.owner, gen = generation.current;
    const cacheKey = "aghsan-settings:" + (owner || "guest"), outboxKey = "aghsan-outbox:" + (owner || "guest");
    const stillCurrent = () => current.current.owner === owner && generation.current === gen;
    resetting.current = true;
    try {
      timers.current.forEach(clearTimeout);
      timers.current.clear();
      await queue.current.catch(() => {});
      if (!stillCurrent()) throw Error(messages.unableToSavePreferences);
      let pending: Values = {};
      try { pending = JSON.parse(localStorage.getItem(outboxKey) || "{}"); } catch {}
      const values = {...current.current.values};
      const changes = portablePreferenceChanges(values, clean, mode, treeId);
      for (const [key,value] of Object.entries(changes)) {
        if (value === undefined) delete values[key]; else values[key] = value;
      }
      if (owner) {
        for (const [key,value] of Object.entries(pending)) {
          if (!validPreferenceKey(key)) continue;
          if (!stillCurrent()) throw Error(messages.unableToSavePreferences);
          const response = await fetch("/api/preferences", {
            method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({owner,key,value}),
          });
          if(!response.ok) throw Error(messages.unableToSavePreferences);
          delete pending[key];
          try { localStorage.setItem(outboxKey,JSON.stringify(pending)); } catch {}
        }
        const response = await fetch("/api/preferences", {
          method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({action:"importSettings",owner,bundle:clean,mode,treeId}),
        });
        if(!response.ok) throw Error(messages.unableToSavePreferences);
        const result = await response.json() as {changes:Values;removed:string[]};
        for(const [key,value] of Object.entries(result.changes)) {
          if(result.removed.includes(key)) delete values[key]; else values[key]=value;
        }
      }
      if (!stillCurrent()) throw Error(messages.unableToSavePreferences);
      try {
        localStorage.setItem(cacheKey,JSON.stringify(values));
        localStorage.setItem(outboxKey,JSON.stringify(pending));
        if(treeId!==undefined) {
          if(mode==="replace"||Object.hasOwn(clean.values,"columns")) localStorage.removeItem("aghsan-columns-v1:"+(owner||"guest")+":"+treeId);
          if(mode==="replace"||Object.hasOwn(clean.values,"operationsColumns")) localStorage.removeItem("aghsan-operations-columns-v1:"+(owner||"guest")+":"+treeId);
        }
        if(treeId===undefined&&(mode==="replace"||Object.hasOwn(clean.values,"library"))) localStorage.removeItem("aghsan-library-view:"+(owner||"guest"));
        if(treeId===undefined&&(mode==="replace"||Object.hasOwn(clean.values,"locale"))) {
          localStorage.removeItem("aghsan-language");localStorage.removeItem("aghsan-theme");
        }
        if(treeId===undefined&&(mode==="replace"||clean.device!==undefined)) {
          const device = mode==="merge"?{...readPortableDeviceSettings(),...clean.device}:clean.device??{};
          localStorage.setItem("aghsan-device",JSON.stringify(device));
        }
      } catch {}
      current.current = {...current.current,values,error:""};
      setState(current.current);
      if (treeId===undefined&&mode==="replace") window.dispatchEvent(new Event("aghsan-locale-reset"));
      if (treeId===undefined&&(mode==="replace"||clean.device!==undefined)) window.dispatchEvent(new Event("aghsan-device-import"));
    } catch (error) {
      if(stillCurrent())setState(old=>({...old,error:messages.unableToSyncPreferencesChangesAreSaved}));
      throw error;
    }finally{resetting.current=false;}
  }, []);
  const reset = useCallback((selection: readonly PreferenceResetItem[]) => resetSelected(selection), [resetSelected]);
  const resetTree = useCallback((treeId: string, selection: readonly PreferenceResetItem[]) => resetSelected(selection, treeId), [resetSelected]);
  return (
    <Context.Provider
      value={{ ...state, provided: true, isolated: false, load, set, adoptSaved, reset, resetTree, importPortableSettings }}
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
        reset: async (selection) => { setValues(old => applyPreferenceReset(old, selection)); },
        resetTree: async (id, selection) => { setValues(old => applyPreferenceReset(old, selection, id)); },
        importPortableSettings: async (bundle, mode, id) => {
          const changes=portablePreferenceChanges(values,bundle,mode,id);
          setValues(old=>{const next={...old};for(const [key,value] of Object.entries(changes)){if(value===undefined)delete next[key];else next[key]=value;}return next;});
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
    const loadImported = () => {
      try { const data=JSON.parse(localStorage.getItem("aghsan-device")||"{}");setState(Object.hasOwn(data,key)?data[key]:initial); } catch {setState(initial);}
    };
    const target = typeof window === "undefined" ? undefined : window;
    target?.addEventListener?.("aghsan-device-reset", reset);
    target?.addEventListener?.("aghsan-device-import",loadImported);
    return () => {target?.removeEventListener?.("aghsan-device-reset", reset);target?.removeEventListener?.("aghsan-device-import",loadImported);};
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
