"use client";
import { Check } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import { themeOptions } from "./theme-options";
import type { Theme } from "../preferences";
import ActionButton from "../../../shared/ui/ActionButton";

export default function ThemeOptions() {
  const { $tr, theme, setTheme, closeModal } = useWorkspace();
  return (
    <div className="operation-menu embedded settings-options">
      {(Object.keys(themeOptions) as Theme[]).map((value) => {
        const { label, icon: Icon } = themeOptions[value];
        return (
          <ActionButton
            key={value}
            aria-pressed={theme === value}
            onClick={() => {
              setTheme(value);
              closeModal();
            }}
          >
            <Icon aria-hidden="true" />
            {$tr(label)}
            {theme === value && (
              <Check className="settings-selected" aria-hidden="true" />
            )}
          </ActionButton>
        );
      })}
    </div>
  );
}
