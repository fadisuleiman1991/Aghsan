"use client";

import { FolderPlus } from "lucide-react";
import { useId } from "react";
import type { ComponentPropsWithoutRef } from "react";

type Props = Omit<ComponentPropsWithoutRef<"select">, "id"> & {
  label: string;
  createLabel: string;
  onCreate?: () => void;
};

export default function FolderPickerField({ label, children, createLabel, onCreate, disabled, ...select }: Props) {
  const id = useId();
  return (
    <div className="folder-picker-field">
      <label htmlFor={id}>{label}</label>
      <div className="folder-picker-controls">
        <select {...select} id={id} disabled={disabled}>{children}</select>
        {onCreate && (
          <button type="button" className="button folder-picker-create"
            aria-label={createLabel} aria-haspopup="dialog" disabled={disabled} onClick={onCreate}>
            <FolderPlus size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
