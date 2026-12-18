"use client";
import { useManagementConfig } from "../../../app-management/useManagementConfig";
import { shortcutControlProps } from "../../editor-shortcuts";
import { Star } from "lucide-react";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";

export default function FavoriteNodes({ labeled = false }: { labeled?: boolean } = {}) {
  const {
    config: { shortcuts },
  } = useManagementConfig();
  const { $tr, favoritesReady, favoritesOnly, setFavoritesOnly } = useWorkspace();
  const title = $tr(messages.favoriteNodes);
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={title}
      aria-pressed={favoritesOnly}
      {...shortcutControlProps(title, "favorites", shortcuts)}
      disabled={!favoritesReady}
      onClick={() => setFavoritesOnly(!favoritesOnly)}
    >
      <Star size={17} fill={favoritesOnly ? "currentColor" : "none"} />
      {labeled && <span className="workspace-action-label">{title}</span>}
    </button>
  );
}
