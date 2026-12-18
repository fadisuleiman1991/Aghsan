"use client";
import FieldMenu from "./FieldMenu";
import { useContext } from "react";
import { createPortal } from "react-dom";
import { Languages } from "lucide-react";
import { DialogHeadingSlot } from "./Dialog";
import { locales, supportedLanguages } from "../i18n/locales";
import { usePreferences } from "../../features/preferences/preferences";

export function useDataLanguages() {
  const { languagePacks } = usePreferences();
  return [
    ...supportedLanguages.map((code) => ({
      code: String(code),
      name: locales[code].name,
      direction: locales[code].direction,
    })),
    ...languagePacks,
  ];
}

export default function DataLanguagePicker({
  label,
  placeholder,
  value,
  onChange,
  disabled,
  controls,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  controls?: string;
}) {
  const heading = useContext(DialogHeadingSlot);
  const languages = useDataLanguages();
  const picker = (
    <span
      className="icon-button language-shortcut data-translation-picker"
      data-active={!!value || undefined}
      aria-disabled={disabled || undefined}
      title={label}
    >
      <Languages size={18} aria-hidden="true" />
      <FieldMenu
        aria-label={label}
        aria-controls={controls}
        value={value}
        disabled={disabled}
        onValueChange={(fieldValue) => onChange(fieldValue)}
      >
        <option value="">{placeholder}</option>
        {languages.map((language) => (
          <option key={language.code} value={language.code} lang={language.code}>
            {language.name}
          </option>
        ))}
      </FieldMenu>
    </span>
  );
  return heading ? createPortal(picker, heading) : picker;
}

export function DataTranslationTrigger({
  label,
  active,
  disabled,
  controls,
  onClick,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  controls?: string;
  onClick: () => void;
}) {
  const heading = useContext(DialogHeadingSlot);
  const trigger = (
    <button
      type="button"
      className="icon-button data-translation-picker"
      data-active={active || undefined}
      aria-expanded={active}
      aria-controls={controls}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Languages size={18} aria-hidden="true" />
    </button>
  );
  return heading ? createPortal(trigger, heading) : trigger;
}
