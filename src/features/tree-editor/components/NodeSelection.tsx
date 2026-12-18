"use client";
import { messages } from "../../../shared/i18n/translations";
import { descendants } from "../../../domain/trees/model";
import { useWorkspace } from "../../../workspace/context";
export default function NodeSelection({
  id,
  name,
  includeBranch = true,
}: {
  id: string;
  name: string;
  includeBranch?: boolean;
}) {
  const { tree, multiIds, toggleMulti, $tr } = useWorkspace();
  const branch = includeBranch && tree ? descendants(tree.nodes, id) : new Set([id]);
  const selected = multiIds.has(id),
    all = selected && [...branch].every((k) => multiIds.has(k));
  return (
    <input
      type="checkbox"
      className="node-selection"
      aria-checked={selected && !all ? "mixed" : selected}
      checked={selected}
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
      onChange={() => toggleMulti(id)}
    />
  );
}
