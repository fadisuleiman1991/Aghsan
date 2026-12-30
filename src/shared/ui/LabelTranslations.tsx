"use client";
import type { ReactNode } from "react";
import DataTranslationEditor from "./DataTranslationEditor";
import {
  libraryName,
  updateLocalizedName,
  type LocalizedLibraryName,
} from "../../domain/library/localized-library-name";

export default function LabelTranslations({
  rows,
  label,
  limit,
  disabled,
  onChange,
  children,
  validateUpdates,
}: {
  rows: readonly { id: string; name: string; localizedName?: LocalizedLibraryName }[];
  label: string;
  limit: number;
  disabled?: boolean;
  onChange: (
    apply: (
      id: string,
      name: string,
      local?: LocalizedLibraryName,
    ) => LocalizedLibraryName | undefined,
  ) => void;
  children?: ReactNode;
  validateUpdates?: (apply: (
    id: string,name: string,local?: LocalizedLibraryName,
  ) => LocalizedLibraryName | undefined) => string | undefined;
}) {
  const sources = rows.filter((row) => row.name.trim());
  return (
    <DataTranslationEditor
      disabled={disabled}
      fields={sources.map((row) => ({
        key: row.id,
        label,
        source: row.name.trim(),
        limit,
        local: row.localizedName,
      }))}
      read={(field, code) =>
        libraryName({ name: field.source, localizedName: field.local }, code, "")
      }
      validateEdits={validateUpdates?edits=>validateUpdates((id,name,local)=>
        edits.reduce((result,edit)=>edit.field.key===id&&edit.field.source===name.trim()
          ?updateLocalizedName(name,result,edit.code,edit.value):result,local)):undefined}
      apply={(edits) => {
        onChange((id, name, local) =>
          edits.reduce(
            (result, edit) =>
              edit.field.key === id && edit.field.source === name.trim()
                ? updateLocalizedName(name, result, edit.code, edit.value)
                : result,
            local,
          ),
        );
      }}
    >
      {children}
    </DataTranslationEditor>
  );
}
