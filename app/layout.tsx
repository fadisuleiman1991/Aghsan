import type { Metadata } from "next";
import { headers } from "next/headers";
import { InstallAppProvider } from "../src/features/install/InstallApp";
import { translateText } from "../src/shared/i18n/i18n";
import { appShortTitles } from "../src/shared/i18n/install-copy";
import { messages } from "../src/shared/i18n/translations";
import { localeCss, languageFromHeader, getLocale } from "../src/shared/i18n/locales";
import { startupMaskCss, startupNoScriptCss, startupWatchdogScript } from "../src/shared/theme/startup-mask";
import { paletteCss } from "../src/shared/theme/colors";
import { Preferences } from "../src/features/preferences/preferences";
import "../src/shared/styles/globals.scss";
import "../src/features/install/install-app.css";
export async function generateMetadata(): Promise<Metadata> {
  const language = languageFromHeader((await headers()).get("accept-language"));
  const arabic = getLocale(language).direction === "rtl";
  return {
    title: getLocale(language).title,
    description: translateText(messages.workspaceDescription, language),
    manifest: arabic ? "/manifest-ar.webmanifest" : "/manifest.webmanifest",
    appleWebApp: { capable: true, title: appShortTitles[language], statusBarStyle: "default" },
    icons: {
      icon: "/favicon.svg",
      apple: [{ url: "/icons/aghsan-180.png", sizes: "180x180", type: "image/png" }],
    },
  };
}
export default async function Layout({ children }: { children: React.ReactNode }) {
  const language = languageFromHeader((await headers()).get("accept-language"));
  return (
    <html lang={language} dir={getLocale(language).direction} data-startup-pending="" suppressHydrationWarning>
      <head>
        <style id="startup-mask">{startupMaskCss}</style>
        <noscript><style>{startupNoScriptCss}</style></noscript>
        <script id="startup-watchdog" dangerouslySetInnerHTML={{__html: startupWatchdogScript}} />
        <style id="theme-palette">{paletteCss}</style>
        <style id="locale-settings">{localeCss}</style>
      </head>
      <body>
        <Preferences initialLanguage={language}><InstallAppProvider>{children}</InstallAppProvider></Preferences>
        <main id="startup-retry" role="alert">
          <p>{translateText(messages.unableToLoadPreferencesTryAgain, language)}</p>
          <a href="/">{translateText(messages.treeActivityRetry, language)}</a>
        </main>
      </body>
    </html>
  );
}
