"use client";
import { useRef, type ReactNode } from "react";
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

export function isTransientSubmenuFocus(
  owningPopup: Element | null | undefined,
  focusTarget: EventTarget | null,
  mouseTransitUntil: number,
  now = Date.now(),
) {
  return !!owningPopup && focusTarget === owningPopup && now < mouseTransitUntil;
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
  const trigger = useRef<HTMLDivElement>(null);
  const mouseTransitUntil = useRef(0);
  return (
    <Menubar.Sub>
      <Menubar.SubTrigger
        ref={trigger}
        onPointerLeave={(event) => {
          // Radix may focus the owning popup while moving between trigger and
          // submenu (e.g. crossing the small gap in RTL). That transient focus
          // is not an intentional departure from the submenu.
          mouseTransitUntil.current = event.pointerType === "mouse" && event.currentTarget.dataset.state === "open"
            ? Date.now() + 300 : 0;
        }}
        onKeyDown={() => { mouseTransitUntil.current = 0; }}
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
        <Menubar.SubContent
          className="desktop-menu-popup"
          sideOffset={4}
          collisionPadding={8}
          loop
          onKeyDown={() => { mouseTransitUntil.current = 0; }}
          onFocusOutside={(event) => {
            // Ignore only the parent popup itself, never a sibling item,
            // another menu, a navigation target or intentional outside click.
            const owningPopup = trigger.current?.closest("[data-radix-menubar-content]");
            if (isTransientSubmenuFocus(owningPopup, event.target, mouseTransitUntil.current)) {
              mouseTransitUntil.current = 0;
              event.preventDefault();
            }
          }}
        >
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
