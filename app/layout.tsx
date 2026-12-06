import { messages } from "./translations";
import { localeCss, defaultLanguage, getLocale } from "./lib/locales";
import { paletteCss } from "./lib/colors";
import { Preferences } from "./preferences";
import "./globals.scss";
export const metadata = {
  title: getLocale(defaultLanguage).title,
  description: messages.workspaceDescription,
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
