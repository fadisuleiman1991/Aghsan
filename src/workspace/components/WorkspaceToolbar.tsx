"use client";
import { messages } from "../../shared/i18n/translations";
import { GalleryHorizontal, LayoutGrid, Network, Table2 } from "lucide-react";
import { useWorkspace } from "../context";
import FavoriteNodes from "../../features/tree-editor/components/FavoriteNodes";
import SavedViews from "../../features/tree-editor/components/SavedViews";
import SearchControl from "../../features/tree-editor/components/SearchControl";
import TreeActions from "../../features/tree-editor/components/TreeActions";
import { WorkspaceTranslationAuditButton } from "./WorkspaceTranslationAudit";
import TreeProgress from "../../features/tree-editor/components/TreeProgress";

export default function WorkspaceToolbar() {
  const { $tr, tree, view, setView, toggleCardFace } = useWorkspace();
  return (
    <div className="workspace-toolbar workspace-command-bar">
      <div className="workspace-view-row">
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
        <div className="workspace-view-shortcuts">
          <WorkspaceTranslationAuditButton />
          <SavedViews />
          {tree && <FavoriteNodes key={tree.id} />}
          {tree && <TreeProgress key={tree.id} />}
        </div>
      </div>
      <div className="workspace-actions-row">
        <SearchControl />
        <TreeActions />
      </div>
    </div>
  );
}
