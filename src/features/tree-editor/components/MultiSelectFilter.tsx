"use client";
import { messages } from "../../../shared/i18n/translations";
import { useRef } from "react";
import { ChevronDown } from "lucide-react";
import type { FilterRule } from "../../../domain/filtering/filtering";
import { usePreferences } from "../../preferences/preferences";
import Dialog from "../../../shared/ui/Dialog";
export default function MultiSelectFilter({
  rule,
  options,
  optionLabels,
  label,
  onChange,
  swatches = false,
}: {
  rule: FilterRule;
  options: string[];
  optionLabels?: Record<string, string>;
  label: string;
  onChange: (rule: FilterRule) => void;
  swatches?: boolean;
}) {
  const { t } = usePreferences(),
    dialog = useRef<HTMLDialogElement>(null);
  const values =
    rule.values ??
    (rule.operator === "empty"
      ? [""]
      : rule.operator === "notEmpty"
        ? options.filter(Boolean)
        : rule.value
          ? [rule.value]
          : []);
  const choices = [
    ...new Set([...options, ...values, ...(swatches ? [] : [""])]),
  ];
  const text = (value: string) =>
    value === "" ? t(messages.noValue) : optionLabels?.[value] || value;
  const change = (next: string[]) =>
    onChange({
      ...rule,
      value: "",
      values: next,
      operator: "equals",
      exclude: false,
      caseSensitive: true,
    });
  return (
    <>
      <button
        type="button"
        className="multi-filter-button"
        aria-label={label}
        aria-haspopup="dialog"
        title={values.length ? values.map(text).join("، ") : t(messages.allValues)}
        onClick={() => dialog.current?.showModal()}
      >
        <span>
          {values.length ? values.map(text).join("، ") : t(messages.allValues)}
        </span>
        <ChevronDown size={13} />
      </button>
      <Dialog
        ref={dialog}
        title={label}
        aria-label={label}
        className="multi-filter-dialog"
      >
        <button
          type="button"
          className="text-button"
          onClick={() => change([])}
        >
          {t(messages.allValues)}
        </button>
        <div className="multi-filter-list">
          {choices.map((value) => (
            <label key={value} className="check-label multi-filter-option">
              <input
                type="checkbox"
                checked={values.includes(value)}
                onChange={() =>
                  change(
                    values.includes(value)
                      ? values.filter((v) => v !== value)
                      : [...values, value],
                  )
                }
              />
              {swatches && /^#[a-f0-9]{6}$/i.test(value) && (
                <i
                  className="filter-color-swatch"
                  style={{ background: value }}
                />
              )}
              <bdi>{text(value)}</bdi>
            </label>
          ))}
        </div>
      </Dialog>
    </>
  );
}
