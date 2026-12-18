"use client";
import type { ReactNode } from "react";
import DataTranslationEditor from "../../../shared/ui/DataTranslationEditor";
import { messages } from "../../../shared/i18n/translations";
import type { NameVariants } from "../../../domain/library/localized-library-name";

export default function NameTranslationFields({
  name,
  variants,
  onChange,
  disabled,
  children,
}: {
  name: string;
  variants: NameVariants;
  onChange: (language: string, translated: string) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <DataTranslationEditor
      disabled={disabled}
      fields={name.trim() ? [{ key: "name", label: messages.name, source: name, limit: 200 }] : []}
      read={(_, code) => variants[code] || ""}
      apply={(edits) => edits.forEach(({ code, value }) => onChange(code, value.trim()))}
    >
      {children}
    </DataTranslationEditor>
  );
}
