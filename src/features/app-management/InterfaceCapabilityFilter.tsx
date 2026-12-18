"use client";
import { ListFilter } from "lucide-react";
import { useState } from "react";
import Dialog from "../../shared/ui/Dialog";
import ConfirmationContent from "../../shared/ui/ConfirmationContent";
import ActionButton from "../../shared/ui/ActionButton";
import { messages as m } from "../../shared/i18n/translations";
import type { Translate } from "../../workspace/contracts";
import { interfaceCapabilities, type InterfaceCapability } from "./interface-capabilities";

export default function InterfaceCapabilityFilter({
  chosen,
  onApply,
  onClose,
  t,
}: {
  chosen: readonly InterfaceCapability[];
  onApply: (next: InterfaceCapability[]) => void;
  onClose: () => void;
  t: Translate;
}) {
  const [values, setValues] = useState<InterfaceCapability[]>([...chosen]);
  return (
    <Dialog open title={t(m.systemCapabilities)} onCloseRequest={onClose} className="modal">
      <ConfirmationContent
        question={t(m.systemCapabilityFilterHint)}
        details={
          <div className="interface-capability-choices">
            {interfaceCapabilities.map(({ id, label }) => (
              <label key={id} className="check-label">
                <input
                  type="checkbox"
                  checked={values.includes(id)}
                  onChange={(event) =>
                    setValues(
                      event.target.checked
                        ? [...values, id]
                        : values.filter((value) => value !== id),
                    )
                  }
                />
                {t(label)}
              </label>
            ))}
            {values.length > 0 && (
              <ActionButton className="button" onClick={() => setValues([])}>
                {t(m.systemClearCapabilitySelection)}
              </ActionButton>
            )}
          </div>
        }
        confirmLabel={t(m.apply)}
        cancelLabel={t(m.cancel)}
        onConfirm={() => onApply(values)}
        onCancel={onClose}
      />
    </Dialog>
  );
}

export function InterfaceCapabilityButton({
  count,
  onClick,
  t,
}: {
  count: number;
  onClick: () => void;
  t: Translate;
}) {
  const title = t(m.systemCapabilities);
  return (
    <ActionButton
      type="button"
      className="button"
      title={title}
      aria-label={title}
      aria-haspopup="dialog"
      data-active={count > 0 || undefined}
      onClick={onClick}
    >
      <ListFilter size={17} aria-hidden="true" />
      <span className="workspace-action-label">{title}</span>
      {count > 0 && <span aria-label={t(m.systemCapabilityCount, count)}>{count}</span>}
    </ActionButton>
  );
}
