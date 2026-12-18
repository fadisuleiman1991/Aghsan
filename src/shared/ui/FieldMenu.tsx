"use client";
import {
  Children,
  isValidElement,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
  type MouseEventHandler,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { usePreferences } from "../../features/preferences/preferences";
import { getLocale } from "../i18n/locales";

export type FieldMenuProps = Pick<
  ComponentPropsWithoutRef<"select">,
  | "children"
  | "value"
  | "defaultValue"
  | "disabled"
  | "className"
  | "id"
  | "title"
  | "name"
  | "required"
  | "aria-label"
  | "aria-controls"
  | "aria-describedby"
> & { onValueChange?: (value: string) => void; onClick?: MouseEventHandler<HTMLButtonElement> };
type Option = {
  value: string;
  caption: ReactNode;
  disabled?: boolean;
  lang?: string;
  dir?: string;
};
function readOptions(children: ReactNode): Option[] {
  return Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<{
        value?: string | number;
        children?: ReactNode;
        disabled?: boolean;
        lang?: string;
        dir?: string;
      }>(child)
    )
      return [];
    if (child.type !== "option") return readOptions(child.props.children);
    const caption = child.props.children;
    return [
      {
        value: String(child.props.value ?? caption ?? ""),
        caption,
        disabled: child.props.disabled,
        lang: child.props.lang,
        dir: child.props.dir,
      },
    ];
  });
}

export default function FieldMenu({
  children,
  value,
  defaultValue,
  onValueChange,
  disabled,
  onClick,
  className = "",
  id,
  title,
  name,
  required,
  "aria-label": label,
  "aria-controls": controls,
  "aria-describedby": describedBy,
}: FieldMenuProps) {
  const { activeLanguage, languagePacks } = usePreferences();
  const direction =
    languagePacks.find((pack) => pack.code === activeLanguage)?.direction ??
    getLocale(activeLanguage).direction;
  const options = readOptions(children);
  const [uncontrolled, setUncontrolled] = useState(String(defaultValue ?? options[0]?.value ?? ""));
  const selected = String(value ?? uncontrolled);
  return (
    <DropdownMenu.Root modal={false} dir={direction}>
      {name && <input type="hidden" name={name} value={selected} disabled={disabled} />}
      <DropdownMenu.Trigger
        id={id}
        type="button"
        className={"field-menu-trigger " + className}
        data-field-menu=""
        title={title}
        aria-label={label}
        aria-describedby={describedBy}
        aria-required={required}
        data-field-controls={controls}
        disabled={disabled}
        onClick={onClick}
      >
        <span>{options.find((item) => item.value === selected)?.caption ?? selected}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        className="preference-menu field-menu-options"
        align="start"
        sideOffset={4}
        collisionPadding={8}
        loop
      >
        <DropdownMenu.RadioGroup
          value={selected}
          aria-label={label}
          onValueChange={(next) => {
            setUncontrolled(next);
            onValueChange?.(next);
          }}
        >
          {options.map((item) => (
            <DropdownMenu.RadioItem
              key={item.value}
              value={item.value}
              disabled={item.disabled}
              className="preference-menu-option"
            >
              <span className="preference-menu-check">
                <DropdownMenu.ItemIndicator>
                  <Check size={14} />
                </DropdownMenu.ItemIndicator>
              </span>
              <span lang={item.lang} dir={item.dir}>
                {item.caption}
              </span>
            </DropdownMenu.RadioItem>
          ))}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
