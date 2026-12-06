"use client";
import { messages } from "../../../shared/i18n/translations";
import CountLabel from "../../../shared/ui/CountLabel";
import Dialog from "../../../shared/ui/Dialog";
import { useEffect, useRef } from "react";
import CanvasActions from "./CanvasActions";
import BulkActions from "./BulkActions";
import {
  Box,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Maximize2,
  Pencil,
  Plus,
  Star,
} from "lucide-react";
import { children } from "../../../domain/trees/model";
import { useTreePresentationState } from "../../../workspace/context";
import GridView from "./GridView";
import NodeCard from "./NodeCard";
import SlidesView from "./SlidesView";
import TableView from "./TableView";
import TreeView from "./TreeView";

export default function TreeCanvas() {
  const detailDialog = useRef<HTMLDialogElement>(null);
  const {
    canvasRef,
    inspectorSize,
    inspectorCollapsed,
    setInspectorCollapsed,
    filterErrors,
    favoritesOnly,
    view,
    $tr,
    levelNodes,
    visibleRows,
    owned,
    scope,
    displayLimit,
    tree,
    addNode,
    outlineRows,
    setDisplayLimit,
    current,
    selected,
    editNode,
  } = useTreePresentationState();
  const selectedIndex = !selected || view === "slides" ? -1 : view === "grid"
    ? levelNodes.findIndex((node) => node.id === selected)
    : (view === "tree" ? outlineRows : visibleRows).findIndex(({ node }) => node.id === selected);
  useEffect(() => {
    if (selectedIndex < 0 || !selected || !canvasRef.current) return;
    if (selectedIndex >= displayLimit) {
      // Let the view's pagination reset settle before revealing a distant row.
      const frame = requestAnimationFrame(() => {
        setDisplayLimit((limit) => Math.max(limit, Math.ceil((selectedIndex + 1) / 200) * 200));
      });
      return () => cancelAnimationFrame(frame);
    }
    const element = canvasRef.current.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(selected)}"]`);
    element?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [canvasRef, displayLimit, scope, selected, selectedIndex, setDisplayLimit, tree?.id, view]);
  if (!tree) return null;
  return (
    <div
      style={
        inspectorSize
          ? ({
              "--ui-inspector-size":
                Math.max(15, Math.min(45, inspectorSize)) + "dvh",
            } as React.CSSProperties)
          : undefined
      }
      data-motion-key="canvas-layout"
      className={
        "canvas-layout" + (inspectorCollapsed ? " inspector-collapsed" : "")
      }
    >
      <section className="canvas ui-viewport-column">
        <div className="canvas-header ui-fixed-region">
          <CanvasActions />
          {view !== "grid" && <span>
            {view === "tree"
              ? $tr(messages.treeStructure)
              : view === "table"
                  ? $tr(messages.dataTable)
                  : $tr(messages.currentLevelSlides)}
          </span>}
          <span>
            <CountLabel
              count={
                view === "grid" || view === "slides"
                  ? levelNodes.length
                  : visibleRows.length
              }
              label={$tr(messages.visibleNodes)}
            />
          </span>
          {owned && <BulkActions />}
        </div>
        <div
          ref={canvasRef}
          data-motion-key="canvas-stage"
          className={
            "canvas-scroll ui-scroll-region" +
            (view === "slides" ? " slides-viewport" : "")
          }
          tabIndex={0}
          aria-label={$tr(messages.treeContent)}
        >
          {filterErrors.map((message, i) => (
            <p key={i} className="form-error filter-error" role="alert">
              {message}
            </p>
          ))}
          <TreeView />
          <GridView />
          <TableView />
          <SlidesView />
          {view !== "slides" && favoritesOnly &&
            !(view === "tree" ? outlineRows.length : view === "table" ? visibleRows.length : levelNodes.length) && (
              <div className="empty-canvas" role="status">
                <Star size={27} />
                <p>{$tr(messages.noFavoriteNodes)}</p>
              </div>
            )}
          {!favoritesOnly && ((view === "tree" && !tree.nodes.length) ||
            (view === "grid" && !levelNodes.length)) && (
            <div className="empty-canvas">
              <GitBranch size={32} />
              <h3>{$tr(messages.roomForANewBranch)}</h3>
              <p>{$tr(messages.noNodesAtThisLevel)}</p>
              {owned && (
                <button className="button" onClick={() => addNode(scope)}>
                  <Plus size={16} />
                  {$tr(messages.addNode)}
                </button>
              )}
            </div>
          )}
          {(view === "tree"
            ? outlineRows.length
            : view === "grid"
              ? levelNodes.length
              : view === "table"
                ? visibleRows.length
                : 0) > displayLimit && (
            <button
              className="button load-more"
              onClick={() => setDisplayLimit((n) => n + 200)}
            >
              {$tr(messages.showMore)}
            </button>
          )}
        </div>
      </section>
      <aside className="inspector" data-motion-key="inspector" data-motion-content={current?.id||""}>
        <div className="inspector-title ui-fixed-region">
          <button
            type="button"
            className="inspector-toggle"
            aria-expanded={!inspectorCollapsed}
            aria-controls="current-object-panel"
            aria-label={
              inspectorCollapsed ? $tr(messages.expandObjectPanel) : $tr(messages.collapseObjectPanel)
            }
            title={
              inspectorCollapsed ? $tr(messages.expandObjectPanel) : $tr(messages.collapseObjectPanel)
            }
            onClick={() => setInspectorCollapsed((value) => !value)}
          >
            {inspectorCollapsed ? (
              <ChevronUp size={17} />
            ) : (
              <ChevronDown size={17} />
            )}
            <span>{$tr(messages.currentObject)}</span>
          </button>
          {current && (
            <button
              className="icon-button"
              aria-label={$tr(messages.fullDetails)}
              title={$tr(messages.fullDetails)}
              onClick={() => {
                setInspectorCollapsed(false);
                detailDialog.current?.showModal();
              }}
            >
              <Maximize2 size={17} />
            </button>
          )}
          {current && owned && (
            <button
              className="icon-button"
              title={$tr(messages.editObject)}
              onClick={() => editNode(current)}
            >
              <Pencil size={16} />
            </button>
          )}
        </div>
        <div
          id="current-object-panel"
          className="inspector-body"
          hidden={inspectorCollapsed}
          aria-label={$tr(messages.currentObjectDetails)}
        >
          {current ? (
            <NodeCard node={current} inspector={true} />
          ) : (
            <div className="inspector-empty">
              <Box size={28} />
              <h3>{$tr(messages.detailsStartHere)}</h3>
              <p>{$tr(messages.selectANodeToSeeItsImage)}</p>
            </div>
          )}
          {current && (
            <div className="inspector-meta">
              <span>
                {$tr(messages.representation)}
                <strong>
                  {current.kind === "category" ? $tr(messages.category) : $tr(messages.item)}
                </strong>
              </span>
              <span>
                {$tr(messages.directDescendants)}
                <strong>{children(tree.nodes, current.id).length}</strong>
              </span>
              <span>
                {$tr(messages.customProperties2)}
                <strong>{current.props.length}</strong>
              </span>
            </div>
          )}
        </div>
      </aside>
      <Dialog
        ref={detailDialog}
        className="bulk-dialog full-node-dialog"
        aria-label={$tr(messages.fullDetails)}
        title={$tr(messages.fullDetails)}
      >
        {current && <NodeCard node={current} inspector={true} />}
      </Dialog>
    </div>
  );
}
