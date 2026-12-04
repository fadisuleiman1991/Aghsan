"use client";
import { GalleryHorizontal, LayoutGrid, Network, Table2 } from "lucide-react";
import { useWorkspace } from "../context";
import SavedViews from "./SavedViews";
import SearchControl from "./SearchControl";

export default function WorkspaceToolbar() {
  const { $tr, view, setView, setSlide, toggleCardFace } = useWorkspace();
  return (
    <div className="workspace-toolbar">
      <div className="view-tools">
        <div className="view-tabs">
          {(
            [
              { id: "tree", name: $tr("شجري"), icon: Network },
              { id: "grid", name: $tr("شبكي"), icon: LayoutGrid },
              { id: "table", name: $tr("جدول"), icon: Table2 },
              { id: "slides", name: $tr("شرائح"), icon: GalleryHorizontal },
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
                setSlide(0);
              }}
            >
              <v.icon size={16} />
              <span>{v.name}</span>
            </button>
          ))}
        </div>
        <SavedViews />
      </div>
      <span className="workspace-tools-separator" aria-hidden="true" />
      <div className="inline toolbar-actions">
        <SearchControl />
      </div>
    </div>
  );
}
