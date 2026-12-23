"use client";
import { SettingsStore, useSettings } from "./settings-store";
import React, { createContext, useContext, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useState } from "react";
import { translateText } from "../../shared/i18n/i18n";
import { catalog, messages } from "../../shared/i18n/translations";
import type { LanguagePack } from "../../shared/i18n/language-packs";
import { startupRequestDeadline } from "../../infrastructure/browser/startup-request";
import { api } from "../../infrastructure/browser/workspace-api";
import { defaultLanguage, getLocale, isLanguage } from "../../shared/i18n/locales";
import type { Language } from "../../shared/i18n/locales";
export type { Language } from "../../shared/i18n/locales";
export type Theme = "dark" | "light" | "forest";
export function translate(text: string, language?: Language, values: unknown[] = []) {
  const lang =
    language ||
    (typeof document !== "undefined" && isLanguage(document.documentElement.lang)
      ? document.documentElement.lang
      : defaultLanguage);
  return translateText(text, lang, values);
}
const catalogIdsBySource = new Map<string, string[]>();
for (const [id, translation] of Object.entries(catalog)) {
  const keys = catalogIdsBySource.get(translation.ar);
  if (keys) keys.push(id);
  else catalogIdsBySource.set(translation.ar, [id]);
}
const packBase = (pack: LanguagePack): Language => (pack.direction === "rtl" ? "ar" : "en");
const noPacks: LanguagePack[] = [];
const noPrivateTranslations: Readonly<Record<string, string>> = Object.freeze({});
function packMessage(pack: LanguagePack | undefined, source: string, values: unknown[]) {
  if (!pack) return;
  for (const id of catalogIdsBySource.get(source) ?? []) {
    if (!Object.hasOwn(pack.messages, id)) continue;
    const translated = pack.messages[id];
    if (translated)
      return translated
        .replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)] ?? ""))
        .replaceAll("\\n", "\n");
  }
}

const Context = createContext({
  language: "ar" as Language,
  theme: "dark" as Theme,
  activeLanguage: "ar" as string,
  languagePacks: noPacks,
  dataDictionary: undefined as Readonly<Record<string, string>> | undefined,
  answerDictionaries: [] as readonly Readonly<Record<string, string>>[],
  finishWorkspaceStartup: () => {},
  setActiveLanguage: (_code: string) => {},
  installLanguagePack: async (_pack: unknown) => {},
  removeLanguagePack: async (_code: string) => {},
  setLanguage: (_v: Language) => {},
  setTheme: (_v: Theme) => {},
  t: (v: string, ...args: unknown[]) => v,
});
export function Preferences({ children, initialLanguage = defaultLanguage }: {
  children: React.ReactNode;
  initialLanguage?: Language;
}) {
  return (
    <SettingsStore>
      <PreferenceContent initialLanguage={initialLanguage}>{children}</PreferenceContent>
    </SettingsStore>
  );
}
function PreferenceContent({ children, initialLanguage }: { children: React.ReactNode; initialLanguage: Language }) {
  const settings = useSettings();
  const [language, setLanguage] = useState<Language>(initialLanguage),
    [theme, setTheme] = useState<Theme>("dark"),
    [ready, setReady] = useState(false);
  const [extraCode, setExtraCode] = useState<string | undefined>();
  const [workspaceRequired, setWorkspaceRequired] = useState(true);
  const [workspaceSettled, setWorkspaceSettled] = useState(false);
  const finishWorkspaceStartup = useCallback(() => setWorkspaceSettled(true), []);
  const [appliedLocale, setAppliedLocale] = useState<{owner:string|null; locale:unknown}>();
  const [packState, setPackState] = useState<{ owner: string; packs: LanguagePack[] }>();
  const accountOwner = settings.ready ? settings.owner : null;
  const ownerRef = useRef(accountOwner);
  ownerRef.current = accountOwner;
  const packRevision = useRef(0);
  const languagePacks =
    accountOwner && packState?.owner === accountOwner ? packState.packs : noPacks;
  const answerDictionaries = useMemo(
    () => languagePacks.flatMap((pack) => (pack.data ? [pack.data] : [])),
    [languagePacks],
  );
  const activePack = languagePacks.find((pack) => pack.code === extraCode);
  const baseLanguage = activePack ? packBase(activePack) : language;
  const activeLanguage = activePack?.code ?? language;
  useEffect(() => {
    if (!accountOwner) {
      setPackState(undefined);
      setExtraCode(undefined);
      return;
    }
    let current = true;
    const revision = packRevision.current;
    const deadline = startupRequestDeadline();
    const settle = (packs: LanguagePack[]) => {
      if (current && ownerRef.current === accountOwner && revision === packRevision.current)
        setPackState({owner:accountOwner,packs});
    };
    void api("/api/language-packs", undefined, "POST", deadline.signal).then(
      response => settle(Array.isArray(response?.packs) ? response.packs : []),
      () => settle([]),
    ).finally(deadline.finish);
    return () => {
      current = false;
    };
  }, [accountOwner]);
  function persistLocale(nextLanguage: Language, nextTheme: Theme, code?: string) {
    settings.set("account:locale", {
      language: nextLanguage,
      theme: nextTheme,
      ...(code ? { extraLanguage: code } : {}),
    });
  }
  function selectLanguage(code: string) {
    const pack = languagePacks.find((entry) => entry.code === code);
    const next = pack ? packBase(pack) : isLanguage(code) ? code : undefined;
    if (!next) return;
    setLanguage(next);
    setExtraCode(pack?.code);
    persistLocale(next, theme, pack?.code);
  }
  function requireOwner() {
    if (!accountOwner) throw Error(messages.signInFirst);
    return accountOwner;
  }
  function updatePacks(owner: string, update: (packs: LanguagePack[]) => LanguagePack[]) {
    if (ownerRef.current !== owner) throw Error(messages.languagePackFailed);
    packRevision.current++;
    setPackState((old) => ({ owner, packs: update(old?.owner === owner ? old.packs : []) }));
  }
  const savePack = (owner: string, pack: LanguagePack) =>
    updatePacks(owner, (old) => [...old.filter((current) => current.code !== pack.code), pack]);
  async function installLanguagePack(pack: unknown) {
    const owner = requireOwner();
    const response = await api("/api/language-packs", { action: "install", pack });
    if (!response?.pack) throw Error(messages.languagePackFailed);
    savePack(owner, response.pack);
  }
  async function removeLanguagePack(code: string) {
    const owner = requireOwner();
    await api("/api/language-packs", { action: "remove", code });
    updatePacks(owner, (old) => old.filter((pack) => pack.code !== code));
    if (extraCode === code) selectLanguage(language);
  }
  useEffect(() => {
    try {
      const lang = localStorage.getItem("aghsan-language"),
        mode = localStorage.getItem("aghsan-theme");
      if (isLanguage(lang)) setLanguage(lang);
      if (["dark", "light", "forest"].includes(mode || "")) setTheme(mode as Theme);
    } catch {}
    // Privacy/account-deletion pages have no workspace controller to signal.
    const path = typeof window !== "undefined" ? window.location?.pathname : undefined;
    if (typeof path === "string") setWorkspaceRequired(path.replace(/\/+$/, "") === "");
    setReady(true);
  }, []);
  const accountLocale = settings.values["account:locale"];
  const localeApplied = !settings.ready ||
    (appliedLocale?.owner === accountOwner && appliedLocale?.locale === accountLocale);
  const packSettled = !accountOwner || typeof accountLocale?.extraLanguage !== "string" ||
    packState?.owner === accountOwner;
  const startupSettled = ready && (!workspaceRequired || (workspaceSettled && localeApplied && packSettled));
  useLayoutEffect(() => {
    const locale = getLocale(baseLanguage);
    document.documentElement.lang = activeLanguage;
    document.documentElement.dir = locale.direction;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.localeBase = baseLanguage;
    document.title = packMessage(activePack, messages.siteTitle, []) ?? locale.title;
    // The mask disappears only after this same commit applied the actual locale
    // and theme; no intermediate/default-styled frame is revealed.
    if (startupSettled) {
      delete document.documentElement.dataset.startupPending;
      delete document.documentElement.dataset.startupFailed;
    }
    if (ready && (!settings.ready || localeApplied))
      try {
        localStorage.setItem("aghsan-language", language);
        localStorage.setItem("aghsan-theme", theme);
      } catch {}
  }, [language, baseLanguage, activeLanguage, activePack, theme, ready, startupSettled, settings.ready, localeApplied]);
  useEffect(() => {
    if (!settings.ready) return;
    const locale = accountLocale;
    setExtraCode(
      accountOwner && typeof locale?.extraLanguage === "string" ? locale.extraLanguage : undefined,
    );
    if (locale) {
      if (isLanguage(locale.language)) setLanguage(locale.language);
      if (["dark", "light", "forest"].includes(locale.theme)) setTheme(locale.theme);
    }
    setAppliedLocale({owner:accountOwner,locale});
  }, [settings.ready, accountOwner, accountLocale]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reset = () => {
      setLanguage(initialLanguage);
      setExtraCode(undefined);
      setTheme("dark");
    };
    window.addEventListener("aghsan-settings-reset", reset);
    return () => window.removeEventListener("aghsan-settings-reset", reset);
  }, [initialLanguage]);
  return (
    <Context.Provider
      value={{
        language: baseLanguage,
        activeLanguage,
        theme,
        languagePacks,
        dataDictionary: activePack ? (activePack.data ?? noPrivateTranslations) : undefined,
        answerDictionaries,
        finishWorkspaceStartup,
        setActiveLanguage: selectLanguage,
        installLanguagePack,
        removeLanguagePack,
        setLanguage: selectLanguage,
        setTheme: (v) => {
          setTheme(v);
          persistLocale(baseLanguage, v, activePack?.code);
        },
        t: (v, ...args) => packMessage(activePack, v, args) ?? translateText(v, baseLanguage, args),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const usePreferences = () => useContext(Context);
