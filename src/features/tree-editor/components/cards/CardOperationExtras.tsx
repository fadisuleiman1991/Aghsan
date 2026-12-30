"use client";
import type { CSSProperties } from "react";
import { Info, Layers, ListChecks, Star } from "lucide-react";
import type { Node } from "../../../../domain/trees/model";
import { messages } from "../../../../shared/i18n/translations";
import ActionButton from "../../../../shared/ui/ActionButton";
import { useWorkspace } from "../../../../workspace/context";

export function useCardOperationSize(): { className: string; style?: CSSProperties } {
  const width = useWorkspace().cardOperation?.cardWidth;
  return width && Number.isFinite(width)
    ? {
        className: " card-sized-operations-dialog",
        style: { "--ui-card-source-width": Math.round(width) + "px" } as CSSProperties,
      }
    : { className: "" };
}

export function CardBranchCount() {
  const { $tr, cardOperation } = useWorkspace();
  if (!cardOperation) return null;
  const count = cardOperation.branchCount;
  const label = count + " " + $tr(messages.branches);
  return (
    <span className="card-operations-branch-count" aria-label={label} title={label}>
      {" "}
      ({count})
    </span>
  );
}

export function CardOverflowEntries({ node }: { node: Node }) {
  const {
    $tr,
    cardOperation,
    tree,
    canEdit,
    busy,
    multiIds,
    selected,
    favoritesReady,
    favoriteIds,
    depth,
    toggleFavoriteForNode,
    setOps,
  } = useWorkspace();
  // A menu opened from the general operations bar has no card measurement.
  // Its selected-node favorite action must still be reachable without opening
  // a particular row/card; use the same callback and readiness check.
  const hidden=cardOperation?.hidden;
  const onShowDetails=cardOperation?.onShowDetails;
  const grouped = canEdit && multiIds.has(node.id);
  const favorite = favoriteIds?.has(node.id) ?? false;
  const groupAnchor =
    !!cardOperation && canEdit && !grouped && multiIds.size
      ? (tree?.nodes.find((item) => item.id === selected && multiIds.has(item.id)) ??
        tree?.nodes.find((item) => multiIds.has(item.id)))
      : undefined;
  const hasDetails = hidden?.has("info") && !!onShowDetails;
  const hasFavorite = cardOperation?!!hidden?.has("favorite"):!!tree&&!tree.id?.startsWith("system-")&&typeof toggleFavoriteForNode==="function";
  const hasLevel = grouped && hidden?.has("level");
  if (!hasDetails && !hasFavorite && !hasLevel && !groupAnchor) return null;

  const run = (action: () => void) => {
    setOps(null);
    action();
  };
  return (
    <div className="operation-menu embedded card-operation-extras">
      {hasLevel && (
        <ActionButton type="button" onClick={() => run(() => depth(node))}>
          <Layers size={16} aria-hidden="true" />
          {$tr(messages.openDescendants)}
        </ActionButton>
      )}
      {hasDetails && (
        <ActionButton type="button" onClick={() => run(() => onShowDetails?.(node))}>
          <Info size={16} aria-hidden="true" />
          {$tr(messages.viewItemDetails)}
        </ActionButton>
      )}
      {hasFavorite && (
        <ActionButton
          type="button"
          disabled={!favoritesReady}
          onClick={() => run(() => toggleFavoriteForNode(node.id))}
        >
          <Star size={16} aria-hidden="true" fill={favorite ? "currentColor" : "none"} />
          {$tr(favorite ? messages.removeNodeFromFavorites : messages.addNodeToFavorites)}
        </ActionButton>
      )}
      {groupAnchor && (
        <ActionButton type="button" disabled={busy} onClick={() => setOps(groupAnchor.id)}>
          <ListChecks size={16} aria-hidden="true" />
          {$tr(messages.bulkOperations) + " (" + multiIds.size + ")"}
        </ActionButton>
      )}
    </div>
  );
}
