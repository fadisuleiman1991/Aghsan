import type { Metadata } from "next";
import { messages } from "../src/shared/i18n/translations";
import { localeCss, defaultLanguage, getLocale } from "../src/shared/i18n/locales";
import { paletteCss } from "../src/shared/theme/colors";
import { Preferences } from "../src/features/preferences/preferences";
import "../src/shared/styles/globals.scss";
export const metadata: Metadata = {
  title: getLocale(defaultLanguage).title,
  description: messages.workspaceDescription,
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Aghsan", statusBarStyle: "default" },
  icons: {
    icon: "/favicon.svg",
    apple: [{ url: "/icons/aghsan-180.png", sizes: "180x180", type: "image/png" }],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={defaultLanguage} dir={getLocale(defaultLanguage).direction}>
      <head>
        <style id="theme-palette">{paletteCss}</style>
        <style id="locale-settings">{localeCss}</style>
      </head>
      <body>
        <Preferences>{children}</Preferences>
      </body>
    </html>
  );
}
