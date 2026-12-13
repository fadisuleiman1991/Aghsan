"use client";
import FieldMenu from "../../../shared/ui/FieldMenu";
import {
  isLanguage,
  locales,
  supportedLanguages,
} from "../../../shared/i18n/locales";
import { usePreferences } from "../preferences";

/** Keep the header shortcut and the full settings dialog on the same language list. */
export default function LanguageSelect({
  label,
  canManagePacks,
  disabled = false,
}: {
  label: string;
  canManagePacks: boolean;
  disabled?: boolean;
}) {
  const { activeLanguage, languagePacks, setActiveLanguage } = usePreferences();
  return (
    <FieldMenu
      aria-label={label}
      title={label}
      value={
        canManagePacks || isLanguage(activeLanguage) ? activeLanguage : "ar"
      }
      disabled={disabled}
      onValueChange={fieldValue => setActiveLanguage(fieldValue)}
    >
      {supportedLanguages.map((lang) => (
        <option key={lang} value={lang}>
          {locales[lang].name}
        </option>
      ))}
      {canManagePacks &&
        languagePacks.map((pack) => (
          <option
            key={pack.code}
            value={pack.code}
            lang={pack.code}
            dir={pack.direction}
          >
            {pack.name}
          </option>
        ))}
    </FieldMenu>
  );
}
