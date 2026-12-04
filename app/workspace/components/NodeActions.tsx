"use client";
import { Ellipsis, Layers, Info } from "lucide-react";
import type { Node } from "../../lib/model";
import { useWorkspace } from "../context";

export default function NodeActions({ node: n }: { node: Node }) {
  const { $tr, depth, setSelected, setShowProps, setOps, ops } = useWorkspace();
  return (
    <div className="node-buttons">
      <button
        className="icon-button"
        title={$tr("دخول إلى المستوى التالي")}
        aria-label={$tr("دخول إلى فروع ") + n.name}
        onClick={(e) => {
          e.stopPropagation();
          depth(n);
        }}
      >
        <Layers size={16} />
      </button>
      <button
        className="icon-button"
        title={$tr("عرض تفاصيل الغرض")}
        aria-label={$tr("خصائص ") + n.name}
        onClick={(e) => {
          e.stopPropagation();
          setSelected(n.id);
          setShowProps(true);
        }}
      >
        <Info size={16} />
      </button>
      <button
        className="icon-button"
        title={$tr("عمليات العقدة")}
        aria-label={$tr("عمليات ") + n.name}
        onClick={(e) => {
          e.stopPropagation();
          setOps(ops === n.id ? null : n.id);
        }}
      >
        <Ellipsis size={18} />
      </button>
    </div>
  );
}
