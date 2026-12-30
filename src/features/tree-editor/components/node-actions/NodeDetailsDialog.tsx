"use client";
import type { Node } from "../../../../domain/trees/model";
import { messages } from "../../../../shared/i18n/translations";
import Dialog from "../../../../shared/ui/Dialog";
import { useWorkspace } from "../../../../workspace/context";
import NodeCard from "../cards/NodeCard";

/** Shared full-details dialog, reached from any view or node operation. */
export default function NodeDetailsDialog({ node, onClose, onNavigate }: {
  node?: Node;
  onClose: () => void;
  onNavigate: (node: Node) => void;
}) {
  const { $tr } = useWorkspace();
  return (
    <Dialog
      open={!!node}
      onCloseRequest={onClose}
      className="bulk-dialog full-node-dialog"
      aria-label={$tr(messages.fullDetails)}
      title={$tr(messages.fullDetails)}
    >
      {node && <NodeCard node={node} inspector staticDetails onOpenFullDetails={onNavigate} />}
    </Dialog>
  );
}
