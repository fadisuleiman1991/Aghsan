"use client";
import type { ReactNode } from "react";

export default function BulkField({
  label,
  enabled,
  locked,
  onToggle,
  children,
}: {
  label: string;
  enabled: boolean;
  locked?: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="bulk-field">
      <label className="bulk-field-title">
        <input type="checkbox" checked={enabled && !locked} disabled={locked} onChange={onToggle} />
        {label}
      </label>
      {enabled && !locked && children}
    </div>
  );
}
