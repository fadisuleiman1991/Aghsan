import { catalog, documentContentsTitles, languageNames } from "./translations";
export const defaultLanguage = "en" as const;
export const supportedLanguages = ["ar", "en", "de"] as const;
export type Language = (typeof supportedLanguages)[number];
const ordinalLocales: Record<Language, string> = { ar: "ar-EG", en: "en", de: "en" };
export function formatOrdinal(value: number, language: Language) {
  return new Intl.NumberFormat(ordinalLocales[language], { useGrouping: false }).format(value);
}

export const fontStacks = {
  arabic: '"Aghsan Arabic", "Aghsan Latin", Tahoma, Arial, sans-serif',
  latin: '"Aghsan Latin", "Aghsan Arabic", system-ui, -apple-system, "Segoe UI", sans-serif',
  code: 'ui-monospace, "Cascadia Code", Consolas, "Aghsan Arabic", monospace',
};
export const locales: Record<
  Language,
  {
    name: string;
    direction: "rtl" | "ltr";
    title: string;
    contentsTitle: string;
    fontStack: string;
    documentFont: string;
    chevronPosition: string;
    sidebarShadow: string;
  }
> = {
  ar: {
    name: languageNames.ar,
    direction: "rtl",
    title: catalog.siteTitle.ar,
    contentsTitle: documentContentsTitles.ar,
    fontStack: fontStacks.arabic,
    documentFont: "Tahoma",
    chevronPosition: "0.75rem center",
    sidebarShadow: "-10px",
  },
  en: {
    name: languageNames.en,
    direction: "ltr",
    title: catalog.siteTitle.en,
    contentsTitle: documentContentsTitles.en,
    fontStack: fontStacks.latin,
    documentFont: "Arial",
    chevronPosition: "calc(100% - 0.75rem) center",
    sidebarShadow: "10px",
  },
  de: {
    name: languageNames.de,
    direction: "ltr",
    title: catalog.siteTitle.de,
    contentsTitle: documentContentsTitles.de,
    fontStack: fontStacks.latin,
    documentFont: "Arial",
    chevronPosition: "calc(100% - 0.75rem) center",
    sidebarShadow: "10px",
  },
};
export function isLanguage(value: unknown): value is Language {
  return supportedLanguages.includes(value as Language);
}
/** Resolve the first supported language the browser actually accepts. */
export function languageFromHeader(header: string | null): Language {
  const candidates = (header ?? "").split(",").map((part) => {
    const [tag, ...params] = part.trim().toLowerCase().split(";");
    const weight = params.map((value) => value.trim()).find((value) => value.startsWith("q="));
    return { base: tag.split("-")[0], quality: weight ? Number(weight.slice(2)) : 1 };
  });
  const choice = candidates
    .filter(({ base, quality }) => quality > 0 && quality <= 1 && isLanguage(base))
    .sort((a, b) => b.quality - a.quality)[0]?.base;
  return isLanguage(choice) ? choice : defaultLanguage;
}

export function getLocale(value: unknown) {
  return locales[isLanguage(value) ? value : defaultLanguage];
}
export const localeVariableNames = [
  "app-font-stack",
  "app-code-font-stack",
  "select-chevron-position",
  "sidebar-shadow-offset",
];
export const localeCss =
  `@font-face{font-family:"Aghsan Arabic";src:local("Noto Sans Arabic"),local("Tahoma"),local("Arial");unicode-range:U+0600-06FF,U+0750-077F,U+0870-089F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF,U+1EE00-1EEFF;font-display:swap}@font-face{font-family:"Aghsan Latin";src:local("Segoe UI"),local("Roboto"),local("Arial");unicode-range:U+0000-024F,U+1E00-1EFF,U+2000-206F;font-display:swap}` +
  supportedLanguages
    .map(
      (lang) =>
        `html:lang(${lang}),html[data-locale-base="${lang}"]{--app-font-stack:${locales[lang].fontStack};--app-code-font-stack:${fontStacks.code};--select-chevron-position:${locales[lang].chevronPosition};--sidebar-shadow-offset:${locales[lang].sidebarShadow};}`,
    )
    .join("");
