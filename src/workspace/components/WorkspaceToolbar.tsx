"use client";
import { Fragment, type ReactNode } from "react";
import { useManagementConfig } from "../../features/app-management/useManagementConfig";
import { placedUtilities } from "../../features/app-management/interface-layout";
import { desktopGroups } from "../../shared/preferences/management-config";
import { useInterfaceProfile } from "../../features/preferences/hooks/useInterfaceProfile";
import ShortcutVisibilityControl from "../../features/tree-editor/components/toolbar/ShortcutVisibilityControl";
import TreeViewTabs from "../../features/tree-editor/components/toolbar/TreeViewTabs";
import { useWorkspace } from "../context";
import { useWorkspaceToolbarLabels } from "../hooks/useWorkspaceToolbarLabels";
import CanvasActions from "../../features/tree-editor/components/toolbar/CanvasActions";
import FavoriteNodes from "../../features/tree-editor/components/toolbar/FavoriteNodes";
import SavedViews from "../../features/tree-editor/components/toolbar/SavedViews";
import SearchControl from "../../features/tree-editor/components/toolbar/SearchControl";
import TreeActions, { TreeOperationsControl } from "../../features/tree-editor/components/toolbar/TreeActions";
import { WorkspaceTranslationAuditButton } from "./WorkspaceTranslationAudit";
import TreeProgress from "../../features/tree-editor/components/toolbar/TreeProgress";

export default function WorkspaceToolbar({
  desktop = false,
  fullscreenControl,
  wideFullscreen = false,
  leadingControl,
  readOnlySystem = false,
  layoutOptions,
  layoutOperations,
}: {
  desktop?: boolean;
  fullscreenControl?: ReactNode;
  wideFullscreen?: boolean;
  leadingControl?: ReactNode;
  readOnlySystem?: boolean;
  layoutOptions?: ReactNode;
  layoutOperations?: ReactNode;
}) {
  const { tree, owned, selectionOnly, layoutHistory, canToggleNodeShortcuts, openPropertyTree } = useWorkspace();
  const { shows } = useInterfaceProfile();
  const { config } = useManagementConfig();
  const size = desktop ? "desktop" : "compact";
  const usesDefaultOrder = config.groups.every((group, i) => group === desktopGroups[i]);
  const toolbar = useWorkspaceToolbarLabels(desktop);
  const hasViewControls = !!tree;
  const translation = !readOnlySystem && shows("translation") && (
    <WorkspaceTranslationAuditButton labeled={desktop} />
  );
  const savedViews = shows("savedViews") && <SavedViews labeled={desktop} />;
  const favorites = tree && shows("favorites") && (
    <FavoriteNodes labeled={desktop} key={"favorites:" + tree.id} />
  );
  const progress = tree && shows("results") && (
    <TreeProgress labeled={desktop} key={"progress:" + tree.id} />
  );
  const utilityControls = { favorites, savedViews, translation, results: progress };
  const shortcutIds = placedUtilities(config, size, "primary", true).filter(shows);
  const secondaryIds = placedUtilities(config, size, "secondary", true).filter(shows);
  const desktopFullscreenLayout = desktop && !!fullscreenControl;
  const treeOps = !readOnlySystem && !layoutHistory ? <TreeOperationsControl iconOnly /> : layoutOperations;
  const shortcuts = (
    <div className="workspace-view-shortcuts" data-focus-group="view-actions">
      {shortcutIds.map((id) => (
        <Fragment key={id}>{utilityControls[id]}</Fragment>
      ))}
      {shows("shortcuts") && canToggleNodeShortcuts && (
        <span className="workspace-additional-view-control">
          <ShortcutVisibilityControl />
        </span>
      )}
      {(!desktopFullscreenLayout || !wideFullscreen) && fullscreenControl}
    </div>
  );

  const secondaryShortcuts = secondaryIds.length > 0 && (
    <div
      className="workspace-view-shortcuts workspace-secondary-shortcuts"
      data-focus-group="view-actions"
    >
      {secondaryIds.map((id) => (
        <Fragment key={id}>{utilityControls[id]}</Fragment>
      ))}
    </div>
  );
  const rows = {
    views: (
      <div className="workspace-view-row">
        <TreeViewTabs />
        {!desktop && shortcuts}
      </div>
    ),
    selection:
      desktop && (owned || hasViewControls) ? (
        <div className="workspace-context-row" data-focus-group="view-actions">
          {(owned||selectionOnly) && (
            <div className="workspace-selection-tools">
              <CanvasActions labeled part="selection" />
            </div>
          )}
          {hasViewControls && (
            <div className="workspace-view-tools">
              <CanvasActions labeled part="view" />
            </div>
          )}
          {secondaryShortcuts}
        </div>
      ) : null,
    utilities: desktop ? shortcuts : null,
    search: desktop ? (
      <div className="workspace-search-group" data-focus-group="view-actions">
        <SearchControl />
      </div>
    ) : null,
    edit: (
      <div className="workspace-actions-row">
        {!desktop && <SearchControl />}
        {!desktop && secondaryShortcuts}
        {(!readOnlySystem || layoutHistory || layoutOptions || layoutOperations || desktopFullscreenLayout || typeof openPropertyTree === "function") && (
          <TreeActions labeled={desktop} layoutOptions={layoutOptions || (!desktopFullscreenLayout && layoutOperations) ? <>{layoutOptions}{!desktopFullscreenLayout && layoutOperations}</> : undefined} readOnlySystem={readOnlySystem} operationsOverride={desktopFullscreenLayout ? treeOps ?? null : undefined} fullscreenControl={desktopFullscreenLayout && wideFullscreen ? fullscreenControl : undefined} />
        )}
      </div>
    ),
  };

  return (
    <div
      ref={toolbar}
      className="workspace-toolbar workspace-command-bar"
      data-custom-group-order={(desktop && !usesDefaultOrder) || undefined}
    >
      {leadingControl}
      {(desktop ? config.groups : (["views", "edit"] as const)).map((group) => (
        <Fragment key={group}>{rows[group]}</Fragment>
      ))}
    </div>
  );
}
