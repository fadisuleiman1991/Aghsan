import {cleanCardFieldFormat,type CardFieldTextFormat} from "../../domain/trees/card-faces";
import { isNodeCountColumn } from "../../domain/trees/node-count-columns";
import { isLibrarySummaryKey, librarySummaryType } from "../../domain/meta/library-tree-metadata";
import { propertySchemaColumns } from "../../domain/properties/property-tree";
export type TableColumns = {
  // null preserves the responsive default until pinning is explicitly changed.
  pinned: string[] | null;
  hidden: string[];
  pinnedOrder: string[];
  freeOrder: string[];
  quizVisibilityVersion?: 1;
  auditVisibilityVersion?: 1;
  widths?: Record<string, number>;
  formats?: Record<string, CardFieldTextFormat>;
  simpleHeader?: boolean;
  fitContent?: boolean;
  operationsTable?: boolean;
};
// Narrow columns use a name-only header; the full controls need more room.
export const minColumnWidth = 48;
export const fullColumnHeaderMinWidth = 144;
export const maxColumnWidth = 1000;
const minStoredWidth = minColumnWidth;
export function clampColumnWidth(width: number, minimum = minColumnWidth) {
  return Math.round(Math.max(minimum, Math.min(maxColumnWidth, width)));
}
export function columnResizeWidth(initial: number, deltaX: number, direction: "ltr" | "rtl") {
  return clampColumnWidth(
    initial + (direction === "rtl" ? -deltaX : deltaX),
    Math.min(initial, minColumnWidth),
  );
}
export function normalizeColumnWidths(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key, width]) => key.length <= 500 && typeof width === "number" && Number.isFinite(width),
      )
      .map(([key, width]) => [key, clampColumnWidth(width, minStoredWidth)]),
  );
}
/** Numeric presentation defaults are derived at render/export time, not
 * persisted as a user override. Built-in computed fields have known types
 * even when a detached Excel export has no workspace fieldInfo provider. */
export function numericTableColumn(key:string,type?:string) {
  return type==="number" || key==="depth" || key==="metaNodeCount" ||
    isNodeCountColumn(key) || (isLibrarySummaryKey(key)&&librarySummaryType(key)==="number") ||
    ["quizPoints","quizGrade","quizPassMinimum"].includes(key);
}

/** A free-text property can hold a plain quantity. Only recognize an entire
 * number, with optional sign/decimal separator and Arabic or Latin digits.
 * Keep names, dates, links, mixed text, zero-padded codes and long identifiers
 * textual. Never coerce the underlying value, particularly in Excel. */
export function numericTableValue(key:string,type:string|undefined,value:unknown) {
  if(numericTableColumn(key,type))return true;
  if(!key.startsWith("p:")||type!=="text"||typeof value!=="string")return false;
  const text=value.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)-(d.charCodeAt(0)>=0x6f0?0x6f0:0x660)));
  return /^[+−-]?(?:0|[1-9]\d*)(?:[.,٫]\d+)?$/.test(text)&&text.replace(/[^0-9]/g,"").length<=15;
}
export function tableValueFormat(format:CardFieldTextFormat|undefined,key:string,type?:string,value?:unknown) {
  const clean=cleanCardFieldFormat(format);
  if(clean?.align||(key!=="nodePosition"&&!numericTableValue(key,type,value)))return clean;
  return {...clean,align:"center" as const};
}
/** Same formatting validation as card fields, independent for each column. */
export function normalizeColumnFormats(value:unknown):Record<string,CardFieldTextFormat>{
  if(!value||typeof value!=="object"||Array.isArray(value))return {};
  return Object.fromEntries(Object.entries(value).flatMap(([key,raw])=>{
    if(!key||key.length>500||["__proto__","constructor","prototype"].includes(key)||!raw||typeof raw!=="object"||Array.isArray(raw))return [];
    const format=cleanCardFieldFormat(raw as CardFieldTextFormat);
    return format?[[key,format]]:[];
  }));
}
export function updateColumnFormat(state:TableColumns,key:string,format:CardFieldTextFormat|undefined):TableColumns{
  if(!key||key.length>500||["__proto__","constructor","prototype"].includes(key))return state;
  const formats=normalizeColumnFormats(state.formats);
  const clean=cleanCardFieldFormat(format);
  if(clean)formats[key]=clean;else delete formats[key];
  const {formats:_old,...rest}=state;
  return Object.keys(formats).length?{...rest,formats}:rest;
}
export function contentColumnWidths<T>(keys: readonly string[], rows: readonly T[],
  value: (row: T, key: string) => { text: string; extra: number },
  measure: (text: string, key?:string) => number,
): Record<string, number> {
  return Object.fromEntries(keys.map(key => {
    let widest = minColumnWidth;
    for (const row of rows) {
      const { text, extra } = value(row, key);
      for (const line of text.split(/\r?\n/)) {
        widest = Math.max(widest, measure(line,key) + extra);
        if (widest >= maxColumnWidth) break;
      }
      if (widest >= maxColumnWidth) break;
    }
    return [key, clampColumnWidth(Math.ceil(widest))];
  }));
}
const unique = (values: string[]) => [...new Set(values)];
export function normalizeColumns(
  value: unknown,
  keys: string[],
  auditKeys: string[] = [],
  defaultHidden: string[] = [],
): TableColumns {
  const record = value && typeof value === "object" ? (value as Partial<TableColumns>) : {};
  const strings = (v: unknown) =>
    Array.isArray(v)
      ? unique(v.filter((key): key is string => typeof key === "string" && key.length <= 500))
      : [];
  const widths = normalizeColumnWidths(record.widths);
  const formats=normalizeColumnFormats(record.formats);
  const previousKeys = new Set([...strings(record.freeOrder), ...strings(record.pinnedOrder)]);
  const defaults = defaultHidden.filter((key) => keys.includes(key) && !previousKeys.has(key));
  return {
    ...(Object.keys(widths).length ? { widths } : {}),
    ...(Object.keys(formats).length?{formats}:{}),
    ...(record.simpleHeader === true ? { simpleHeader: true } : {}),
    ...(record.fitContent === true ? { fitContent: true } : {}),
    ...(record.operationsTable === true ? { operationsTable: true } : {}),
    pinned: Array.isArray(record.pinned) ? strings(record.pinned) : null,
    hidden:
      record.auditVisibilityVersion === 1
        ? unique([...strings(record.hidden), ...defaults])
        : unique([...strings(record.hidden), ...auditKeys, ...defaults]),
    ...(record.auditVisibilityVersion === 1 || auditKeys.length > 0
      ? { auditVisibilityVersion: 1 as const }
      : {}),
    ...(record.quizVisibilityVersion === 1 ? { quizVisibilityVersion: 1 as const } : {}),
    // Keep absent definitions too, so restoring a property restores its position.
    pinnedOrder: unique([...strings(record.pinnedOrder), ...keys]),
    freeOrder: unique([...strings(record.freeOrder), ...keys]),
  };
}
/** Expand legacy combined operations filter/sort column into two adjacent
 * columns without overwriting ordinary layout or independently saved new keys. */
export function migratePropertyOperationsColumns(value: TableColumns | null): TableColumns | null {
  if (!value || typeof value!=="object" || Array.isArray(value)) return null;
  const old="ops:filter-sort", replacements=["ops:filter","ops:sort"];
  const schemaKeys=new Set<string>(propertySchemaColumns);
  const expand=(keys: string[])=>Array.isArray(keys)?keys.filter(key=>!schemaKeys.has(key)).flatMap(key=>key===old ? replacements.filter(next=>!keys.includes(next)) : [key]):[];
  const widths=normalizeColumnWidths(value.widths);
  if(Object.hasOwn(widths,old)) {
    widths[replacements[0]]??=clampColumnWidth(widths[old]-90,144);
    widths[replacements[1]]??=90;
    delete widths[old];
  }
  for(const key of schemaKeys)delete widths[key];
  const formats=normalizeColumnFormats(value.formats);
  for(const key of schemaKeys)delete formats[key];
  if(Object.hasOwn(formats,old)){
    // Combined interactive filter/sort was retired; do not transfer a stale
    // visual style to an independently configured operation column.
    delete formats[old];
  }
  const {formats:_old,...rest}=value;
  return {...rest,...(Object.keys(formats).length?{formats}:{}),pinned:value.pinned===null?null:expand(value.pinned??[]),hidden:expand(value.hidden??[]),
    pinnedOrder:expand(value.pinnedOrder??[]),freeOrder:expand(value.freeOrder??[]),widths};
}
export function columnRegions(state: TableColumns, keys: string[], mobile: boolean) {
  const pinnedSet = new Set(state.pinned ?? (mobile ? [] : ["name"]));
  const available = new Set(keys.filter((key) => !state.hidden.includes(key)));
  return {
    pinned: state.pinnedOrder.filter((key) => available.has(key) && pinnedSet.has(key)),
    free: state.freeOrder.filter((key) => available.has(key) && !pinnedSet.has(key)),
  };
}
export function toggleColumn(
  state: TableColumns,
  key: string,
  keys: string[],
  mobile: boolean,
): TableColumns {
  const pinned = new Set(state.pinned ?? (mobile ? [] : ["name"]));
  if (!keys.includes(key)) return state;
  pinned.has(key) ? pinned.delete(key) : pinned.add(key);
  return { ...state, pinned: [...pinned] };
}
export function bulkColumnVisibility(
  state: TableColumns, keys: readonly string[], required: readonly string[], visible: boolean,
): TableColumns {
  const hidden = state.hidden.filter((key) => !keys.includes(key));
  return { ...state, hidden: visible ? hidden : [...hidden, ...keys.filter((key) => !required.includes(key))] };
}

export function bulkColumnPinning(
  state: TableColumns, keys: readonly string[], mobile: boolean, pinned: boolean,
): TableColumns {
  const previous = state.pinned ?? (mobile ? [] : ["name"]);
  const other = previous.filter((key) => !keys.includes(key));
  return { ...state, pinned: pinned ? [...other, ...keys] : other };
}

export function moveColumn(
  state: TableColumns,
  source: string,
  target: string,
  keys: string[],
  mobile: boolean,
): TableColumns {
  if (source === target) return state;
  const regions = columnRegions(state, keys, mobile);
  const region = regions.pinned.includes(source) ? "pinned" : "free";
  const visible = regions[region];
  if (!visible.includes(source) || !visible.includes(target)) return state;
  const next = [...visible];
  next.splice(next.indexOf(source), 1);
  next.splice(visible.indexOf(target), 0, source);
  const active = new Set(visible);
  let index = 0;
  const orderKey = region === "pinned" ? "pinnedOrder" : "freeOrder";
  // Reorder only active slots. Inactive columns keep their remembered ranks.
  return {
    ...state,
    [orderKey]: state[orderKey].map((key) => (active.has(key) ? next[index++] : key)),
  };
}
