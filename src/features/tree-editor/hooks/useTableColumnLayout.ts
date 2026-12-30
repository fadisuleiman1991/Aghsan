"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { useTableColumns } from "./useTableColumns";
import { tablePresentationScale } from "./useTablePinchZoom";
import { clampColumnWidth } from "../table-columns";

type Columns = Pick<
  ReturnType<typeof useTableColumns>,
  "ordered" | "pinned" | "widths" | "setWidths" | "fitContent" | "formats"
>;
const operationPresentation = (key:string)=>key.startsWith("ops:")&&key!=="ops:filter"&&key!=="ops:sort";
const defaultWidth = (key: string) => (key === "name" ? 240 : key === "ops:filter" ? 250 : key === "ops:sort" ? 90 : operationPresentation(key) ? 300 : 170);
// Existing narrow saved widths must accommodate the newly added compact tools.
const displayWidth=(key:string,width:number)=>clampColumnWidth(width,operationPresentation(key)?300:undefined);
const defaultActionsWidth = 76;

/** Owns DOM measurement, the live resize preview, and sticky-column offsets. */
export function useTableColumnLayout(
  columns: Columns,
  view: string,
  treeId: string | undefined,
  showRowActions = true,
  measureContent?: (measure: (text: string,key?:string) => number) => Record<string, number>,
) {
  const tableRef = useRef<HTMLTableElement>(null);
  const [measuredActionsWidth, setMeasuredActionsWidth] = useState(defaultActionsWidth);
  const actionsWidth = showRowActions ? measuredActionsWidth : 0;
  const [widths, setWidths] = useState<Record<string, number>>({});
  const measurementCanvas = useRef<HTMLCanvasElement | null>(null);
  const executedFit = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (!columns.fitContent) { executedFit.current = undefined; return; }
    if (!measureContent || !tableRef.current || view !== "table") return;
    if (executedFit.current === (treeId ?? "")) return;
    const table = tableRef.current;
    const canvas = measurementCanvas.current ??= table.ownerDocument.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return;
    const style = getComputedStyle(table);
    const defaultFont=style.font || `${style.fontSize} ${style.fontFamily}`;
    context.font=defaultFont;
    const cache = new Map<string, number>();
    const next = measureContent((text,key) => {
      const format=key?columns.formats?.[key]:undefined;
      const font=format&&(format.fontSize!==undefined||format.bold!==undefined||format.italic!==undefined)
        ? `${format.italic===undefined?style.fontStyle:format.italic?"italic":"normal"} ${format.bold===undefined?style.fontWeight:format.bold?700:400} ${format.fontSize===undefined?style.fontSize:format.fontSize+"px"} ${style.fontFamily}`
        : defaultFont;
      const cacheKey=JSON.stringify([font,text]);
      const known = cache.get(cacheKey);
      if (known !== undefined) return known;
      context.font=font;
      const width = context.measureText(text).width;
      // Bound the cache even when a large tree has unique values.
      if (cache.size < 8192) cache.set(cacheKey, width);
      return width;
    });
    // Consume this request once; measured widths become ordinary saved widths.
    executedFit.current = treeId ?? "";
    columns.setWidths({ ...columns.widths, ...next });
  }, [columns.fitContent, measureContent, view, treeId, columns.formats]);
  const orderKey = columns.ordered.join("|");
  useLayoutEffect(() => {
    if (!tableRef.current || view !== "table") return;
    const headers = [
      ...tableRef.current.querySelectorAll<HTMLTableCellElement>("thead th[data-column-key]"),
    ];
    const corner = tableRef.current.querySelector(".table-actions");
    const measure = () => {
      const scale=tablePresentationScale(tableRef.current);
      if (corner) {
        const measured=corner.getBoundingClientRect().width / scale || defaultActionsWidth;
        setMeasuredActionsWidth(previous=>Math.abs(previous-measured)<.2?previous:measured);
      }
      const next = Object.fromEntries(
        headers.map((header) => [header.dataset.columnKey!, header.getBoundingClientRect().width / scale]),
      );
      setWidths((previous) =>
        Object.keys(previous).length===Object.keys(next).length&&Object.keys(next).every(key=>Math.abs(previous[key]-next[key])<.2) ? previous : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    headers.forEach((header) => observer.observe(header));
    if (corner) observer.observe(corner);
    return () => observer.disconnect();
  }, [orderKey, view, treeId, showRowActions]);
  const [preview, setPreview] = useState<{
    key: string;
    width: number;
    basis: Record<string, number>;
  }>();
  useLayoutEffect(() => setPreview(undefined), [view, treeId, orderKey]);
  const fixed = !!preview || columns.ordered.some((key) => Object.hasOwn(columns.widths, key));
  const renderedWidth = (key: string) =>
    displayWidth(key,
      preview?.key === key
        ? preview.width
        : (preview?.basis[key] ?? columns.widths[key] ?? defaultWidth(key)),
    );
  const measuredWidths = () =>
    Object.fromEntries(
      columns.ordered.map((key) => [
        key,
        displayWidth(key,columns.widths[key] ??
          (fixed ? defaultWidth(key) : widths[key] || defaultWidth(key))),
      ]),
    );
  const adjustWidth = (key: string, width: number) =>
    columns.setWidths({ ...columns.widths, ...(preview?.basis ?? measuredWidths()), [key]: displayWidth(key,width) });
  const pinned = new Set(columns.pinned);
  const columnStyle = (key: string) =>
    pinned.has(key)
      ? {
          insetInlineStart:
            actionsWidth +
            columns.pinned
              .slice(0, columns.pinned.indexOf(key))
              .reduce((sum, previous) => sum + (widths[previous] || 0), 0),
        }
      : undefined;

  function previewWidth(key: string, width: number | undefined) {
    if (width === undefined) setPreview(undefined);
    else
      setPreview((current) => ({
        key,
        width,
        basis: current?.key === key ? current.basis : measuredWidths(),
      }));
  }

  return {
    tableRef,
    actionsWidth,
    pinned,
    columnStyle,
    renderedWidth,
    previewWidth,
    adjustWidth,
    handleWidth: (key: string) =>
      fixed ? renderedWidth(key) : displayWidth(key,Math.round(widths[key] || defaultWidth(key))),
    tableWidth: fixed
      ? actionsWidth + columns.ordered.reduce((total, key) => total + renderedWidth(key), 0)
      : undefined,
  };
}
