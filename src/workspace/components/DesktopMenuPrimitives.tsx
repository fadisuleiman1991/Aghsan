"use client";
import type { ReactNode } from "react";
import { Check, ChevronRight, Circle, type LucideIcon } from "lucide-react";
import { Menubar } from "radix-ui";
import type { ManagementConfig } from "../../shared/preferences/management-config";
import {
  platformTreeShortcut,
  type TreeShortcutAction,
} from "../../features/tree-editor/editor-shortcuts";

export function MenuSection({
  id,
  label,
  icon: Icon,
  children,
}: {
  id: string;
  label: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Menubar.Menu value={id}>
      <Menubar.Trigger className="desktop-menu-trigger" data-menu-section={id}>
        <Icon size={15} aria-hidden="true" />
        {label}
      </Menubar.Trigger>
      <Menubar.Portal>
        <Menubar.Content
          className="desktop-menu-popup"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          loop
        >
          {children}
        </Menubar.Content>
      </Menubar.Portal>
    </Menubar.Menu>
  );
}

export function MenuBranch({
  label,
  icon: Icon,
  disabled,
  shortcut,
  shortcuts,
  primaryAction,
  children,
}: {
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
  shortcut?: TreeShortcutAction;
  shortcuts?: ManagementConfig["shortcuts"];
  primaryAction?: () => void;
  children: ReactNode;
}) {
  const { hint, aria } =
    shortcut && shortcuts
      ? platformTreeShortcut(
          shortcut,
          shortcuts,
          typeof navigator === "undefined" ? "" : navigator.platform,
        )
      : { hint: "", aria: undefined };
  return (
    <Menubar.Sub>
      <Menubar.SubTrigger
        className="desktop-menu-item"
        textValue={label}
        disabled={disabled}
        aria-keyshortcuts={aria}
        onClick={
          primaryAction
            ? (event) => {
                if (event.detail && !(event.target as Element).closest(".desktop-menu-chevron")) {
                  event.preventDefault();
                  primaryAction();
                }
              }
            : undefined
        }
      >
        <Icon className="desktop-menu-action-icon" size={16} aria-hidden="true" />
        <span>{label}</span>
        {hint && (
          <kbd dir="ltr" aria-hidden="true">
            {hint}
          </kbd>
        )}
        <ChevronRight size={14} className="desktop-menu-chevron" aria-hidden="true" />
      </Menubar.SubTrigger>
      <Menubar.Portal>
        <Menubar.SubContent className="desktop-menu-popup" sideOffset={4} collisionPadding={8} loop>
          {children}
        </Menubar.SubContent>
      </Menubar.Portal>
    </Menubar.Sub>
  );
}

export function MenuItem({
  label,
  run,
  disabled,
  shortcut,
  shortcuts,
  href,
  active,
  icon: Icon = Circle,
}: {
  label: string;
  run?: () => unknown;
  disabled?: boolean;
  shortcut?: TreeShortcutAction;
  shortcuts?: ManagementConfig["shortcuts"];
  href?: string;
  active?: boolean;
  icon?: LucideIcon;
}) {
  const { hint, aria } =
    shortcut && shortcuts
      ? platformTreeShortcut(
          shortcut,
          shortcuts,
          typeof navigator === "undefined" ? "" : navigator.platform,
        )
      : { hint: "", aria: undefined };
  const content = (
    <>
      <Icon className="desktop-menu-action-icon" size={16} aria-hidden="true" />
      <span>{label}</span>
      {hint && (
        <kbd dir="ltr" aria-hidden="true">
          {hint}
        </kbd>
      )}
      {active !== undefined && (
        <span className="desktop-menu-check" aria-hidden="true">
          {active && <Check size={15} />}
        </span>
      )}
    </>
  );
  const props = {
    className: "desktop-menu-item",
    textValue: label,
    "aria-keyshortcuts": aria,
    disabled,
  };
  if (href)
    return (
      <Menubar.Item {...props} asChild>
        <a href={href}>{content}</a>
      </Menubar.Item>
    );
  if (active !== undefined)
    return (
      <Menubar.CheckboxItem
        {...props}
        checked={active}
        onSelect={() => {
          run?.();
        }}
      >
        {content}
      </Menubar.CheckboxItem>
    );
  return (
    <Menubar.Item
      {...props}
      onSelect={() => {
        run?.();
      }}
    >
      {content}
    </Menubar.Item>
  );
}

export const MenuDivider = () => <Menubar.Separator className="desktop-menu-divider" />;
