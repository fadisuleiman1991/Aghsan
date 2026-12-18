"use client";
import { Globe } from "lucide-react";
import { isLanguage, locales, supportedLanguages } from "../../../shared/i18n/locales";
import { usePreferences } from "../preferences";
import PreferenceMenu from "./PreferenceMenu";

export default function LanguageMenu({
  label,
  canManagePacks,
  disabled,
}: {
  label: string;
  canManagePacks: boolean;
  disabled: boolean;
}) {
  const { activeLanguage, languagePacks, setActiveLanguage } = usePreferences();
  return (
    <PreferenceMenu
      label={label}
      icon={Globe}
      value={canManagePacks || isLanguage(activeLanguage) ? activeLanguage : "ar"}
      groups={[
        supportedLanguages.map((value) => ({
          value,
          label: locales[value].name,
          language: value,
          direction: locales[value].direction,
        })),
        canManagePacks
          ? languagePacks.map((pack) => ({
              value: pack.code,
              label: pack.name,
              language: pack.code,
              direction: pack.direction,
            }))
          : [],
      ]}
      disabled={disabled}
      onChange={(value) => {
        if (value !== activeLanguage) setActiveLanguage(value);
      }}
    />
  );
}
