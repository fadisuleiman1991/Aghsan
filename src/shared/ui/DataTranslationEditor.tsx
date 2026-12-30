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
type EditorRow<F> = { key:string; fields:F[]; grouped:boolean };
function editorRows<F extends TranslationField>(fields:readonly F[]):EditorRow<F>[] {
  const rows:EditorRow<F>[]=[];
  const groups=new Map<string,EditorRow<F>>();
  for (const field of fields) {
    if (field.optionGroup === undefined) rows.push({key:field.key,fields:[field],grouped:false});
    else {
      let row=groups.get(field.optionGroup);
      if (!row) {
        row={key:JSON.stringify(["allowed-values",field.optionGroup]),fields:[],grouped:true};
        groups.set(field.optionGroup,row); rows.push(row);
      }
      row.fields.push(field);
    }
  }
  return rows;
}
const groupKey = (row:EditorRow<TranslationField>)=>JSON.stringify([row.key, row.fields.map(field=>field.source)]);
function validateOptionLines(value:string, expected:number) {
  const lines=value.split(/\r?\n/);
  if (lines.length!==expected)
    return {error:messages.dataTranslationOptionLineMismatch,args:[expected,lines.length]} as const;
  const empty=lines.findIndex(line=>!line.trim());
  if (empty>=0) return {error:messages.dataTranslationOptionEmptyLine,args:[empty+1]} as const;
  const long=lines.findIndex(line=>line.trim().length>200);
  if (long>=0) return {error:messages.dataTranslationOptionLongLine,args:[long+1]} as const;
  return {lines} as const;
}
const draftKey = (field: TranslationField) => JSON.stringify([field.key, field.source]);

export default function DataTranslationEditor<F extends TranslationField>({
  fields,
  read,
  apply,
  children,
  disabled = false,
  initiallyOpen = false,
  validateEdits,
}: {
  fields: readonly F[];
  read: (field: F, code: string) => string;
  apply: (edits: Edit<F>[]) => void;
  children: ReactNode;
  /** An external edit lock (busy, read-only, or stale data). Empty fields
   * are handled by this shared editor and must not disable its trigger. */
  disabled?: boolean;
  initiallyOpen?: boolean;
  /** Optional validator for explicit list-label uniqueness. */
  validateEdits?: (edits: Edit<F>[]) => string | undefined;
}) {
  const { t, activeLanguage } = usePreferences();
  const languages = useDataLanguages();
  const id = useId();
  const [open, setOpen] = useState(initiallyOpen);
  const [expanded, setExpanded] = useState<string[]>([activeLanguage]);
  const [changed, setChanged] = useState<Record<string, Record<string, string>>>({});
  const [pages, setPages] = useState<Record<string, number>>({});
  const [copyCode, setCopyCode] = useState("");
  const [groupedChanges,setGroupedChanges]=useState<Record<string,Record<string,string>>>({});
  const rows=editorRows(fields);
  const groups=rows.filter(row=>row.grouped);
  const groupValue=(row:EditorRow<F>,code:string)=>groupedChanges[code]?.[groupKey(row)]??row.fields.map(f=>read(f,code)||f.source).join("\n");
  const lineInvalid=open&&!disabled&&languages.some(({code})=>code!==copyCode && groups.some(row=>
    "error" in validateOptionLines(groupValue(row,code),row.fields.length)));
  // Availability never depends on the number of source fields; every dialog
  // opens the same empty state, without creating or changing data.
  const visible = open && !disabled;
  const layer = useContext(DialogChildLayer);
  const setChildActive = layer?.setActive;
  useLayoutEffect(() => {
    if (!visible || !setChildActive) return;
    setChildActive(true);
    return () => setChildActive(false);
  }, [visible, setChildActive]);
  const last = Math.max(0, Math.ceil(rows.length / pageSize) - 1);

  function collectEdits():Edit<F>[] {
      return languages.flatMap(({ code }) => {
        if (code === copyCode) return fields.map((field) => ({ field, code, value: field.source }));
        const staged = changed[code];
        const ordinary = staged ? fields.flatMap(field =>
          Object.hasOwn(staged,draftKey(field)) ? [{field,code,value:staged[draftKey(field)]}] : []) : [];
        const grouped=groups.flatMap(row=>{
          const value=groupedChanges[code]?.[groupKey(row)];
          if(value===undefined) return [];
          const result=validateOptionLines(value,row.fields.length);
          return "lines" in result && result.lines ? row.fields.map((field,i)=>({field,code,value:result.lines[i].trim()})) : [];
        });
        return [...ordinary,...grouped];
      });
  }
  const validationError=open&&!disabled&&!lineInvalid&&validateEdits?validateEdits(collectEdits()):undefined;
  const hasInvalid=lineInvalid||!!validationError;

  function close(save: boolean) {
    if (save) {
      if (hasInvalid) return;
      const edits=collectEdits();
      if (edits.length) apply(edits);
      setExpanded([activeLanguage]);
      setChanged({});
      setGroupedChanges({});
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
      className="modal translation-child-dialog"
      onCloseRequest={() => close(false)}
    >
      <section className="data-translation-form" aria-label={t(messages.dataTranslationEdit)}>
        {!fields.length && <p>{t(messages.dataTranslationNoText)}</p>}
        <div className="data-translation-languages">
          {languages.map(({ code, name }) => {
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
                    {rows.slice(page * pageSize, (page + 1) * pageSize).map((row) => {
                      const field=row.fields[0];
                      if (row.grouped) {
                        const source=row.fields.map(f=>f.source).join("\n");
                        const key=groupKey(row);
                        const value=copy?source:groupValue(row,code);
                        const result=validateOptionLines(value,row.fields.length);
                        const invalid=!copy && "error" in result;
                        const errorId=sectionId+"-option-error-"+rows.indexOf(row);
                        return <label key={row.key} className="data-translation-option-list">
                          <span>{field.context && <><bdi>{field.context}</bdi> · </>}{t(messages.allowedValuesOnePerLine)}</span>
                          {!copy && <small className="muted data-translation-source" dir="auto">{source}</small>}
                          <textarea lang={code} dir="auto" rows={3} value={value} disabled={copy}
                            aria-invalid={invalid || undefined} aria-describedby={invalid?errorId:undefined} onChange={event=>{const value=event.target.value;setGroupedChanges(prior=>({...prior,[code]:{...prior[code],[key]:value}}));}}/>
                          {invalid&&result.error&&<small id={errorId} role="alert" className="form-error compact-field-error">{t(result.error,...result.args)}</small>}
                        </label>;
                      }
                      const input = {
                        value: copy
                          ? field.source
                          : (changed[code]?.[draftKey(field)] ?? read(field, code)),
                        disabled: copy,
                        maxLength: field.limit || 10000,
                        lang: code,
                        dir: "auto" as const,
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
        {validationError&&<p role="alert" className="form-error compact-field-error">{t(validationError)}</p>}
        <div className="inline">
          <button type="button" className="button primary" disabled={hasInvalid} onClick={() => close(true)}>
            {t(messages.dataTranslationApply)}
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
