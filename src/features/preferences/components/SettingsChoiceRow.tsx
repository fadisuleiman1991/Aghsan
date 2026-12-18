"use client";
import { useId, useState } from "react";
import { Check, type LucideIcon } from "lucide-react";
import ActionButton from "../../../shared/ui/ActionButton";

export default function SettingsChoiceRow<Value extends string>({
  icon: Icon,
  label,
  value,
  options,
  onChange,
}: {
  icon: LucideIcon;
  label: string;
  value: Value;
  options: ReadonlyArray<{ value: Value; label: string }>;
  onChange: (value: Value) => void;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="settings-choice-row">
      <ActionButton
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        <Icon aria-hidden="true" />
        <span>{label}</span>
      </ActionButton>
      <div
        id={panelId}
        className="settings-choice-list"
        role="group"
        aria-label={label}
        hidden={!open}
      >
        {options.map((option) => (
          <ActionButton
            key={option.value}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            <span>{option.label}</span>
            {option.value === value && <Check className="settings-selected" aria-hidden="true" />}
          </ActionButton>
        ))}
      </div>
    </div>
  );
}
