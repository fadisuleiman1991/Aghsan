"use client";
import SearchField from "../../../shared/ui/SearchField";
import { messages } from "../../../shared/i18n/translations";

export default function LibrarySearch({
  value,
  onValueChange,
  t,
  label,
  placeholder,
  clearLabel,
}: {
  value: string;
  onValueChange: (value: string) => void;
  t: (key: string) => string;
  label?: string;
  placeholder?: string;
  clearLabel?: string;
}) {
  return <SearchField value={value} onValueChange={onValueChange}
    label={label ?? t(messages.searchLibrary)}
    placeholder={placeholder ?? label ?? t(messages.searchTheLibrary)}
    clearLabel={clearLabel ?? t(messages.clearLibrarySearch)} />;
}
