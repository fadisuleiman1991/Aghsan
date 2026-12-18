"use client";
import { shortcutControlProps, viewShortcut } from "../../editor-shortcuts";
import { GalleryHorizontal, LayoutGrid, Network, Table2 } from "lucide-react";
import { useManagementConfig } from "../../../app-management/useManagementConfig";
import { viewTabNames } from "../../../app-management/catalog";
const viewIcons = { tree: Network, grid: LayoutGrid, table: Table2, slides: GalleryHorizontal };
import { useWorkspace } from "../../../../workspace/context";
import { useTreeViewCommand } from "../../hooks/useTreeCommandActions";

export default function TreeViewTabs({ compact = false }: { compact?: boolean }) {
  const { $tr, view } = useWorkspace();
  const chooseView = useTreeViewCommand();
  const { config } = useManagementConfig();
  return (
    <div className="view-tabs" data-focus-group="views">
      {config.viewTabs.map((id) => {
        const name = $tr(viewTabNames[id]);
        const Icon = viewIcons[id];
        return (
          <button
            key={id}
            data-layout-view={id}
            aria-label={name}
            {...shortcutControlProps(name, viewShortcut[id], config.shortcuts)}
            aria-pressed={view === id}
            className={view === id ? "active" : ""}
            onClick={() => chooseView(id)}
          >
            <Icon size={16} />
            {!compact && <span>{name}</span>}
          </button>
        );
      })}
    </div>
  );
}
