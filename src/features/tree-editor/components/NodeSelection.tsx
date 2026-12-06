"use client";
import { messages } from "../../../shared/i18n/translations";
import { descendants } from "../../../domain/trees/model";
import { useNodeCardsState } from "../../../workspace/context";
export default function NodeSelection({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const { tree, multiIds, toggleMulti, $tr } = useNodeCardsState();
  const branch = tree ? descendants(tree.nodes, id) : new Set([id]);
  const selected = multiIds.has(id),
    all = selected && [...branch].every((k) => multiIds.has(k));
  return (
    <input
      type="checkbox"
      aria-checked={selected && !all ? "mixed" : selected}
      checked={selected}
      ref={(el) => {
        if (el) el.indeterminate = selected && !all;
      }}
      aria-label={$tr(messages.select) + name}
      title={$tr(
        all ? messages.selectedWithChildren : selected ? messages.selectedAlone : messages.notSelected,
      )}
      onClick={(e) => e.stopPropagation()}
      onChange={() => toggleMulti(id)}
    />
  );
}
