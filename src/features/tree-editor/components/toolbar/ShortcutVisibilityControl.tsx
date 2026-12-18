"use client";
import { Check, GitMerge, Link2, Link2Off, List } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import { shortcutDisplayModes } from "../../../../domain/trees/node-shortcuts";
import { messages as m } from "../../../../shared/i18n/translations";
import KeyboardPopover from "../../../../shared/ui/KeyboardPopover";
import ActionButton from "../../../../shared/ui/ActionButton";
import { useWorkspace } from "../../../../workspace/context";

export const shortcutModeLabels = {
  all: m.withNodeShortcuts,
  without: m.withoutNodeShortcuts,
  only: m.onlyNodeShortcuts,
  linked: m.nodeShortcutsWithOriginals,
};

export function ShortcutVisibilityOptions({ onChoose }: { onChoose?: () => void } = {}) {
  const { $tr, shortcutMode, setShortcutMode } = useWorkspace();
  return (
    <div
      className="shortcut-visibility-options"
      role="group"
      aria-label={$tr(m.nodeShortcutDisplay)}
    >
      {shortcutDisplayModes.map((mode) => (
        <ActionButton
          key={mode}
          aria-pressed={shortcutMode === mode}
          onClick={() => {
            setShortcutMode(mode);
            onChoose?.();
          }}
        >
          <Check
            size={16}
            aria-hidden="true"
            style={{ visibility: shortcutMode === mode ? "visible" : "hidden" }}
          />
          {$tr(shortcutModeLabels[mode])}
        </ActionButton>
      ))}
    </div>
  );
}

export default function ShortcutVisibilityControl() {
  const { $tr, canToggleNodeShortcuts, shortcutMode } = useWorkspace();
  const [open, setOpen] = useState(false);
  if (!canToggleNodeShortcuts) return null;
  const Icon =
    shortcutMode === "without"
      ? Link2Off
      : shortcutMode === "only"
        ? List
        : shortcutMode === "linked"
          ? GitMerge
          : Link2;
  const label = $tr(m.nodeShortcutDisplay) + " · " + $tr(shortcutModeLabels[shortcutMode]);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        type="button"
        className={"icon-button" + (shortcutMode !== "all" ? " active" : "")}
        data-node-shortcuts-toggle=""
        data-shortcut-mode={shortcutMode}
        aria-label={label}
        title={label}
      >
        <Icon size={16} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <KeyboardPopover
          className="preference-menu view-format-popover"
          align="start"
          sideOffset={4}
          aria-label={$tr(m.nodeShortcutDisplay)}
        >
          <ShortcutVisibilityOptions onChoose={() => setOpen(false)} />
        </KeyboardPopover>
      </Popover.Portal>
    </Popover.Root>
  );
}
