"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { useTableColumns } from "./useTableColumns";
import { clampColumnWidth } from "../table-columns";

type Columns = Pick<
  ReturnType<typeof useTableColumns>,
  "ordered" | "pinned" | "widths" | "setWidths" | "fitContent"
>;
const defaultWidth = (key: string) => (key === "name" ? 240 : 170);
const defaultActionsWidth = 76;

/** Owns DOM measurement, the live resize preview, and sticky-column offsets. */
export function useTableColumnLayout(
  columns: Columns,
  view: string,
  treeId: string | undefined,
  showRowActions = true,
  measureContent?: (measure: (text: string) => number) => Record<string, number>,
) {
  const tableRef = useRef<HTMLTableElement>(null);
  const [measuredActionsWidth, setMeasuredActionsWidth] = useState(defaultActionsWidth);
  const actionsWidth = showRowActions ? measuredActionsWidth : 0;
  const [widths, setWidths] = useState<Record<string, number>>({});
  const measurementCanvas = useRef<HTMLCanvasElement | null>(null);
  const [contentWidths, setContentWidths] = useState<Record<string, number>>({});
  useLayoutEffect(() => {
    if (!columns.fitContent || !measureContent || !tableRef.current || view !== "table") return;
    const table = tableRef.current;
    const canvas = measurementCanvas.current ??= table.ownerDocument.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return;
    const style = getComputedStyle(table);
    context.font = style.font || `${style.fontSize} ${style.fontFamily}`;
    const cache = new Map<string, number>();
    const next = measureContent(text => {
      const known = cache.get(text);
      if (known !== undefined) return known;
      const width = context.measureText(text).width;
      // Bound the cache even when a large tree has unique values.
      if (cache.size < 8192) cache.set(text, width);
      return width;
    });
    setContentWidths(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
  }, [columns.fitContent, measureContent, view, treeId]);
  const orderKey = columns.ordered.join("|");
  useLayoutEffect(() => {
    if (!tableRef.current || view !== "table") return;
    const headers = [
      ...tableRef.current.querySelectorAll<HTMLTableCellElement>("thead th[data-column-key]"),
    ];
    const corner = tableRef.current.querySelector(".table-actions");
    const measure = () => {
      if (corner) setMeasuredActionsWidth(corner.getBoundingClientRect().width || defaultActionsWidth);
      const next = Object.fromEntries(
        headers.map((header) => [header.dataset.columnKey!, header.getBoundingClientRect().width]),
      );
      setWidths((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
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
  const fixed = !!preview || columns.fitContent || columns.ordered.some((key) => Object.hasOwn(columns.widths, key));
  const renderedWidth = (key: string) =>
    clampColumnWidth(
      preview?.key === key
        ? preview.width
        : (preview?.basis[key] ?? (columns.fitContent ? contentWidths[key] : columns.widths[key]) ?? defaultWidth(key)),
    );
  const measuredWidths = () =>
    Object.fromEntries(
      columns.ordered.map((key) => [
        key,
        (columns.fitContent ? contentWidths[key] : columns.widths[key]) ??
          (fixed ? defaultWidth(key) : clampColumnWidth(widths[key] || defaultWidth(key))),
      ]),
    );
  const adjustWidth = (key: string, width: number) =>
    columns.setWidths({ ...columns.widths, ...(preview?.basis ?? measuredWidths()), [key]: width });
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
      fixed ? renderedWidth(key) : Math.round(widths[key] || defaultWidth(key)),
    tableWidth: fixed
      ? actionsWidth + columns.ordered.reduce((total, key) => total + renderedWidth(key), 0)
      : undefined,
  };
}
