"use client";

import type { ReactNode } from "react";

/** Common labeled form field with trailing row actions. Callers own validation,
 * permissions, movement constraints and changes to their underlying model. */
export default function FieldActionRow({ id, label, children }: {
  id: string;
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="field-action-row" data-operation-group="">
      <label htmlFor={id}><span>{label}</span></label>
      <div className="field-control-actions">{children}</div>
    </div>
  );
}
