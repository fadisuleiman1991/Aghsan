"use client";
import CountLabel from "../../../shared/ui/CountLabel";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";

export default function TreeNodeCounts({ compact = false }: { compact?: boolean }) {
  const { $tr, view, levelNodes, visibleRows, multiIds, filterContextIds } = useWorkspace();
  const visible = view === "grid" || view === "slides" ? levelNodes.length : visibleRows.filter(({node})=>!filterContextIds?.has(node.id)).length;

  return (
    <span className="workspace-visible-count">
      <CountLabel
        count={visible}
        label={$tr(compact ? messages.visibleNodeCountShort : messages.visibleNodes)}
      />
      <span className="separator" aria-hidden="true">
        ·
      </span>
      <CountLabel
        count={multiIds.size}
        label={$tr(compact ? messages.selectedNodeCountShort : messages.selectedNodes)}
      />
    </span>
  );
}
