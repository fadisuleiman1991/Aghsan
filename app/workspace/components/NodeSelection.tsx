"use client";
import { descendants } from "../../lib/model";
import { useWorkspace } from "../context";
export default function NodeSelection({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const { tree, multiIds, toggleMulti, $tr } = useWorkspace();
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
      aria-label={$tr("تحديد ") + name}
      title={$tr(
        all ? "محدد مع الأبناء" : selected ? "محدد لوحده" : "غير محدد",
      )}
      onClick={(e) => e.stopPropagation()}
      onChange={() => toggleMulti(id)}
    />
  );
}
