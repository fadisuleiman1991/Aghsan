"use client";
import { useManagementConfig } from "../../../app-management/useManagementConfig";
import { managedShortcutProps } from "../../editor-shortcuts";
import { branchIds, hierarchyExpansionBlock } from "../../branch-expansion";
import { messages } from "../../../../shared/i18n/translations";
import { useEffect, useRef } from "react";
import { ChevronUp, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { nodeIndex } from "../../../../domain/trees/model";
import { useInterfaceProfile } from "../../../preferences/hooks/useInterfaceProfile";
import { DirectEntryToggle, useDirectEntry } from "../DirectEntry";
import ViewFormatControl from "./ViewFormatControl";
import { useWorkspace } from "../../../../workspace/context";

export default function CanvasActions({
  labeled = false,
  part = "all",
  fullscreen = false,
}: {
  labeled?: boolean;
  fullscreen?: boolean;
  part?: "all" | "selection" | "view";
} = {}) {
  const { shows } = useInterfaceProfile();
  const {
    config: { shortcuts },
  } = useManagementConfig();
  const {
    sortActive,
    favoritesOnly,
    flatShortcutView,
    groupedShortcutView,
    shortcutGroupParents,
    closedShortcutGroups,
    showAllShortcutGroups,
    searchActive,
    projectedFilteredHierarchy,
    filterContextIds,
    filterBranchIds,
    filterExpanded,
    setFilteredBranchesOpen,
    canEdit,selectionOnly,
    multiIds,
    setMultiIds,
    view,
    scope,
    setScope,
    setSelected,
    markNavigation,
    levelNodes,
    visibleRows,
    outlineRows,
    tree,
    expanded,
    setExpanded,
    $tr,
  } = useWorkspace();
  const checkbox = useRef<HTMLInputElement>(null);
  const entry = useDirectEntry();
  const canSelect=canEdit||selectionOnly;
  const selectionEnabled = canSelect && !entry?.active && part !== "view";
  const showSelection = part !== "view" && (fullscreen || selectionEnabled);
  const showViewTools = part !== "selection";
  const showParent = !flatShortcutView && showViewTools && (view === "grid" || view === "slides");
  const parent = showParent && scope && tree ? nodeIndex(tree.nodes).byId.get(scope) : null;
  const showExpansion =
    (!flatShortcutView || groupedShortcutView) &&
    showViewTools &&
    (view === "tree" || view === "table");
  const available = (!showSelection || !canSelect
    ? []
    : view === "tree"
      ? outlineRows.map(({ node }) => node)
      : view === "table"
        ? visibleRows.map(({ node }) => node)
        : levelNodes).filter(node=>!filterContextIds?.has(node.id));
  const selectedCount = available.filter((n) => multiIds.has(n.id)).length;
  const allSelected = available.length > 0 && selectedCount === available.length;
  const branches = groupedShortcutView
    ? shortcutGroupParents
    : projectedFilteredHierarchy ? (filterBranchIds??new Set<string>()) : branchIds(showExpansion ? (tree?.nodes ?? []) : []);
  // A mixed hierarchy should collapse first. Only a fully closed hierarchy
  // should offer Expand all, regardless of which projection owns disclosure.
  const anyExpanded =
    [...branches].some((id) =>
      groupedShortcutView ? !closedShortcutGroups?.has(id) : projectedFilteredHierarchy ? !!filterExpanded?.has(id) : expanded.has(id),
    );
  const expansionBlock = groupedShortcutView || projectedFilteredHierarchy
    ? null
    : hierarchyExpansionBlock(view, favoritesOnly, sortActive, searchActive);
  const expansionBlockReason =
    expansionBlock === "favorites"
      ? messages.expandUnavailableInFavorites
      : expansionBlock === "flat-table"
        ? messages.columnSortingOrFilteringIsActiveAll
        : null;
  const levelActionLabel = $tr(
    showParent ? messages.previousLevel : anyExpanded ? messages.collapseAll : messages.expandAll,
  );
  const LevelIcon = showParent ? ChevronUp : anyExpanded ? ChevronsDownUp : ChevronsUpDown;
  function changeLevel() {
    if (showParent) {
      if (!parent) return;
      markNavigation?.();
      setScope(parent.parentId);
      setSelected(parent.id);
    } else if (groupedShortcutView) {
      showAllShortcutGroups(!anyExpanded);
    } else if (projectedFilteredHierarchy) {
      setFilteredBranchesOpen?.(!anyExpanded);
    } else if (!expansionBlockReason) {
      setExpanded(anyExpanded ? new Set() : branches);
    }
  }

  useEffect(() => {
    if (checkbox.current) checkbox.current.indeterminate = selectedCount > 0 && !allSelected;
  }, [selectedCount, allSelected]);
  const selectAll = (
    <input
      ref={checkbox}
      type="checkbox"
      aria-label={$tr(messages.selectAll)}
      {...managedShortcutProps($tr(messages.selectAll), "selectAll", shortcuts)}
      data-tree-select-all
      checked={allSelected}
      disabled={!selectionEnabled || !available.length}
      onChange={() => {
        if (selectionEnabled && available.length)
          setMultiIds(allSelected ? new Set() : new Set(available.map((node) => node.id)));
      }}
    />
  );
  return (
    <div className="canvas-selection-actions">
      {showSelection &&
        (labeled ? (
          <label className="workspace-select-all-label">
            {selectAll}
            <span className="workspace-action-label">{$tr(messages.selectAll)}</span>
          </label>
        ) : (
          selectAll
        ))}
      {(showParent || showExpansion) && (
        <button
          type="button"
          className="icon-button"
          data-level-action={showParent ? "parent" : "expand"}
          disabled={showParent ? !parent : !!expansionBlockReason}
          title={!showParent && expansionBlockReason ? $tr(expansionBlockReason) : levelActionLabel}
          aria-expanded={showParent ? undefined : anyExpanded}
          aria-label={levelActionLabel}
          onClick={changeLevel}
        >
          <LevelIcon size={18} aria-hidden="true" />
          {labeled && <span className="workspace-action-label">{levelActionLabel}</span>}
        </button>
      )}
      {showViewTools && shows("formatting") && <ViewFormatControl labeled={labeled} />}
      {showViewTools && (view !== "grid" && view !== "slides") && <DirectEntryToggle keepVisible={fullscreen} />}
    </div>
  );
}
