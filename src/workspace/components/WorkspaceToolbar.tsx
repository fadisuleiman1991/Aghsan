"use client";
import { Fragment, type ReactNode } from "react";
import { useManagementConfig } from "../../features/app-management/useManagementConfig";
import { placedUtilities } from "../../features/app-management/interface-layout";
import { desktopGroups } from "../../shared/preferences/management-config";
import { useInterfaceProfile } from "../../features/preferences/hooks/useInterfaceProfile";
import CardFacesControl from "../../features/tree-editor/components/cards/CardFacesControl";
import ShortcutVisibilityControl from "../../features/tree-editor/components/toolbar/ShortcutVisibilityControl";
import TreeViewTabs from "../../features/tree-editor/components/toolbar/TreeViewTabs";
import { useWorkspace } from "../context";
import { useWorkspaceToolbarLabels } from "../hooks/useWorkspaceToolbarLabels";
import CanvasActions from "../../features/tree-editor/components/toolbar/CanvasActions";
import FavoriteNodes from "../../features/tree-editor/components/toolbar/FavoriteNodes";
import SavedViews from "../../features/tree-editor/components/toolbar/SavedViews";
import SearchControl from "../../features/tree-editor/components/toolbar/SearchControl";
import TreeActions from "../../features/tree-editor/components/toolbar/TreeActions";
import { WorkspaceTranslationAuditButton } from "./WorkspaceTranslationAudit";
import TreeProgress from "../../features/tree-editor/components/toolbar/TreeProgress";

export default function WorkspaceToolbar({
  desktop = false,
  fullscreenControl,
  readOnlySystem = false,
  layoutOptions,
}: {
  desktop?: boolean;
  fullscreenControl?: ReactNode;
  readOnlySystem?: boolean;
  layoutOptions?: ReactNode;
}) {
  const { tree, owned, layoutHistory, canToggleNodeShortcuts } = useWorkspace();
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
  const faces = shows("cardFaces") && <CardFacesControl />;
  const shortcutIds = placedUtilities(config, size, "primary", true).filter(shows);
  const secondaryIds = placedUtilities(config, size, "secondary", true).filter(shows);
  const facesInSecondary = secondaryIds.includes("favorites");
  const facesAfterPrimary = shortcutIds.includes("favorites")
    ? "favorites"
    : shortcutIds.includes("savedViews")
      ? "savedViews"
      : null;

  const shortcuts = (
    <div className="workspace-view-shortcuts" data-focus-group="view-actions">
      {!facesInSecondary && facesAfterPrimary === null && faces}
      {shortcutIds.map((id) => (
        <Fragment key={id}>
          {utilityControls[id]}
          {!facesInSecondary && id === facesAfterPrimary && faces}
        </Fragment>
      ))}
      {shows("shortcuts") && canToggleNodeShortcuts && (
        <span className="workspace-additional-view-control">
          <ShortcutVisibilityControl />
        </span>
      )}
      {fullscreenControl}
    </div>
  );

  const secondaryShortcuts = secondaryIds.length > 0 && (
    <div
      className="workspace-view-shortcuts workspace-secondary-shortcuts"
      data-focus-group="view-actions"
    >
      {secondaryIds.map((id) => (
        <Fragment key={id}>
          {utilityControls[id]}
          {id === "favorites" && faces}
        </Fragment>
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
          {owned && (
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
        {(!readOnlySystem || layoutHistory) && (
          <TreeActions labeled={desktop} layoutOptions={layoutOptions} />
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
      {(desktop ? config.groups : (["views", "edit"] as const)).map((group) => (
        <Fragment key={group}>{rows[group]}</Fragment>
      ))}
    </div>
  );
}
