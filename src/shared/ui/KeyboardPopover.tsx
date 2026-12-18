"use client";
import type { ComponentProps } from "react";
import { Popover } from "radix-ui";
import { closedMenuTrigger, directionKey, navigateRegion } from "./focus-controls";
import { handleFieldEscape } from "./focus-field-exit";

export default function KeyboardPopover({
  onKeyDown,
  onKeyDownCapture,
  onEscapeKeyDown,
  ...props
}: ComponentProps<typeof Popover.Content>) {
  return (
    <Popover.Content
      {...props}
      {...keyboardPopoverProps({ onKeyDown, onKeyDownCapture, onEscapeKeyDown })}
    />
  );
}

export function keyboardPopoverProps({
  onKeyDown,
  onKeyDownCapture,
  onEscapeKeyDown,
}: Pick<
  ComponentProps<typeof Popover.Content>,
  "onKeyDown" | "onKeyDownCapture" | "onEscapeKeyDown"
> = {}) {
  const handlers: ComponentProps<typeof Popover.Content> & { "data-navigation-region": string } = {
    "data-navigation-region": "",
    onKeyDownCapture: (event) => {
      onKeyDownCapture?.(event);
      const target = event.target as HTMLElement;
      if (directionKey(event.key) && target.matches(closedMenuTrigger))
        navigateRegion(event, event.currentTarget);
    },
    onKeyDown: (event) => {
      onKeyDown?.(event);
      navigateRegion(event, event.currentTarget);
    },
    onEscapeKeyDown: (event) => {
      const field = event.target as HTMLElement;
      const region = field?.closest?.<HTMLElement>("[data-navigation-region]");
      const dialog = field?.closest?.<HTMLDialogElement>("dialog[open]");
      // A native app dialog can open from inside a Radix panel. Keep that
      // panel open and give the innermost dialog the first Escape.
      if (dialog && dialog !== region?.closest("dialog")) {
        if (!event.repeat && !handleFieldEscape(event, dialog)) {
          event.preventDefault();
          if (typeof dialog.requestClose === "function") dialog.requestClose();
          else if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
        } else event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (region && handleFieldEscape(event, region)) return;
      onEscapeKeyDown?.(event);
    },
  };
  return handlers;
}
