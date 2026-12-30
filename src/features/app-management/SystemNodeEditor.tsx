"use client";
import {CompactField} from "../../shared/ui/CompactField";
import { useState } from "react";
import Dialog from "../../shared/ui/Dialog";
import FieldMenu from "../../shared/ui/FieldMenu";
import ConfirmationContent from "../../shared/ui/ConfirmationContent";
import { messages as m } from "../../shared/i18n/translations";
import { getLocale, type Language } from "../../shared/i18n/locales";
import { usePreferences, type Theme } from "../preferences/preferences";
import { useSavedState, useSettings } from "../preferences/settings-store";
import type { MotionMode } from "../../shared/motion/motion";
import type { LibraryView } from "../library/library-view";
import { managedShortcutHint } from "../tree-editor/editor-shortcuts";
import type { Node } from "../../domain/trees/model";
import type { Binding } from "./system-tree-model";
import {
  normalizeManagementConfig,
  type ShortcutChoice,
  type ToolbarSize,
  type Utility,
  type DesktopGroup,
  type ManagementConfig,
} from "../../shared/preferences/management-config";
import { useManagementConfig } from "./useManagementConfig";
import { commandNames, groupNames, utilityNames } from "./catalog";

function place<T extends string>(source: readonly T[], item: T, position: number) {
  const next = source.filter((value) => value !== item);
  next.splice(Math.max(0, Math.min(position, next.length)), 0, item);
  return next;
}

export default function SystemNodeEditor({
  node,
  binding,
  onClose,
  onApplied,
}: {
  node: Node;
  binding: Binding;
  onClose: () => void;
  onApplied: () => void;
}) {
  const { config, save } = useManagementConfig();
  const preferences = useSettings();
  const { t, theme, activeLanguage, languagePacks, setActiveLanguage, setTheme } = usePreferences();
  const [motion, setMotion] = useSavedState<MotionMode>("account:motion", "auto");
  const [library, setLibrary] = useSavedState<LibraryView>("account:library", "folders");
  const [draft, setDraft] = useState<ManagementConfig>(config);
  const [value, setValue] = useState(
    binding.kind === "setting"
      ? String({ theme, locale: activeLanguage, motion, library }[binding.id])
      : "",
  );
  const [size, setSize] = useState<ToolbarSize>("desktop");
  const options: [string, string][] =
    binding.kind !== "setting"
      ? []
      : binding.id === "theme"
        ? (["dark", "light", "forest"] as const).map((key) => [key, t(m[key])])
        : binding.id === "locale"
          ? [
              ...(["ar", "en", "de"] as Language[]).map((lang): [string, string] => [
                lang,
                getLocale(lang).name,
              ]),
              ...languagePacks.map((pack): [string, string] => [pack.code, pack.name]),
            ]
          : binding.id === "motion"
            ? [
                ["auto", t(m.automaticFollowingDeviceSettings)],
                ["off", t(m.turnAnimationsOff)],
              ]
            : (["folders", "type", "visibility"] as const).map((key) => [key, t(m[key])]);
  const id = binding.id;
  const position = (list: readonly (DesktopGroup | Utility)[], update: (to: number) => void) => (
    <CompactField label={t(m.systemPosition)}>
              <FieldMenu
        aria-label={t(m.systemPosition)}
        value={String(list.indexOf(id as DesktopGroup | Utility))}
        onValueChange={(next) => update(Number(next))}
      >
        {list.map((_, n) => (
          <option key={n} value={String(n)}>
            {String(n + 1)}
          </option>
        ))}
      </FieldMenu>
    </CompactField>
  );
  function apply() {
    if (!preferences.ready) return;
    if (binding.kind === "setting") {
      if (binding.id === "theme") setTheme(value as Theme);
      else if (binding.id === "locale") setActiveLanguage(value);
      else if (binding.id === "motion") setMotion(value as MotionMode);
      else setLibrary(value as LibraryView);
    } else if (binding.kind === "shortcut") {
      // Update just this command so saving a shortcut never overwrites a layout.
      save((previous) => {
        const next = normalizeManagementConfig(previous);
        const choice = draft.shortcuts[binding.id];
        if (
          choice &&
          choice !== "default" &&
          (!choice.startsWith("digit") ||
            !Object.entries(next.shortcuts).some(
              ([id, key]) => id !== binding.id && key === choice,
            ))
        )
          next.shortcuts[binding.id] = choice;
        else if (!choice || choice === "default") delete next.shortcuts[binding.id];
        return next;
      });
    } else save(draft);
    onApplied();
    onClose();
  }
  return (
    <Dialog open title={node.name} className="modal system-node-editor" onCloseRequest={onClose}>
      <ConfirmationContent
        question={node.description}
        confirmLabel={t(
          binding.kind === "group" || binding.kind === "utility" ? m.saveChanges : m.manageApply,
        )}
        cancelLabel={t(m.cancel)}
        confirmDisabled={!preferences.ready}
        onConfirm={apply}
        onCancel={onClose}
        details={
          <div className="form-grid system-node-editor-fields">
            {binding.kind === "group" && (
              <>
                {position(draft.groups, (next) =>
                  setDraft({ ...draft, groups: place(draft.groups, binding.id, next) }),
                )}
                <ol className="system-order-preview">
                  {draft.groups.map((group) => (
                    <li key={group} aria-current={group === binding.id || undefined}>
                      {t(groupNames[group])}
                    </li>
                  ))}
                </ol>
              </>
            )}
            {binding.kind === "utility" && (
              <>
                <CompactField label={t(m.displaySettings)}>
              <FieldMenu
                    aria-label={t(m.displaySettings)}
                    value={size}
                    onValueChange={(key) => setSize(key as ToolbarSize)}
                  >
                    <option value="desktop">{t(m.manageDesktop)}</option>
                    <option value="compact">{t(m.manageCompact)}</option>
                  </FieldMenu>
                </CompactField>
                <label>
                  <input
                    type="checkbox"
                    checked={!draft.hidden[size].includes(binding.id)}
                    onChange={(event) => {
                      const hidden = draft.hidden[size].filter((key) => key !== binding.id);
                      if (!event.target.checked) hidden.push(binding.id);
                      setDraft({ ...draft, hidden: { ...draft.hidden, [size]: hidden } });
                    }}
                  />
                  {t(m.manageShow)}
                </label>
                {position(draft.utilities[size], (next) =>
                  setDraft({
                    ...draft,
                    utilities: {
                      ...draft.utilities,
                      [size]: place(draft.utilities[size], binding.id, next),
                    },
                  }),
                )}
                <ol className="system-order-preview">
                  {draft.utilities[size]
                    .filter((id) => !draft.hidden[size].includes(id))
                    .map((utility) => (
                      <li key={utility} aria-current={utility === binding.id || undefined}>
                        {t(utilityNames[utility])}
                      </li>
                    ))}
                </ol>
              </>
            )}
            {binding.kind === "shortcut" && (
              <CompactField label={t(m.systemNodeShortcut)}>
              <FieldMenu
                  aria-label={t(m.systemNodeShortcut)}
                  value={draft.shortcuts[binding.id] ?? "default"}
                  onValueChange={(next) => {
                    const shortcuts = { ...draft.shortcuts };
                    if (next === "default") delete shortcuts[binding.id];
                    else shortcuts[binding.id] = next as ShortcutChoice;
                    setDraft({ ...draft, shortcuts });
                  }}
                >
                  {managedShortcutHint(binding.id, {}) ? (
                    <>
                      <option value="default">
                        {t(m.manageShortcutDefault, managedShortcutHint(binding.id, {}))}
                      </option>
                      <option value="off">{t(m.manageShortcutOff)}</option>
                    </>
                  ) : (
                    <option value={draft.shortcuts[binding.id] === "off" ? "off" : "default"}>
                      {t(m.manageShortcutOff)}
                    </option>
                  )}
                  {Array.from({ length: 9 }, (_, i) => {
                    const key = `digit${i + 1}` as ShortcutChoice;
                    const occupied = Object.entries(draft.shortcuts).find(
                      ([name, choice]) => name !== binding.id && choice === key,
                    )?.[0] as keyof typeof commandNames | undefined;
                    return (
                      <option key={key} value={key} disabled={!!occupied}>
                        {"Alt+Shift+" +
                          (i + 1) +
                          (occupied
                            ? " · " + t(m.manageShortcutUsed, t(commandNames[occupied]))
                            : "")}
                      </option>
                    );
                  })}
                </FieldMenu>
              </CompactField>
            )}
            {binding.kind === "setting" && (
              <CompactField label={t(m.systemNodeValue)}>
              <FieldMenu aria-label={t(m.systemNodeValue)} value={value} onValueChange={setValue}>
                  {options.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </FieldMenu>
              </CompactField>
            )}
          </div>
        }
      />
    </Dialog>
  );
}
