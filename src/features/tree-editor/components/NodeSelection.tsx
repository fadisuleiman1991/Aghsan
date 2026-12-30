"use client";
import { messages } from "../../../shared/i18n/translations";
import { descendants } from "../../../domain/trees/model";
import { useWorkspace } from "../../../workspace/context";
export default function NodeSelection({
  id,
  name,
  includeBranch = true,
  disabled = false,
}: {
  id: string;
  name: string;
  includeBranch?: boolean;
  disabled?: boolean;
}) {
  const { tree, multiIds, toggleMulti, $tr, filterEligibleIds } = useWorkspace();
  const branch = new Set([...(includeBranch && tree ? descendants(tree.nodes, id) : new Set([id]))].filter(key=>!filterEligibleIds||filterEligibleIds.has(key)));
  const unavailable=disabled||!!filterEligibleIds&&!filterEligibleIds.has(id);
  const selected = !unavailable&&multiIds.has(id),
    all = selected && [...branch].every((k) => multiIds.has(k));
  return (
    <input
      type="checkbox"
      className="node-selection"
      aria-checked={selected && !all ? "mixed" : selected}
      checked={selected}
      disabled={unavailable}
      ref={(el) => {
        if (el) el.indeterminate = selected && !all;
      }}
      aria-label={$tr(messages.select) + name}
      title={$tr(
        all && includeBranch
          ? messages.selectedWithChildren
          : selected
            ? messages.selectedAlone
            : messages.notSelected,
      )}
      onClick={(e) => e.stopPropagation()}
      onChange={() => {if(!unavailable)toggleMulti(id);}}
    />
  );
}
