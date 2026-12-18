"use client";
import { useContext, useId, useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Dialog, { DialogChildLayer } from "./Dialog";
import { ChevronDown } from "lucide-react";
import { DataTranslationTrigger, useDataLanguages } from "./DataLanguagePicker";
import { messages } from "../i18n/translations";
import { usePreferences } from "../../features/preferences/preferences";
import type { TranslationField } from "../../domain/trees/manual-data-translations";

type Edit<F> = { field: F; code: string; value: string };
const pageSize = 35;
const draftKey = (field: TranslationField) => JSON.stringify([field.key, field.source]);

export default function DataTranslationEditor<F extends TranslationField>({
  fields,
  read,
  apply,
  children,
  disabled,
  initiallyOpen = false,
}: {
  fields: readonly F[];
  read: (field: F, code: string) => string;
  apply: (edits: Edit<F>[]) => void;
  children: ReactNode;
  disabled?: boolean;
  initiallyOpen?: boolean;
}) {
  const { t, activeLanguage } = usePreferences();
  const languages = useDataLanguages();
  const id = useId();
  const [open, setOpen] = useState(initiallyOpen);
  const [expanded, setExpanded] = useState<string[]>([activeLanguage]);
  const [changed, setChanged] = useState<Record<string, Record<string, string>>>({});
  const [pages, setPages] = useState<Record<string, number>>({});
  const [copyCode, setCopyCode] = useState("");
  const visible = open && !disabled;
  const layer = useContext(DialogChildLayer);
  const setChildActive = layer?.setActive;
  useLayoutEffect(() => {
    if (!visible || !setChildActive) return;
    setChildActive(true);
    return () => setChildActive(false);
  }, [visible, setChildActive]);
  const last = Math.max(0, Math.ceil(fields.length / pageSize) - 1);

  function close(save: boolean) {
    if (save) {
      const edits = languages.flatMap(({ code }) => {
        if (code === copyCode) return fields.map((field) => ({ field, code, value: field.source }));
        const staged = changed[code];
        return staged
          ? fields.flatMap((field) =>
              Object.hasOwn(staged, draftKey(field))
                ? [{ field, code, value: staged[draftKey(field)] }]
                : [],
            )
          : [];
      });
      if (edits.length) apply(edits);
      setExpanded([activeLanguage]);
      setChanged({});
      setPages({});
      setCopyCode("");
    }
    setOpen(false);
  }

  const child = visible && (
    <Dialog
      id={id}
      open={!layer || layer.active}
      title={t(messages.dataTranslationEdit)}
      closeLabel={t(messages.backToPreviousForm)}
      className="modal translation-child-dialog"
      onCloseRequest={() => close(false)}
    >
      <section className="data-translation-form" aria-label={t(messages.dataTranslationEdit)}>
        {!fields.length && <p>{t(messages.dataTranslationNoText)}</p>}
        <div className="data-translation-languages">
          {languages.map(({ code, name, direction }) => {
            const sectionId = id + "-" + code;
            const isExpanded = expanded.includes(code);
            const copy = copyCode === code;
            const page = Math.min(pages[code] ?? 0, last);
            return (
              <div key={code} className="data-translation-language">
                <button
                  type="button"
                  className="data-translation-language-toggle"
                  aria-expanded={isExpanded}
                  aria-controls={isExpanded ? sectionId : undefined}
                  onClick={() =>
                    setExpanded((prior) =>
                      prior.includes(code)
                        ? prior.filter((language) => language !== code)
                        : [...prior, code],
                    )
                  }
                >
                  <bdi lang={code}>{name}</bdi>
                  {code === activeLanguage && (
                    <small className="muted">{t(messages.dataTranslationInterfaceLanguage)}</small>
                  )}
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
                {isExpanded && (
                  <div id={sectionId} className="data-translation-language-fields">
                    {code === activeLanguage && (
                      <label className="check-label">
                        <input
                          type="checkbox"
                          checked={copy}
                          disabled={!fields.length}
                          onChange={(event) => setCopyCode(event.target.checked ? code : "")}
                        />
                        {t(messages.dataTranslationCopySource)}
                      </label>
                    )}
                    {fields.slice(page * pageSize, (page + 1) * pageSize).map((field) => {
                      const input = {
                        value: copy
                          ? field.source
                          : (changed[code]?.[draftKey(field)] ?? read(field, code)),
                        disabled: copy,
                        maxLength: field.limit || 10000,
                        lang: code,
                        dir: direction,
                        onChange: (
                          event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
                        ) => {
                          const value = event.target.value;
                          setChanged((prior) => ({
                            ...prior,
                            [code]: { ...prior[code], [draftKey(field)]: value },
                          }));
                        },
                      };
                      return (
                        <label key={field.key}>
                          <span>
                            {field.context && (
                              <>
                                <bdi>{field.context}</bdi> ·{" "}
                              </>
                            )}
                            {t(field.label)}
                          </span>
                          {!copy && (
                            <small className="muted data-translation-source" dir="auto">
                              {field.source}
                            </small>
                          )}
                          {(field.limit || 10000) > 400 ? (
                            <textarea {...input} rows={2} />
                          ) : (
                            <input
                              {...input}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" && !event.nativeEvent.isComposing)
                                  event.preventDefault();
                              }}
                            />
                          )}
                        </label>
                      );
                    })}
                    {last > 0 && (
                      <div className="inline">
                        <button
                          type="button"
                          className="button"
                          aria-label={t(messages.dataTranslationPreviousPage)}
                          disabled={!page}
                          onClick={() => setPages((prior) => ({ ...prior, [code]: page - 1 }))}
                        >
                          ‹
                        </button>
                        <span>
                          {page + 1} / {last + 1}
                        </span>
                        <button
                          type="button"
                          className="button"
                          aria-label={t(messages.dataTranslationNextPage)}
                          disabled={page === last}
                          onClick={() => setPages((prior) => ({ ...prior, [code]: page + 1 }))}
                        >
                          ›
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="inline">
          <button type="button" className="button primary" onClick={() => close(true)}>
            {t(messages.dataTranslationApply)}
          </button>
          <button type="button" className="button" onClick={() => close(false)}>
            {t(messages.backToPreviousForm)}
          </button>
        </div>
      </section>
    </Dialog>
  );
  return (
    <>
      <DataTranslationTrigger
        label={t(messages.dataTranslationEdit)}
        controls={visible ? id : undefined}
        active={visible}
        disabled={disabled}
        onClick={() => setOpen(true)}
      />
      {children}
      {visible && (layer ? layer.host && createPortal(child, layer.host) : child)}
    </>
  );
}
