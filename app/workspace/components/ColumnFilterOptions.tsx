"use client";
import Dialog from "./ui/Dialog";
import { useRef } from "react";
import { Ban, Check } from "lucide-react";
import { allowedOperators, filterActive } from "../../lib/filtering";
import type {
  FilterOperator,
  FilterRule,
  FilterType,
} from "../../lib/filtering";
import { usePreferences } from "../../preferences";
import { FilterValueInput } from "./FilterControl";

const operators: Record<FilterOperator, [string, string]> = {
  contains: ["∋", "يحتوي على"],
  equals: ["=", "يساوي"],
  startsWith: ["^…", "يبدأ بـ"],
  endsWith: ["…$", "ينتهي بـ"],
  wholeWord: ["[w]", "كلمة كاملة"],
  regex: [".*", "تعبير نمطي"],
  gt: [">", "أكبر من"],
  gte: ["≥", "أكبر من أو يساوي"],
  lt: ["<", "أصغر من"],
  lte: ["≤", "أصغر من أو يساوي"],
  empty: ["∅", "بدون قيمة"],
  notEmpty: ["≠∅", "له قيمة"],
};

export default function ColumnFilterOptions({
  rule,
  type,
  label,
  options,
  optionLabels,
  onChange,
  children,
}: {
  children?: React.ReactNode;
  rule: FilterRule;
  type: FilterType;
  label: string;
  options: string[];
  optionLabels?: Record<string, string>;
  onChange: (rule: FilterRule) => void;
}) {
  const { t: $tr } = usePreferences();
  const dialog = useRef<HTMLDialogElement>(null);
  const textType = type !== "number" && type !== "select";
  const modeName = $tr(
    rule.exclude ? "استثناء القيم المطابقة" : "عرض القيم المطابقة",
  );
  const caseName = $tr("تحسس الأحرف الكبيرة والصغيرة");
  const summary = [
    $tr("خيارات الفلترة") + " " + label,
    $tr(operators[rule.operator][1]),
    modeName,
    ...(textType
      ? [rule.caseSensitive ? caseName : $tr("بدون تحسس الأحرف")]
      : []),
  ].join(" · ");
  const ModeIcon = rule.exclude ? Ban : Check;
  return (
    <>
      <button
        type="button"
        className={
          "column-filter-options" + (filterActive(rule) ? " active" : "")
        }
        aria-label={summary}
        title={summary}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <span dir="ltr">{operators[rule.operator][0]}</span>
        <ModeIcon size={13} />
        {textType && <span dir="ltr">{rule.caseSensitive ? "Aa" : "aa"}</span>}
      </button>
      <Dialog
        ref={dialog}
        className="bulk-dialog column-filter-dialog"
        aria-label={$tr("خيارات الفلترة") + " " + label}
        title={$tr("خيارات الفلترة") + " · " + label}
      >
        {children}
        <label>
          {label}
          <FilterValueInput
            rule={rule}
            type={type}
            options={options}
            optionLabels={optionLabels}
            label={$tr("فلترة ") + label}
            onChange={onChange}
          />
        </label>
        {type !== "select" && (
          <fieldset className="filter-symbol-group">
            <legend>{$tr("المقارنة")}</legend>
            <div className="filter-symbols">
              {allowedOperators(type).map((operator) => (
                <button
                  key={operator}
                  type="button"
                  dir="ltr"
                  aria-label={$tr(operators[operator][1])}
                  title={$tr(operators[operator][1])}
                  aria-pressed={rule.operator === operator}
                  onClick={() => onChange({ ...rule, operator })}
                >
                  {operators[operator][0]}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {type !== "select" && (
          <fieldset className="filter-symbol-group">
            <legend>{$tr("طريقة المطابقة")}</legend>
            <div className="filter-symbols">
              <button
                type="button"
                aria-label={$tr("عرض القيم المطابقة")}
                title={$tr("عرض القيم المطابقة")}
                aria-pressed={!rule.exclude}
                onClick={() => onChange({ ...rule, exclude: false })}
              >
                <Check size={19} />
              </button>
              <button
                type="button"
                aria-label={$tr("استثناء القيم المطابقة")}
                title={$tr("استثناء القيم المطابقة")}
                aria-pressed={rule.exclude}
                onClick={() => onChange({ ...rule, exclude: true })}
              >
                <Ban size={19} />
              </button>
            </div>
          </fieldset>
        )}
        {textType && (
          <fieldset className="filter-symbol-group">
            <legend>{caseName}</legend>
            <div className="filter-symbols">
              <button
                type="button"
                dir="ltr"
                aria-label={$tr("بدون تحسس الأحرف")}
                title={$tr("بدون تحسس الأحرف")}
                aria-pressed={!rule.caseSensitive}
                onClick={() => onChange({ ...rule, caseSensitive: false })}
              >
                aa
              </button>
              <button
                type="button"
                dir="ltr"
                aria-label={caseName}
                title={caseName}
                aria-pressed={rule.caseSensitive}
                onClick={() => onChange({ ...rule, caseSensitive: true })}
              >
                Aa
              </button>
            </div>
          </fieldset>
        )}
        {type !== "select" && (
          <p className="filter-current-selection">
            {$tr(operators[rule.operator][1])} · {modeName}
            {textType && rule.caseSensitive ? " · " + caseName : ""}
          </p>
        )}
        {rule.operator === "regex" && (
          <p className="muted">{$tr("مثال للتعبير النمطي: ^(Java|Python)$")}</p>
        )}
      </Dialog>
    </>
  );
}
