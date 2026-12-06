"use client";
import { Star } from "lucide-react";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";

export default function FavoriteNodes() {
  const { $tr, favoritesReady, favoritesOnly, setFavoritesOnly } = useWorkspace();
  const title = $tr(messages.favoriteNodes);
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={title}
      aria-pressed={favoritesOnly}
      title={title}
      disabled={!favoritesReady}
      onClick={() => setFavoritesOnly(!favoritesOnly)}
    >
      <Star size={17} fill={favoritesOnly ? "currentColor" : "none"} />
    </button>
  );
}
