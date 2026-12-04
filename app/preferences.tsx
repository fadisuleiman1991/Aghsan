"use client";
import { SettingsStore, useSettings } from "./settings-store";
import React, { createContext, useContext, useEffect, useState } from "react";
import { translateText } from "./lib/i18n";
import { getLocale, isLanguage } from "./lib/locales";
import type { Language } from "./lib/locales";
export type { Language } from "./lib/locales";
export type Theme = "dark" | "light" | "forest";
export function translate(
  text: string,
  language?: Language,
  values: unknown[] = [],
) {
  const lang =
    language ||
    (typeof document !== "undefined" &&
    isLanguage(document.documentElement.lang)
      ? document.documentElement.lang
      : "ar");
  return translateText(text, lang, values);
}
const Context = createContext({
  language: "ar" as Language,
  theme: "dark" as Theme,
  setLanguage: (_v: Language) => {},
  setTheme: (_v: Theme) => {},
  t: (v: string, ...args: unknown[]) => v,
});
export function Preferences({ children }: { children: React.ReactNode }) {
  return (
    <SettingsStore>
      <PreferenceContent>{children}</PreferenceContent>
    </SettingsStore>
  );
}
function PreferenceContent({ children }: { children: React.ReactNode }) {
  const settings = useSettings();
  const [language, setLanguage] = useState<Language>("ar"),
    [theme, setTheme] = useState<Theme>("dark"),
    [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const lang = localStorage.getItem("aghsan-language"),
        mode = localStorage.getItem("aghsan-theme");
      if (isLanguage(lang)) setLanguage(lang);
      if (["dark", "light", "forest"].includes(mode || ""))
        setTheme(mode as Theme);
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    const locale = getLocale(language);
    document.documentElement.lang = language;
    document.documentElement.dir = locale.direction;
    document.documentElement.dataset.theme = theme;
    document.title = locale.title;
    if (ready)
      try {
        localStorage.setItem("aghsan-language", language);
        localStorage.setItem("aghsan-theme", theme);
      } catch {}
  }, [language, theme, ready]);
  useEffect(() => {
    if (!settings.ready) return;
    const locale = settings.values["account:locale"];
    if (locale) {
      if (isLanguage(locale.language)) setLanguage(locale.language);
      if (["dark", "light", "forest"].includes(locale.theme))
        setTheme(locale.theme);
    }
  }, [settings.ready, settings.owner, settings.values["account:locale"]]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reset = () => {
      setLanguage("ar");
      setTheme("dark");
    };
    window.addEventListener("aghsan-settings-reset", reset);
    return () => window.removeEventListener("aghsan-settings-reset", reset);
  }, []);
  return (
    <Context.Provider
      value={{
        language,
        theme,
        setLanguage: (v) => {
          setLanguage(v);
          settings.set("account:locale", { language: v, theme });
        },
        setTheme: (v) => {
          setTheme(v);
          settings.set("account:locale", { language, theme: v });
        },
        t: (v, ...args) => translateText(v, language, args),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const usePreferences = () => useContext(Context);
