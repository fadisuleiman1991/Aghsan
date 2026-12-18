"use client";
import { messages } from "../../../../shared/i18n/translations";
import { useRef } from "react";
import { ChevronDown } from "lucide-react";
import type { FilterRule } from "../../../../domain/filtering/filtering";
import { usePreferences } from "../../../preferences/preferences";
import ListOrderButtons from "../../../../shared/ui/ListOrderButtons";
import { fixedValueOrder, moveFixedValue } from "../../fixed-value-order";
import Dialog from "../../../../shared/ui/Dialog";
export type ValueOrderControl = {
  values: unknown;
  active: boolean;
  onApply: (values: string[]) => void;
  onReset: () => void;
};

export default function MultiSelectFilter({
  rule,
  options,
  optionLabels,
  label,
  onChange,
  swatches = false,
  valueOrder,
}: {
  rule: FilterRule;
  options: string[];
  optionLabels?: Record<string, string>;
  label: string;
  onChange: (rule: FilterRule) => void;
  swatches?: boolean;
  valueOrder?: ValueOrderControl;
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
  const ordered = valueOrder ? fixedValueOrder(options, valueOrder.values) : undefined;
  const ranks = new Map(ordered?.map((value, index) => [value, index]));
  const canOrder = !!ordered && ordered.length > 1;
  const choices = [...new Set([...(ordered ?? options), ...values, ...(swatches ? [] : [""])])];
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
        <span>{values.length ? values.map(text).join("، ") : t(messages.allValues)}</span>
        <ChevronDown size={13} />
      </button>
      <Dialog ref={dialog} title={label} aria-label={label} className="multi-filter-dialog">
        <div className="multi-filter-actions">
          <button type="button" className="text-button" onClick={() => change([])}>
            {t(messages.allValues)}
          </button>
          {valueOrder && canOrder && (
            <>
              <button
                type="button"
                className="text-button"
                aria-pressed={valueOrder.active}
                onClick={() => valueOrder.onApply(ordered)}
              >
                {t(messages.sortInValueOrder)}
              </button>
              {(valueOrder.active || Array.isArray(valueOrder.values)) && (
                <button type="button" className="text-button" onClick={valueOrder.onReset}>
                  {t(messages.resetValueOrder)}
                </button>
              )}
            </>
          )}
        </div>
        <div className="multi-filter-list">
          {choices.map((value) => {
            const index = ranks.get(value);
            return (
              <div key={value} className="column-order-row multi-filter-row">
                <label className="check-label multi-filter-option">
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
                    <i className="filter-color-swatch" style={{ background: value }} />
                  )}
                  <bdi>{text(value)}</bdi>
                </label>
                {valueOrder && canOrder && index !== undefined && (
                  <ListOrderButtons
                    index={index}
                    count={ordered.length}
                    label={text(value)}
                    earlier={t(messages.moveValueEarlier)}
                    later={t(messages.moveValueLater)}
                    onMove={(delta) => valueOrder.onApply(moveFixedValue(ordered, value, delta))}
                  />
                )}
              </div>
            );
          })}
        </div>
      </Dialog>
    </>
  );
}
