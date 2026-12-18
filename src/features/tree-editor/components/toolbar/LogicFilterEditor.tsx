"use client";
import { useId, useMemo, useRef, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import {
  compileLogicFilter,
  maxLogicExpressionLength,
  maxLogicExpressions,
  maxLogicNameLength,
  type LogicFilter,
} from "../../../../domain/filtering/advanced-filter";
import { messages } from "../../../../shared/i18n/translations";
import ActionButton from "../../../../shared/ui/ActionButton";
import ExpressionInput, {
  type ExpressionInputControls,
} from "../../../../shared/ui/ExpressionInput";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { usePreferences } from "../../../preferences/preferences";
import { logicErrorText } from "../../logic-filter-presentation";

type Reference = { key: string; label: string };
function LogicExpressionField({
  label,
  value,
  references,
  onChange,
}: {
  label: string;
  value: string;
  references: Reference[];
  onChange: (value: string) => void;
}) {
  const { t } = usePreferences();
  const field = useRef<ExpressionInputControls>(null);
  const insertLabel = t(messages.logicFilterInsert);
  return (
    <>
      <ExpressionInput
        ref={field}
        label={label}
        value={value}
        onChange={onChange}
        references={[]}
        rows={2}
        maxLength={maxLogicExpressionLength}
      />
      {references.length > 0 && (
        <FieldMenu
          value=""
          aria-label={insertLabel}
          onValueChange={(key) => {
            if (key) field.current?.insert("{{" + key + "}}", " ");
          }}
        >
          <option value="" disabled>
            {insertLabel}
          </option>
          {references.map(({ key, label }) => (
            <option value={key} key={key}>
              {label}
            </option>
          ))}
        </FieldMenu>
      )}
    </>
  );
}

const emptyFilter: LogicFilter = { expressions: [], result: "" };
export default function LogicFilterEditor({
  current,
  fields,
  onApply,
}: {
  current?: LogicFilter;
  fields: Reference[];
  onApply: (value?: LogicFilter) => void;
}) {
  const { t } = usePreferences();
  const nameId = useId();
  const [draft, setDraft] = useState<LogicFilter>(current ?? emptyFilter);
  const [validate, setValidate] = useState(false);
  const compiled = useMemo(
    () =>
      compileLogicFilter(
        draft,
        fields.map(({ key }) => key),
      ),
    [draft, fields],
  );
  const expression = t(messages.logicFilterExpression);
  const name = t(messages.logicFilterName);
  const result = t(messages.quizOutcome);
  const references = (count: number) => {
    const seen = new Set(fields.map((f) => f.key.toLowerCase()));
    return [
      ...fields,
      ...draft.expressions.slice(0, count).flatMap(({ name }) => {
        const key = name.trim();
        if (!key || seen.has(key.toLowerCase())) return [];
        seen.add(key.toLowerCase());
        return [{ key, label: key }];
      }),
    ];
  };
  function edit(index: number, patch: Partial<LogicFilter["expressions"][number]>) {
    setDraft((d) => ({
      ...d,
      expressions: d.expressions.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  }
  return (
    <section className="logic-filter-editor" aria-label={t(messages.logicFilterTitle)}>
      <h3>{t(messages.logicFilterTitle)}</h3>
      <p className="action-hint">
        {t(messages.logicFilterHelp)}{" "}
        <bdi dir="ltr">
          <code>{'{{name}} CONTAINS "A" AND NOT ({{name}} = "AB")'}</code>
        </bdi>
      </p>
      {draft.expressions.map((item, index) => (
        <div key={index} className="logic-filter-binding">
          <div className="logic-filter-binding-header">
            <label htmlFor={nameId + index}>
              {name} {index + 1}
            </label>
            <button
              type="button"
              className="icon-button"
              aria-label={t(messages.logicFilterRemove) + " " + (index + 1)}
              onClick={() =>
                setDraft((d) => ({
                  ...d,
                  expressions: d.expressions.filter((_, i) => i !== index),
                }))
              }
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
          <input
            id={nameId + index}
            maxLength={maxLogicNameLength}
            value={item.name}
            onChange={(event) => edit(index, { name: event.target.value })}
          />
          <LogicExpressionField
            label={expression + " " + (index + 1)}
            value={item.expression}
            references={references(index)}
            onChange={(value) => edit(index, { expression: value })}
          />
        </div>
      ))}
      <ActionButton
        disabled={draft.expressions.length >= maxLogicExpressions}
        onClick={() =>
          setDraft((d) => ({ ...d, expressions: [...d.expressions, { name: "", expression: "" }] }))
        }
      >
        <Plus size={16} aria-hidden="true" />
        {t(messages.logicFilterAdd)}
      </ActionButton>
      <LogicExpressionField
        label={result}
        value={draft.result}
        references={references(draft.expressions.length)}
        onChange={(value) => setDraft((d) => ({ ...d, result: value }))}
      />
      {validate && compiled.error && (
        <p className="form-error" role="alert">
          {logicErrorText(compiled.error, draft, t)}
        </p>
      )}
      <div className="export-actions" role="group" aria-label={result}>
        <ActionButton
          className="button primary"
          onClick={() => {
            setValidate(true);
            if (!compiled.error) onApply(draft);
          }}
        >
          <Check size={16} aria-hidden="true" />
          {t(messages.logicFilterApply)}
        </ActionButton>
        {current && (
          <ActionButton onClick={() => onApply(undefined)}>
            {t(messages.logicFilterDisable)}
          </ActionButton>
        )}
      </div>
      {current && (
        <p className="action-hint" role="status">
          {t(messages.logicFilterActive)}
        </p>
      )}
    </section>
  );
}
