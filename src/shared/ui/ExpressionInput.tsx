"use client";
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type PointerEvent } from "react";
import { PropertyFieldBranch } from "./PropertyFieldBranches";
import type { PropertyFieldNode } from "../../features/tree-editor/property-field-tree";
import {
  insertSeparatedTemplateToken,
  insertTemplateText,
} from "../../domain/properties/template-fields";
import RichTextField,{type RichEditorControls} from "./RichTextField";
import {editRichText,normalizeRichText,type RichText} from "../../domain/trees/rich-text";
import RequiredMark from "./RequiredMark";
import { useSavedState } from "../../features/preferences/settings-store";
import { savedExpressionKey, savedExpressionToken, savedExpressionAvailable, propertyExpressionSnapshot } from "../../domain/filtering/saved-expressions";
import type { SavedExpression } from "../../domain/filtering/advanced-filter";
import { libraryName } from "../../domain/library/localized-library-name";
import { messages } from "../i18n/translations";
import { usePreferences } from "../../features/preferences/preferences";

export type ExpressionInputControls = { insert: (text: string, joiner?: string) => void; preservePointerFocus: () => boolean };
export type ExpressionReference = { key: string; label: string };
export type ExpressionReferenceGroup = { id: string; label: string; fields: PropertyFieldNode<ExpressionReference>[] };

// One palette for card templates, text import/export, and computed defaults.
// A property with its own value and children has an insertion button and a
// separate disclosure; opening a branch never inserts its token.
export function ExpressionReferenceTree({ references, groups, onInsert, preservePointerFocus, disabled, cardPalette = false }: {
  references: readonly ExpressionReference[];
  groups?: readonly ExpressionReferenceGroup[];
  onInsert: (key: string) => void;
  preservePointerFocus?: () => boolean;
  disabled?: boolean;
  cardPalette?: boolean;
}) {
  const { t } = usePreferences();
  const disclosureLabel = (name: string) => t(messages.expandOrCollapse) + ": " + name;
  const keepFocus = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button === 0 && preservePointerFocus?.()) event.preventDefault();
  };
  const button = ({ key, label }: ExpressionReference, name = label) => (
    <button type="button" className="button expression-reference" key={key}
      data-expression-reference={key} data-card-template-property={cardPalette ? key : undefined}
      title={label} disabled={disabled}
      onPointerDown={keepFocus}
      onClick={() => onInsert(key)}>
      <bdi>{name}</bdi>
    </button>
  );
  function branches(fields: readonly PropertyFieldNode<ExpressionReference>[],depth:number) {
    const out:React.ReactNode[]=[];let leaves:PropertyFieldNode<ExpressionReference>[]=[];
    function flush(){if(!leaves.length)return;out.push(<div className="expression-reference-leaves" key={"leaves:"+leaves[0].key}>{leaves.map(node=>button(node.field!,node.name))}</div>);leaves=[];}
    for (const node of fields) {
      if(node.field&&!node.children.length){leaves.push(node);continue;}
      flush();out.push(<PropertyFieldBranch key={node.key} depth={depth} name={node.name} kind={node.field?"item":"category"}
        label={disclosureLabel(node.name)} defaultOpen onDisclosurePointerDown={keepFocus}
        row={node.field?button(node.field,node.name):<bdi className="expression-reference-category">{node.name}</bdi>}>
        {node.children.length?branches(node.children,depth+1):undefined}
      </PropertyFieldBranch>);
    }
    flush();return out;
  }
  return groups ? <>{groups.filter(({ fields }) => fields.length > 0).map(({ id, label, fields }) => (
    <section key={id} data-card-template-group={cardPalette ? id : undefined}>
      <PropertyFieldBranch name={label} label={disclosureLabel(label)}
        row={<bdi className="expression-reference-category">{label}</bdi>} defaultOpen onDisclosurePointerDown={keepFocus}>
        {branches(fields,1)}
      </PropertyFieldBranch>
    </section>
  ))}</> : <div className="expression-reference-leaves">{references.map((reference) => button(reference))}</div>;
}
type SavedUse={treeId?:string;mode:"card"|"export"|"import"|"property";keys:readonly string[]};
type Props = {
  savedUse?:SavedUse;
  richText?:{doc?:RichText;onChange:(text:string,doc?:RichText)=>void};
  label: string;
  required?: boolean;
  hideVisibleLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  references: ExpressionReference[];
  referenceGroups?: ExpressionReferenceGroup[];
  rows?: number;
  maxLength?: number;
  placeholder?: string;
  className?: string;
  fieldKey?: string;
  referenceJoiner?: string;
  adjacentTokenSeparator?: string;
  referenceGroupLabel?: string;
  onFocus?: () => void;
  direction?: "auto" | "ltr" | "rtl";
};

const ExpressionInput = forwardRef<ExpressionInputControls, Props>(function ExpressionInput(
  {
    label,
    savedUse,
    richText,
    value,
    onChange,
    references,
    referenceGroups,
    rows = 5,
    maxLength,
    placeholder,
    required = false,
    hideVisibleLabel = false,
    className = "",
    fieldKey,
    referenceJoiner,
    adjacentTokenSeparator,
    referenceGroupLabel,
    onFocus,
    direction = "ltr",
  },
  ref,
) {
  const { t,activeLanguage } = usePreferences();
  const [saved]=useSavedState<SavedExpression[]|null>(savedExpressionKey(savedUse?.treeId),null);
  const savedChoices=savedUse?.treeId?(saved??[]).map(item=>({item,insert:savedUse.mode==="import"?undefined:savedUse.mode==="property"?propertyExpressionSnapshot(saved??[],item.name,savedUse.keys):savedExpressionAvailable(saved??[],item.name,savedUse.keys)?"{{"+savedExpressionToken(item.name)+"}}":undefined})):[];
  const field = useRef<HTMLTextAreaElement>(null);
  const selection = useRef<{ start: number; end: number } | null>(null);
  const pending = useRef<{ value: string; caret: number } | null>(null);
  useLayoutEffect(() => {
    const result = pending.current;
    if (!result) return;
    pending.current = null;
    if (result.value === value) field.current?.setSelectionRange(result.caret, result.caret);
  }, [value]);
  function change(text:string) {
    if(richText){const doc=normalizeRichText(richText.doc,value);richText.onChange(text,doc?normalizeRichText(editRichText(doc,text),text):undefined);}
    else onChange(text);
  }
  function insert(text: string, joiner?: string, adjacentSeparator?: string) {
    const { start, end } = selection.current || { start: value.length, end: value.length };
    const prefix =
      joiner && start === end && start > 0 && !/\s/.test(value[start - 1]) ? joiner : "";
    const result = adjacentSeparator
      ? insertSeparatedTemplateToken(value, text, adjacentSeparator, start, end)
      : insertTemplateText(value, prefix + text, start, end);
    if (maxLength !== undefined && result.value.length > maxLength) return;
    selection.current = { start: result.caret, end: result.caret };
    if (result.value === value) {
      field.current?.setSelectionRange(result.caret, result.caret);
    } else {
      pending.current = result;
      change(result.value);
    }
  }
  function preservePointerFocus() {
    const input = field.current;
    if (!input || input.ownerDocument?.activeElement !== input) return false;
    remember(input);
    return true;
  }
  useImperativeHandle(ref, () => ({ insert, preservePointerFocus }));
  function remember(field: HTMLTextAreaElement) {
    selection.current = { start: field.selectionStart, end: field.selectionEnd };
  }
  const palette=(controls:RichEditorControls)=><>
      {!!references.length && (
        <div
          className="expression-reference-tree"
          role="group"
          aria-label={referenceGroupLabel || t(messages.insertAReferenceIntoTheExpression)}
        >
          <ExpressionReferenceTree references={references} groups={referenceGroups}
            onInsert={(key) => controls.insert("{{" + key + "}}", referenceJoiner, adjacentTokenSeparator)}
            preservePointerFocus={controls.preservePointerFocus} />
        </div>
      )}
      {!!savedChoices.length&&<div className="expression-reference-tree" role="group" aria-label={t(messages.logicFilterSavedExpressions)}>
        <PropertyFieldBranch name={t(messages.logicFilterSavedExpressions)} label={t(messages.expandOrCollapse)+": "+t(messages.logicFilterSavedExpressions)} defaultOpen
          row={<bdi className="expression-reference-category">{t(messages.logicFilterSavedExpressions)}</bdi>}>
          {savedUse?.mode==="property"&&<p className="action-hint">{t(messages.savedExpressionSnapshotHint)}</p>}
          {savedUse?.mode==="import"&&<p className="action-hint">{t(messages.savedExpressionImportUnavailable)}</p>}
          <div className="expression-reference-leaves">{savedChoices.map(({item,insert:token})=><button type="button" className="button expression-reference" key={item.name} data-saved-expression-reference={item.name}
            title={token?item.expression:t(messages.savedExpressionIncompatible)} disabled={!token} onPointerDown={event=>{if(event.button===0&&controls.preservePointerFocus())event.preventDefault();}}
            onClick={()=>{if(token)controls.insert(token,referenceJoiner,adjacentTokenSeparator);}}><bdi>{libraryName(item,activeLanguage)}</bdi></button>)}</div>
        </PropertyFieldBranch>
      </div>}</>;
  const textarea=<textarea
          ref={field}
          aria-label={label}
          aria-required={required || undefined}
          dir={direction}
          data-field-key={fieldKey}
          className={[...new Set(["property-expression-input", ...className.split(/\s+/).filter(Boolean)])].join(" ")}
          value={value}
          placeholder={placeholder}
          rows={rows}
          maxLength={maxLength}
          onFocus={onFocus}
          onSelect={(e) => remember(e.currentTarget)}
          onChange={(e) => {
            if (Number.isInteger(e.target.selectionStart)) remember(e.target);
            change(e.target.value);
          }}
        />;
  const editor=richText&&<RichTextField editorOnly label={label} value={value} doc={richText.doc} maxLength={Math.max(value.length,maxLength??20000)} onChange={richText.onChange} renderTools={palette}/>;
  return (
    <div className="property-expression-field">
      <label>
        {required ? (
          <span>
            {label}
            <RequiredMark />
          </span>
        ) : (
          hideVisibleLabel ? null : label
        )}
        {richText?<div className="rich-text-field">{textarea}{editor}</div>:textarea}
      </label>
      {palette({insert,preservePointerFocus})}

    </div>
  );
});
export default ExpressionInput;
