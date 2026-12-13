"use client";
import { useWorkspace } from "../../../workspace/context";
import { messages } from "../../../shared/i18n/translations";
import type { Theme } from "../preferences";
import PreferenceMenu from "./PreferenceMenu";
import { themeOptions } from "./theme-options";

export default function ThemeOptions({ showLabel = false }: { showLabel?: boolean }) {
  const { $tr, theme, setTheme, busy } = useWorkspace();
  const choices = (Object.keys(themeOptions) as Theme[]).map((value) => ({
    value,
    icon: themeOptions[value].icon,
    label: $tr(themeOptions[value].label),
  }));
  return (
    <PreferenceMenu
      label={$tr(messages.interfaceTheme)}
      icon={themeOptions[theme].icon}
      value={theme}
      groups={[choices]}
      onChange={(value) => {
        if (value !== theme && Object.hasOwn(themeOptions, value)) setTheme(value as Theme);
      }}
      showLabel={showLabel}
      disabled={busy}
    />
  );
}
