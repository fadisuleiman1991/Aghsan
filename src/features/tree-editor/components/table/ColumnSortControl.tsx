"use client";
import { ContextHelpButton } from "../../../../workspace/components/DialogHelp";
import { useRef, useState } from "react";
import { usePreferences } from "../../../preferences/preferences";
import { messages } from "../../../../shared/i18n/translations";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import ActionButton from "../../../../shared/ui/ActionButton";
import Dialog from "../../../../shared/ui/Dialog";
import { useDialogChild } from "../../../../shared/ui/hooks/useDialogChild";
import type { SortColumn } from "../../fixed-value-order";

type Props = {
  label: string;
  criterion?: SortColumn;
  priority: number;
  count: number;
  onClick: () => void;
  onReorder: (priority: number) => void;
  onCancel: () => void;
};

export default function ColumnSortControl({
  label,
  criterion,
  priority,
  count,
  onClick,
  onReorder,
  onCancel,
}: Props) {
  const { t, language } = usePreferences();
  const [choosing, setChoosing] = useState(false);
  const child = useDialogChild(choosing);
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
      {choosing && active && child.render(
        <Dialog
          className="bulk-dialog column-sort-dialog"
          desktopWidth="comfortable"
          open={choosing && child.active}
          title={title}
          aria-label={title}
          onCloseRequest={() => dismiss()}
          headingActions={<ContextHelpButton topic="sortPriority" title={title}/>}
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
            <ActionButton onClick={()=>{onCancel();dismiss();}}>{t(messages.cancelColumnSort)}</ActionButton>
          </div>
        </Dialog>
      )}
    </>
  );
}
