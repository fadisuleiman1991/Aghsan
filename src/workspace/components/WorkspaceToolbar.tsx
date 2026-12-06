"use client";
import { messages } from "../../shared/i18n/translations";
import { GalleryHorizontal, LayoutGrid, Network, Table2 } from "lucide-react";
import { useWorkspaceShellState } from "../context";
import FavoriteNodes from "../../features/tree-editor/components/FavoriteNodes";
import SavedViews from "../../features/tree-editor/components/SavedViews";
import SearchControl from "../../features/tree-editor/components/SearchControl";
import TreeProgress from "../../features/tree-editor/components/TreeProgress";

export default function WorkspaceToolbar() {
  const { $tr, tree, view, setView, toggleCardFace } = useWorkspaceShellState();
  return (
    <div className="workspace-toolbar">
      <div className="view-tools">
        <div className="view-tabs">
          {(
            [
              { id: "tree", name: $tr(messages.tree), icon: Network },
              { id: "grid", name: $tr(messages.grid), icon: LayoutGrid },
              { id: "table", name: $tr(messages.table), icon: Table2 },
              { id: "slides", name: $tr(messages.slides), icon: GalleryHorizontal },
            ] as const
          ).map((v) => (
            <button
              key={v.id}
              aria-label={v.name}
              title={v.name}
              aria-pressed={view === v.id}
              className={view === v.id ? "active" : ""}
              onClick={() => {
                if (v.id === view && (view === "grid" || view === "slides")) {
                  toggleCardFace();
                  return;
                }
                setView(v.id);
              }}
            >
              <v.icon size={16} />
              <span>{v.name}</span>
            </button>
          ))}
        </div>
        <span className="workspace-tools-separator view-tools-separator" aria-hidden="true" />
        <SavedViews />
        {tree && <FavoriteNodes key={tree.id} />}
      </div>
      <span className="workspace-tools-separator" aria-hidden="true" />
      <div className="inline toolbar-actions">
        <SearchControl />
        {tree && <TreeProgress />}
      </div>
    </div>
  );
}
