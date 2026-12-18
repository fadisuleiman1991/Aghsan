"use client";
import { Ellipsis, Info, Layers, ListChecks, Star } from "lucide-react";
import type { Node } from "../../../../domain/trees/model";
import { messages } from "../../../../shared/i18n/translations";
import CountLabel from "../../../../shared/ui/CountLabel";
import { useWorkspace } from "../../../../workspace/context";
import { useCardActionFit } from "../../hooks/useCardActionFit";
import { useNodeTypeState } from "../fields/NodeTypeProvider";
import TaskStatusField from "../tasks/TaskStatusField";

export default function CardActionFooter({
  node,
  name,
  branchCount,
  onShowDetails,
}: {
  node: Node;
  name: string;
  branchCount: number;
  onShowDetails?: (node: Node) => void;
}) {
  const {
    $tr,
    depth,
    openCardOperations,
    canEdit,
    busy,
    multiIds,
    favoritesReady,
    favoriteIds,
    toggleFavoriteForNode,
  } = useWorkspace();
  const taskStatus =
    useNodeTypeState()?.tasks && !node.shortcutTo && node.kind === "item" && canEdit;
  const favorite = favoriteIds?.has(node.id) ?? false;
  const favoriteLabel = $tr(
    favorite ? messages.removeNodeFromFavorites : messages.addNodeToFavorites,
  );
  const bulkLabel = $tr(messages.bulkOperations);
  const grouped = canEdit && multiIds.has(node.id);
  const { footer, hidden } = useCardActionFit(grouped, !!onShowDetails, !!taskStatus);
  const open = () => {
    const cardWidth = footer.current?.closest(".node-card")?.getBoundingClientRect().width;
    openCardOperations(node.id, { branchCount, hidden, onShowDetails, cardWidth });
  };

  return (
    <div
      ref={footer}
      className="card-footer node-buttons card-action-footer"
      data-task-status-action={taskStatus || undefined}
    >
      <span
        className="muted card-branch-count"
        data-card-shortcut="branches"
        data-overflowed={hidden.has("branches") || undefined}
      >
        <CountLabel count={branchCount} label={$tr(messages.branches)} />
      </span>
      {onShowDetails && (
        <button
          type="button"
          className="icon-button"
          data-card-shortcut="info"
          data-overflowed={hidden.has("info") || undefined}
          aria-label={$tr(messages.propertiesOf) + name}
          title={$tr(messages.viewItemDetails)}
          onClick={(event) => {
            event.stopPropagation();
            onShowDetails(node);
          }}
        >
          <Info size={16} aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        className="icon-button"
        data-card-shortcut="favorite"
        data-overflowed={hidden.has("favorite") || undefined}
        aria-label={favoriteLabel + ": " + name}
        title={favoriteLabel}
        disabled={!favoritesReady}
        onClick={(event) => {
          event.stopPropagation();
          toggleFavoriteForNode(node.id);
        }}
      >
        <Star size={16} aria-hidden="true" fill={favorite ? "currentColor" : "none"} />
      </button>
      {!node.shortcutTo && (
        <button
          type="button"
          className="icon-button"
          data-card-shortcut="level"
          data-overflowed={hidden.has("level") || undefined}
          aria-label={$tr(messages.openDescendantsOf) + name}
          title={$tr(messages.enterTheNextLevel)}
          onClick={(event) => {
            event.stopPropagation();
            depth(node);
          }}
        >
          <Layers size={16} aria-hidden="true" />
        </button>
      )}
      {grouped && (
        <button
          type="button"
          className="icon-button"
          data-card-shortcut="bulk"
          data-overflowed={hidden.has("bulk") || undefined}
          aria-label={bulkLabel + " (" + multiIds.size + ")"}
          title={bulkLabel}
          disabled={busy}
          aria-haspopup="dialog"
          onClick={(event) => {
            event.stopPropagation();
            open();
          }}
        >
          <ListChecks size={18} aria-hidden="true" />
        </button>
      )}
      {taskStatus && <TaskStatusField node={node} card />}
      <button
        type="button"
        className="icon-button card-action-menu"
        aria-label={$tr(messages.operationsFor) + name}
        title={$tr(messages.nodeOperations)}
        aria-haspopup="dialog"
        onClick={(event) => {
          event.stopPropagation();
          open();
        }}
      >
        <Ellipsis size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
