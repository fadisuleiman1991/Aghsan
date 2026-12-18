"use client";
import { messages as m } from "../../shared/i18n/translations";
import ActionButton from "../../shared/ui/ActionButton";
import type { Translate } from "../../workspace/contracts";

export default function SystemTreeFooter({
  t,
  interfaceMode,
  editLayout,
  missingSources,
  newCatalog,
  refreshDisabled,
  updateApplication,
  applied,
  canReadSource,
}: {
  t: Translate;
  interfaceMode: boolean;
  editLayout: boolean;
  missingSources: number;
  newCatalog: boolean;
  refreshDisabled: boolean;
  updateApplication: () => unknown;
  applied: string;
  canReadSource: boolean;
}) {
  return (
    <div className="workspace-footer">
      <span>
        {t(
          interfaceMode
            ? m.systemLayoutDragHint
            : editLayout
              ? m.systemOperationsOrderHint
              : m.systemLockedStructure,
        )}
      </span>
      {missingSources > 0 && (
        <span role="status">{t(m.systemSourcesNeedReview, missingSources)}</span>
      )}
      {newCatalog && (
        <div role="status" className="inline">
          <span>{t(m.systemCatalogUpdate)}</span>
          <ActionButton
            type="button"
            className="button"
            disabled={refreshDisabled}
            onClick={() => void updateApplication()}
          >
            {t(m.refresh)}
          </ActionButton>
        </div>
      )}
      {applied ? (
        <span role="status">{t(applied)}</span>
      ) : (
        !canReadSource && <span>{t(m.systemCodeRestricted)}</span>
      )}
    </div>
  );
}
