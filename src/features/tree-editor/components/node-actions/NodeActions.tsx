"use client";
import { messages } from "../../../../shared/i18n/translations";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { Ellipsis, Layers, Info, Star, ListChecks } from "lucide-react";
import type { Node } from "../../../../domain/trees/model";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";

export default function NodeActions({
  node: n,
  onShowDetails,
  disabled = false,
}: {
  node: Node | null;
  onShowDetails?: (node: Node) => void;
  disabled?: boolean;
}) {
  const {
    $tr,
    depth,
    setOps,
    ops,
    view,
    flatCardSorting,
    favoriteIds,
    favoritesReady,
    toggleFavoriteForNode,
    multiIds,
    canEdit,
  } = useWorkspace();
  const { language, dataDictionary } = usePreferences();
  const name = n ? translatedTreeText(n, n.name, language, dataDictionary) : "";
  const isFavorite = n ? (favoriteIds?.has(n.id) ?? false) : false;
  const bulk = !!n && canEdit && multiIds.has(n.id);
  const favoriteAction = $tr(
    isFavorite ? messages.removeNodeFromFavorites : messages.addNodeToFavorites,
  );
  const showCardActions = view === "grid" || view === "slides";
  return (
    <div className="node-buttons">
      {showCardActions && (
        <>
          {(!flatCardSorting || n?.shortcutTo) && <button
            className="icon-button card-action-level"
            title={$tr(messages.enterTheNextLevel)}
            aria-label={n ? $tr(messages.openDescendantsOf) + name : $tr(messages.openDescendants)}
            disabled={disabled||!n}
            onClick={(e) => {
              e.stopPropagation();
              if (n&&!disabled) depth(n);
            }}
          >
            <Layers size={16} />
          </button>}
          {(onShowDetails || !n) && (
            <button
              type="button"
              className="icon-button card-action-info"
              title={$tr(messages.viewItemDetails)}
              aria-label={n ? $tr(messages.propertiesOf) + name : $tr(messages.viewItemDetails)}
              disabled={disabled||!n}
              onClick={(e) => {
                e.stopPropagation();
                if (n&&!disabled) onShowDetails?.(n);
              }}
            >
              <Info size={16} />
            </button>
          )}
        </>
      )}
      <button
        type="button"
        className="icon-button card-action-favorite"
        title={favoriteAction}
        aria-label={n ? favoriteAction + ": " + name : favoriteAction}
        disabled={disabled||!n || !favoritesReady}
        onClick={(event) => {
          event.stopPropagation();
          if (n&&!disabled) toggleFavoriteForNode(n.id);
        }}
      >
        <Star size={16} fill={isFavorite ? "currentColor" : "none"} />
      </button>
      <button
        className="icon-button"
        title={$tr(bulk ? messages.bulkOperations : messages.nodeOperations)}
        aria-label={
          n
            ? (bulk
                ? $tr(messages.bulkOperations) + " (" + multiIds.size + "): "
                : $tr(messages.operationsFor)) + name
            : $tr(messages.nodeOperations)
        }
        disabled={disabled||!n}
        onClick={(e) => {
          e.stopPropagation();
          if (n&&!disabled) setOps(ops === n.id ? null : n.id);
        }}
      >
        {bulk ? <ListChecks size={18} /> : <Ellipsis size={18} />}
      </button>
    </div>
  );
}
