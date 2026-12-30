"use client";
import KeyboardPopover from "./KeyboardPopover";
import { useState } from "react";
import { Popover } from "radix-ui";
import { Palette } from "lucide-react";
import { usePreferences } from "../../features/preferences/preferences";
import { defaultFieldTextColor } from "../theme/colors";
import { messages } from "../i18n/translations";

const colors = [
  defaultFieldTextColor,
  "#202629",
  "#ffffff",
  "#808080",
  "#a13236",
  "#e36d24",
  "#f0bf42",
  "#4f8e71",
  "#207c73",
  "#2e74b5",
  "#6352a5",
  "#9d4777",
  "#865c40",
];
const valid = /^#[0-9a-f]{6}$/i;
export default function ColorField({
  value,
  onValueChange,
  disabled,
  "aria-label": label,
}: {
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const { t } = usePreferences();
  const [open, setOpen] = useState(false);
  const [hex, setHex] = useState("");
  const caption = label ?? t(messages.color);
  const choose = (next: string) => {
    if (!valid.test(next)) return;
    onValueChange(next);
    setOpen(false);
  };
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setHex(value);
        setOpen(next);
      }}
    >
      <Popover.Trigger
        type="button"
        className="field-menu-trigger color-field-trigger"
        aria-label={caption}
        disabled={disabled}
      >
        <span
          className="color-field-swatch"
          style={{ backgroundColor: valid.test(value) ? value : undefined }}
          aria-hidden="true"
        />
        <Palette size={16} aria-hidden="true" />
      </Popover.Trigger>
      <KeyboardPopover
        className="preference-menu color-field-options"
        align="start"
        sideOffset={4}
        collisionPadding={8}
      >
        <div className="color-field-palette">
          {colors.map((color) => (
            <button
              type="button"
              key={color}
              aria-label={color}
              title={color}
              aria-pressed={value.toLowerCase() === color}
              onClick={() => choose(color)}
              className="color-field-swatch"
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
        <div className="color-field-custom">
          <input
            aria-label={t(messages.customColor)}
            placeholder="#4f8e71"
            dir="ltr"
            maxLength={7}
            value={hex}
            onChange={(event) => setHex(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && valid.test(hex)) {
                event.preventDefault();
                choose(hex);
              }
            }}
          />
          <button
            type="button"
            className="button"
            disabled={!valid.test(hex)}
            onClick={() => choose(hex)}
          >
            {t(messages.appConfirmTitle)}
          </button>
        </div>
      </KeyboardPopover>
    </Popover.Root>
  );
}
