"use client";
import { Check, type LucideIcon } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { getLocale } from "../../../shared/i18n/locales";
import ActionButton from "../../../shared/ui/ActionButton";
import { usePreferences } from "../preferences";

export type PreferenceChoice = {
  value: string;
  label: string;
  icon?: LucideIcon;
  language?: string;
  direction?: "rtl" | "ltr";
};

export default function PreferenceMenu({
  label,
  icon: Icon,
  value,
  groups,
  onChange,
  showLabel = false,
  disabled = false,
}: {
  label: string;
  icon: LucideIcon;
  value: string;
  groups: readonly (readonly PreferenceChoice[])[];
  onChange: (value: string) => void;
  showLabel?: boolean;
  disabled?: boolean;
}) {
  const { language } = usePreferences();
  const currentLabel = groups.flat().find((item) => item.value === value)?.label;
  const triggerContents = (
    <>
      <Icon size={19} aria-hidden="true" />
      {showLabel && label}
    </>
  );

  return (
    <DropdownMenu.Root dir={getLocale(language).direction} modal={false}>
      <DropdownMenu.Trigger
        asChild
        disabled={disabled}
        aria-label={label}
        title={currentLabel ? label + ": " + currentLabel : label}
      >
        {showLabel ? (
          <ActionButton>{triggerContents}</ActionButton>
        ) : (
          <button type="button" className="icon-button">
            {triggerContents}
          </button>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        className="preference-menu"
        side="bottom"
        align={showLabel ? "start" : "center"}
        sideOffset={6}
        collisionPadding={8}
        loop
      >
        <DropdownMenu.Label className="preference-menu-title">{label}</DropdownMenu.Label>
        <DropdownMenu.RadioGroup value={value} onValueChange={onChange}>
          {groups
            .filter((group) => group.length > 0)
            .map((group, index) => (
              <DropdownMenu.Group key={group[0].value}>
                {index > 0 && <DropdownMenu.Separator className="preference-menu-divider" />}
                {group.map(
                  ({
                    value: id,
                    label: choiceLabel,
                    icon: ChoiceIcon,
                    language: lang,
                    direction,
                  }) => (
                    <DropdownMenu.RadioItem
                      key={id}
                      value={id}
                      textValue={choiceLabel}
                      className="preference-menu-option"
                    >
                      {ChoiceIcon && <ChoiceIcon size={17} aria-hidden="true" />}
                      <bdi lang={lang} dir={direction}>
                        {choiceLabel}
                      </bdi>
                      <span className="preference-menu-check" aria-hidden="true">
                        <DropdownMenu.ItemIndicator>
                          <Check size={16} />
                        </DropdownMenu.ItemIndicator>
                      </span>
                    </DropdownMenu.RadioItem>
                  ),
                )}
              </DropdownMenu.Group>
            ))}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
