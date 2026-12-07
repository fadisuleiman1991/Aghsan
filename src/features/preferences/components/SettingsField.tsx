import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Settings fields use the same icon-and-label rhythm as operation rows. */
export default function SettingsField({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="settings-field">
      <span className="settings-field-label">
        <Icon aria-hidden="true" />
        {label}
      </span>
      {children}
    </label>
  );
}
