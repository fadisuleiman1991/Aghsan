"use client";
import { useRef, useState, type ReactNode } from "react";
import { usePreferences } from "../../../preferences/preferences";
import { messages } from "../../../../shared/i18n/translations";
import ActionButton from "../../../../shared/ui/ActionButton";
import Dialog from "../../../../shared/ui/Dialog";
import type { SortColumn } from "../../fixed-value-order";

type Props = {
  label: string;
  children: ReactNode;
  criterion?: SortColumn;
  priority: number;
  count: number;
  onClick: () => void;
  onTogglePin: () => void;
  onReorder: (priority: number) => void;
};

const holdMilliseconds = 500;
const moveTolerance = 9;

export default function ColumnSortControl({
  label,
  children,
  criterion,
  priority,
  count,
  onClick,
  onTogglePin,
  onReorder,
}: Props) {
  const { t, language } = usePreferences();
  const [choosing, setChoosing] = useState(false);
  const press = useRef<{ id: number; start: number; x: number; y: number } | null>(null);
  const ignoreClick = useRef(false);
  const sortRef = useRef<HTMLButtonElement>(null);
  const rankRef = useRef<HTMLButtonElement>(null);
  const pinned = priority >= 0;
  const format = new Intl.NumberFormat(language);
  const pinHint = t(pinned ? messages.sortUnpinHint : messages.sortPinHint, label);
  const title = t(messages.sortPriorityForColumn, label);
  const toggle = () => {
    onTogglePin();
    if (!pinned) setChoosing(true);
  };
  const dismiss = (nextFocus: "rank" | "sort" = "rank") => {
    setChoosing(false);
    requestAnimationFrame(() => (nextFocus === "rank" ? rankRef : sortRef).current?.focus());
  };

  return (
    <>
      <button
        type="button"
        ref={sortRef}
        className="column-sort-trigger"
        title={pinHint}
        aria-description={pinHint}
        aria-keyshortcuts="Shift+Enter"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          ignoreClick.current = false;
          press.current = {
            id: event.pointerId,
            start: event.timeStamp,
            x: event.clientX,
            y: event.clientY,
          };
        }}
        onPointerMove={(event) => {
          const down = press.current;
          if (
            down?.id === event.pointerId &&
            Math.hypot(event.clientX - down.x, event.clientY - down.y) >= moveTolerance
          ) {
            press.current = null;
            ignoreClick.current = true;
          }
        }}
        onPointerLeave={() => {
          press.current = null;
        }}
        onPointerCancel={() => {
          press.current = null;
        }}
        onPointerUp={(event) => {
          const down = press.current;
          press.current = null;
          if (down?.id !== event.pointerId || event.timeStamp - down.start < holdMilliseconds)
            return;
          ignoreClick.current = true;
          event.preventDefault();
          toggle();
        }}
        onContextMenu={(event) => {
          if (press.current) event.preventDefault();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.shiftKey) {
            event.preventDefault();
            event.stopPropagation();
            if (!event.repeat) toggle();
          }
        }}
        onClick={(event) => {
          if (event.detail !== 0 && ignoreClick.current) {
            ignoreClick.current = false;
            return;
          }
          onClick();
        }}
      >
        {children}
        {criterion && <span aria-hidden="true"> {criterion.dir < 0 ? "↓" : "↑"}</span>}
      </button>
      {pinned && (
        <button
          type="button"
          className="column-sort-rank"
          ref={rankRef}
          aria-haspopup="dialog"
          title={title}
          aria-label={title + " · " + format.format(priority + 1)}
          onClick={() => setChoosing(true)}
        >
          {format.format(priority + 1)}
        </button>
      )}
      {choosing && pinned && (
        <Dialog
          className="bulk-dialog column-sort-dialog"
          open={choosing}
          title={title}
          aria-label={title}
          onCloseRequest={() => dismiss()}
        >
          <p className="action-hint">{t(messages.sortPriorityHint)}</p>
          <div className="filter-symbols">
            {Array.from({ length: count }, (_, index) => (
              <ActionButton
                key={index}
                aria-pressed={index === priority}
                onClick={() => {
                  onReorder(index);
                  dismiss();
                }}
              >
                {format.format(index + 1)}
              </ActionButton>
            ))}
          </div>
          <ActionButton
            className="text-button column-sort-unpin"
            onClick={() => {
              onTogglePin();
              dismiss("sort");
            }}
          >
            {t(messages.sortUnpin)}
          </ActionButton>
        </Dialog>
      )}
    </>
  );
}
