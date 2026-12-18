"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { useTableColumns } from "./useTableColumns";

type Columns = Pick<
  ReturnType<typeof useTableColumns>,
  "ordered" | "pinned" | "widths" | "setWidths"
>;
const defaultWidth = (key: string) => (key === "name" ? 240 : 170);
const defaultActionsWidth = 76;

/** Owns DOM measurement, the live resize preview, and sticky-column offsets. */
export function useTableColumnLayout(columns: Columns, view: string, treeId: string | undefined) {
  const tableRef = useRef<HTMLTableElement>(null);
  const [actionsWidth, setActionsWidth] = useState(defaultActionsWidth);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const orderKey = columns.ordered.join("|");
  useLayoutEffect(() => {
    if (!tableRef.current || view !== "table") return;
    const headers = [
      ...tableRef.current.querySelectorAll<HTMLTableCellElement>("thead th[data-column-key]"),
    ];
    const corner = tableRef.current.querySelector(".table-actions");
    const measure = () => {
      setActionsWidth(corner?.getBoundingClientRect().width || defaultActionsWidth);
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
  }, [orderKey, view, treeId]);
  const [preview, setPreview] = useState<{
    key: string;
    width: number;
    basis: Record<string, number>;
  }>();
  useLayoutEffect(() => setPreview(undefined), [view, treeId, orderKey]);
  const fixed = !!preview || columns.ordered.some((key) => Object.hasOwn(columns.widths, key));
  const renderedWidth = (key: string) =>
    preview?.key === key
      ? preview.width
      : (preview?.basis[key] ?? columns.widths[key] ?? defaultWidth(key));
  const measuredWidths = () =>
    Object.fromEntries(
      columns.ordered.map((key) => [
        key,
        columns.widths[key] ??
          (fixed ? defaultWidth(key) : Math.round(widths[key] || defaultWidth(key))),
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
      Math.round(widths[key] || (fixed ? renderedWidth(key) : defaultWidth(key))),
    tableWidth: fixed
      ? actionsWidth + columns.ordered.reduce((total, key) => total + renderedWidth(key), 0)
      : undefined,
  };
}
