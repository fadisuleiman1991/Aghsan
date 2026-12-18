"use client";

import FieldMenu from "../../../shared/ui/FieldMenu";
import { FolderPlus } from "lucide-react";
import { useId } from "react";
import type { FieldMenuProps } from "../../../shared/ui/FieldMenu";

type Props = Omit<FieldMenuProps, "id"> & {
  label: string;
  createLabel: string;
  onCreate?: () => void;
};

export default function FolderPickerField({
  label,
  children,
  createLabel,
  onCreate,
  disabled,
  ...select
}: Props) {
  const id = useId();
  return (
    <div className="folder-picker-field">
      <label htmlFor={id}>{label}</label>
      <div className="folder-picker-controls">
        <FieldMenu {...select} id={id} disabled={disabled}>
          {children}
        </FieldMenu>
        {onCreate && (
          <button
            type="button"
            className="button folder-picker-create"
            aria-label={createLabel}
            aria-haspopup="dialog"
            disabled={disabled}
            onClick={onCreate}
          >
            <FolderPlus size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
