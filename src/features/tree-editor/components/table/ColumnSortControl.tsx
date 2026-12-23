"use client";
import { useRef, useState } from "react";
import { usePreferences } from "../../../preferences/preferences";
import { messages } from "../../../../shared/i18n/translations";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import ActionButton from "../../../../shared/ui/ActionButton";
import Dialog from "../../../../shared/ui/Dialog";
import type { SortColumn } from "../../fixed-value-order";

type Props = {
  label: string;
  criterion?: SortColumn;
  priority: number;
  count: number;
  onClick: () => void;
  onReorder: (priority: number) => void;
};

export default function ColumnSortControl({
  label,
  criterion,
  priority,
  count,
  onClick,
  onReorder,
}: Props) {
  const { t, language } = usePreferences();
  const [choosing, setChoosing] = useState(false);
  const rankRef = useRef<HTMLButtonElement>(null);
  const active = priority >= 0;
  const format = new Intl.NumberFormat(language);
  const title = t(messages.sortPriorityForColumn, label);
  const SortIcon = !criterion ? ArrowUpDown : criterion.dir > 0 ? ArrowUp : ArrowDown;
  const dismiss = () => {
    setChoosing(false);
    requestAnimationFrame(() => rankRef.current?.focus());
  };

  return (
    <>
      <button
        type="button"
        className="column-sort-trigger"
        title={t(messages.sortColumnBy, label)}
        aria-label={t(messages.sortColumnBy, label)}
        onClick={onClick}
      >
        <SortIcon size={15} aria-hidden />
      </button>
      {active ? (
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
      ) : <span className="column-sort-rank-space" aria-hidden />}
      {choosing && active && (
        <Dialog
          className="bulk-dialog column-sort-dialog"
          open={choosing}
          title={title}
          aria-label={title}
          onCloseRequest={() => dismiss()}
        >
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
        </Dialog>
      )}
    </>
  );
}
