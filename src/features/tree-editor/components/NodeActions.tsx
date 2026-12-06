"use client";
import { messages } from "../../../shared/i18n/translations";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import { Ellipsis, Layers, Info, Star } from "lucide-react";
import type { Node } from "../../../domain/trees/model";
import { useNodeCardsState } from "../../../workspace/context";
import { usePreferences } from "../../preferences/preferences";

export default function NodeActions({ node: n }: { node: Node | null }) {
  const { $tr, depth, setSelected, setShowProps, setOps, ops, view, favoriteIds, favoritesReady, toggleFavorite } = useNodeCardsState();
  const { language, dataDictionary } = usePreferences();
  const name = n ? translatedTreeText(n, n.name, language, dataDictionary) : "";
  const isFavorite = n ? favoriteIds?.has(n.id) ?? false : false;
  const favoriteAction = $tr(isFavorite ? messages.removeNodeFromFavorites : messages.addNodeToFavorites);
  const showCardActions = view === "grid" || view === "slides";
  return (
    <div className="node-buttons">
      {showCardActions && (
        <>
          <button
            className="icon-button"
            title={$tr(messages.enterTheNextLevel)}
            aria-label={n ? $tr(messages.openDescendantsOf) + name : $tr(messages.openDescendants)}
            disabled={!n}
            onClick={(e) => {
              e.stopPropagation();
              if (n) depth(n);
            }}
          >
            <Layers size={16} />
          </button>
          <button
            className="icon-button"
            title={$tr(messages.viewItemDetails)}
            aria-label={n ? $tr(messages.propertiesOf) + name : $tr(messages.viewItemDetails)}
            disabled={!n}
            onClick={(e) => {
              e.stopPropagation();
              if (!n) return;
              setSelected(n.id);
              setShowProps(true);
            }}
          >
            <Info size={16} />
          </button>
        </>
      )}
      <button
        type="button"
        className="icon-button"
        title={favoriteAction}
        aria-label={n ? favoriteAction + ": " + name : favoriteAction}
        disabled={!n || !favoritesReady}
        onClick={(event) => {
          event.stopPropagation();
          if (n) toggleFavorite(n.id);
        }}
      >
        <Star size={16} fill={isFavorite ? "currentColor" : "none"} />
      </button>
      <button
        className="icon-button"
        title={$tr(messages.nodeOperations)}
        aria-label={n ? $tr(messages.operationsFor) + name : $tr(messages.nodeOperations)}
        disabled={!n}
        onClick={(e) => {
          e.stopPropagation();
          if (n) setOps(ops === n.id ? null : n.id);
        }}
      >
        <Ellipsis size={18} />
      </button>
    </div>
  );
}
