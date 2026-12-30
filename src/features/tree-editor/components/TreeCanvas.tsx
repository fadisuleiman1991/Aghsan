"use client";
import { createPortal } from "react-dom";
import { useDirectEntry } from "./DirectEntry";
import { nodeLevelName } from "../../../domain/trees/node-levels";
import { messages } from "../../../shared/i18n/translations";
import ShareTreeButton from "./tree-settings/ShareTreeButton";
import { isPropertyTree } from "../../../domain/properties/property-tree";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import NodeDetailsDialog from "./node-actions/NodeDetailsDialog";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useCardBranchZoom } from "../hooks/useCardBranchZoom";
import { useCanvasKeyboardNavigation } from "../hooks/useCanvasKeyboardNavigation";
import CanvasActions from "./toolbar/CanvasActions";
import {
  Box,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  GitBranch,
  Link2,
  Maximize2,
  Pencil,
  Plus,
  Star,
} from "lucide-react";
import { children, type Node } from "../../../domain/trees/model";
import { usePreferences } from "../../preferences/preferences";
import { useWorkspace } from "../../../workspace/context";
import GridView from "./cards/GridView";
import DropFeedback from "../../../shared/ui/DropFeedback";
import NodeCard from "./cards/NodeCard";
import ShortcutInspector from "./node-actions/ShortcutInspector";
import SlidesView from "./cards/SlidesView";
import TableView from "./table/TableView";
import TreeView from "./outline/TreeView";
import { progressiveTableLimit } from "../table-progressive-window";

export default function TreeCanvas({
  desktop = false,
  hideShare = false,
  inspectorActions,
}: {
  desktop?: boolean;
  hideShare?: boolean;
  inspectorActions?: ReactNode;
}) {
  const { activeLanguage } = usePreferences();
  const { navigate, resetKeyboardRange } = useCanvasKeyboardNavigation();
  const [detailNodeId, setDetailNodeId] = useState<string | null>(null);
  const openNodeDetails = (node: Node) => setDetailNodeId(node.id);
  const consumedReveal = useRef<object | null>(null);
  const {
    propsFor,
    canvasRef,
    nodeDropTarget,
    inspectorSize,
    inspectorCollapsed: mobileInspectorCollapsed,
    setInspectorCollapsed: setMobileInspectorCollapsed,
    desktopInspectorCollapsed,
    setDesktopInspectorCollapsed,
    filterErrors,
    favoritesOnly,
    flatShortcutView,
    flatCardSorting,
    view,
    $tr,
    levelNodes,
    levelOccurrences,
    tableOccurrenceRows,
    outlineOccurrenceRows,
    repeatedSortKey,
    previewGridLevel,
    visibleRows,
    canEdit,
    scope,
    setScope,
    markNavigation,
    depth,
    requestNodeReveal,
    displayLimit,
    tree,
    addNode,
    outlineRows,
    setDisplayLimit,
    current,
    selected,
    setSelected,
    nodeReveal,
    recentBranchMove,
    editNode,
    clipboard,
    cancelCut,
    busy,
  } = useWorkspace();
  const entry = useDirectEntry();
  const resultLength = view === "tree"
    ? (entry?.active ? entry.rows : repeatedSortKey && outlineOccurrenceRows ? outlineOccurrenceRows : outlineRows).length
    : view === "grid"
      ? (repeatedSortKey && levelOccurrences ? levelOccurrences : levelNodes).length
      : view === "table"
        ? (entry?.active ? entry.rows : repeatedSortKey && tableOccurrenceRows ? tableOccurrenceRows : visibleRows).length
        : 0;
  function expandTableWindow(viewport: HTMLElement) {
    if (view !== "table" || resultLength <= displayLimit) return;
    const next = progressiveTableLimit(displayLimit, resultLength, viewport);
    if (next !== displayLimit)
      setDisplayLimit(current => current === displayLimit ? next : current);
  }
  useEffect(() => {
    // When a collapse/filter or viewport resize leaves no scroll room,
    // ensure the next page can still be reached. A scroll otherwise drives
    // incremental loading without changing scroll position.
    if (view !== "table" || resultLength <= displayLimit || !canvasRef.current) return;
    const viewport = canvasRef.current;
    const frame = requestAnimationFrame(() => expandTableWindow(viewport));
    return () => cancelAnimationFrame(frame);
  }, [canvasRef, view, resultLength, displayLimit]);
  const [incomingPinch, setIncomingPinch] = useState<{element:HTMLElement;scope:string|null;direction:"in"|"out";target:string|null;scrollTop:number}|null>(null);
  const incomingLevel=incomingPinch&&tree?previewGridLevel(incomingPinch.scope,incomingPinch.direction==="in"):undefined;
  useLayoutEffect(()=>{
    if(!incomingPinch)return;
    const element=incomingPinch.element;
    element.scrollTop=incomingPinch.direction==="in"?0:incomingPinch.scrollTop;
    if(incomingPinch.direction==="out"&&incomingPinch.target){
      const target=Array.from(element.querySelectorAll<HTMLElement>(".compact-node-card[data-node-id]")).find(card=>card.dataset.nodeId===incomingPinch.target);
      if(target){
        const r=target.getBoundingClientRect(),v=element.getBoundingClientRect();
        if(r.top<v.top)element.scrollTop+=r.top-v.top;
        else if(r.bottom>v.bottom)element.scrollTop+=r.bottom-v.bottom;
      }
    }
  },[incomingPinch]);
  const cardZoomEnabled = (view === "grid" || view === "slides") && !favoritesOnly && !flatShortcutView && !flatCardSorting;
  function leaveCardBranch(node: Node) {
    markNavigation?.();
    setScope(node.parentId);
    setSelected(node.id, false);
    if (tree && view === "grid") requestNodeReveal?.({ treeId: tree.id, id: node.id });
  }
  useCardBranchZoom(canvasRef, {
    enabled: cardZoomEnabled,
    live: view === "grid",
    mountIncoming: setIncomingPinch,
    nodes: tree?.nodes ?? [],
    scope,
    enter: (node) => depth(node, false),
    leave: leaveCardBranch,
  });
  const lastCardScope = useRef<{ treeId: string; scope: string | null } | null>(null);
  useLayoutEffect(() => {
    const previous = lastCardScope.current;
    lastCardScope.current = cardZoomEnabled && tree ? { treeId: tree.id, scope } : null;
    // A branch opens at its beginning, rather than inheriting the scroll offset
    // of the parent level. Returning uses the existing targeted reveal.
    if (previous && tree && previous.treeId === tree.id && scope && scope !== previous.scope &&
        tree.nodes.some(node => node.id === scope && node.parentId === previous.scope)) {
      if (canvasRef.current) canvasRef.current.scrollTop = 0;
    }
  }, [canvasRef, cardZoomEnabled, scope, tree?.id, tree?.nodes]);
  const inspectorCollapsed = desktop ? desktopInspectorCollapsed : mobileInspectorCollapsed;
  const setInspectorCollapsed = desktop
    ? setDesktopInspectorCollapsed
    : setMobileInspectorCollapsed;
  const selectedIndex =
    !selected || view === "slides"
      ? -1
      : view === "grid"
        ? levelNodes.findIndex((node) => node.id === selected)
        : (view === "tree" ? outlineRows : visibleRows).findIndex(
            ({ node }) => node.id === selected,
          );
  // Ordinary selection, expansion, and edits must not move the viewport.
  // Only an explicit "go to this node" action asks to reveal a row.
  useEffect(() => {
    if (
      !nodeReveal ||
      consumedReveal.current === nodeReveal ||
      nodeReveal.treeId !== tree?.id ||
      nodeReveal.id !== selected ||
      selectedIndex < 0 ||
      !canvasRef.current
    )
      return;
    if (selectedIndex >= displayLimit) {
      const frame = requestAnimationFrame(() => {
        setDisplayLimit((limit) => Math.max(limit, Math.ceil((selectedIndex + 1) / 200) * 200));
      });
      return () => cancelAnimationFrame(frame);
    }
    const element = canvasRef.current.querySelector<HTMLElement>(
      `[data-node-id="${CSS.escape(nodeReveal.id)}"]`,
    );
    if (!element) return;
    consumedReveal.current = nodeReveal;
    element.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [
    canvasRef,
    displayLimit,
    nodeReveal,
    selected,
    selectedIndex,
    setDisplayLimit,
    tree?.id,
    view,
  ]);
  useLayoutEffect(() => {
    if (!recentBranchMove || !canvasRef.current) return;
    const elements = recentBranchMove.affectedIds.flatMap((id) => {
      const element = canvasRef.current?.querySelector<HTMLElement>(
        `[data-node-id="${CSS.escape(id)}"]`,
      );
      return element ? [element] : [];
    });
    elements.forEach((element) => element.setAttribute("data-branch-move-highlight", ""));
    return () =>
      elements.forEach((element) => element.removeAttribute("data-branch-move-highlight"));
  }, [canvasRef, recentBranchMove, scope, selectedIndex, displayLimit, view]);
  if (!tree) return null;
  const detailNode = detailNodeId ? tree.nodes.find((node) => node.id === detailNodeId) : undefined;
  return (
    <div
      style={
        inspectorSize
          ? ({
              "--ui-inspector-size": Math.max(15, Math.min(45, inspectorSize)) + "dvh",
              "--ui-desktop-object-preferred-width":
                Math.max(15, Math.min(45, inspectorSize)) + "cqi",
            } as React.CSSProperties)
          : undefined
      }
      data-motion-key="canvas-layout"
      className={"canvas-layout" + (inspectorCollapsed ? " inspector-collapsed" : "")}
    >
      <section className="canvas ui-viewport-column">
        {!desktop && (
          <div className="canvas-header ui-fixed-region" data-focus-group="view-actions">
            <CanvasActions />
            {!hideShare && !isMetaTree(tree) && <ShareTreeButton key={tree.id} tree={tree} />}
          </div>
        )}
        <div
          ref={canvasRef}
          onKeyDown={navigate}
          onScroll={(event) => expandTableWindow(event.currentTarget)}
          onDoubleClick={(event) => {
            if (!cardZoomEnabled || !scope || (event.target as Element)?.closest?.(
              ".node-card,button,a,input,label,select,textarea,[role=button]",
            )) return;
            const parent = tree.nodes.find(node => node.id === scope);
            if (parent) leaveCardBranch(parent);
          }}
          onPointerDown={resetKeyboardRange}
          data-focus-group="canvas"
          data-focus-entry=""
          aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Shift+ArrowUp Shift+ArrowDown Shift+ArrowLeft Shift+ArrowRight Control+ArrowLeft Control+ArrowRight Enter F2 Delete Escape"
          data-motion-key="canvas-stage"
          data-motion-branch-move={recentBranchMove?.sequence}
          className={
            "canvas-scroll ui-scroll-region" + (view === "slides" ? " slides-viewport" : "") +
            (cardZoomEnabled ? " card-zoom-surface" : "")
          }
          tabIndex={0}
          aria-label={$tr(messages.treeContent)}
        >
          {filterErrors.map((message, i) => (
            <p key={i} className="form-error filter-error" role="alert">
              {message}
            </p>
          ))}
          {clipboard?.cut && cancelCut && (
            <div className="cut-preview-notice">
              <span role="status">{$tr(messages.branchCutChooseADestination)}</span>{" "}
              <button type="button" className="btn" onClick={cancelCut} disabled={busy}>
                {$tr(messages.cancelBranchCut)}
              </button>
            </div>
          )}
          <DropFeedback
            surface={canvasRef}
            target="[data-drop-invalid=true]"
            text={nodeDropTarget?.reason ? $tr(nodeDropTarget.reason) : undefined}
          />
          <TreeView />
          <TableView desktop={desktop} />
          <GridView
            onShowDetails={(node) => {if(node.id!==selected) markNavigation?.();setSelected(node.id, false);}}
            onOpenFullDetails={openNodeDetails}
          />
          <SlidesView onShowDetails={openNodeDetails} />
          {incomingPinch && incomingLevel && createPortal(<GridView previewLevel={{...incomingLevel,target:incomingPinch.direction==="out"?incomingPinch.target:null}} onShowDetails={()=>{}} onOpenFullDetails={()=>{}}/>,incomingPinch.element)}
          {view !== "slides" &&
            (favoritesOnly || flatShortcutView) &&
            !(view === "tree"
              ? outlineRows.length
              : view === "table"
                ? visibleRows.length
                : levelNodes.length) && (
              <div className="empty-canvas" role="status">
                {flatShortcutView ? <Link2 size={27} /> : <Star size={27} />}
                <p>
                  {$tr(flatShortcutView ? messages.shortcutNoMatches : messages.noFavoriteNodes)}
                </p>
              </div>
            )}
          {!favoritesOnly &&
            !flatShortcutView &&
            ((view === "tree" && !tree.nodes.length) ||
              (view === "grid" && !levelNodes.length)) && (
              <div className="empty-canvas">
                <GitBranch size={32} />
                <h3>{$tr(messages.roomForANewBranch)}</h3>
                <p>{$tr(messages.noNodesAtThisLevel)}</p>
                {canEdit && (
                  <button className="button" onClick={() => addNode(scope)}>
                    <Plus size={16} />
                    {$tr(messages.addNode)}
                  </button>
                )}
              </div>
            )}
          {resultLength > displayLimit && (
            <button className="button load-more" onClick={() => setDisplayLimit((n) => Math.max(n, Math.min(resultLength, n + 200)))}>
              {$tr(messages.showMore)}
            </button>
          )}
        </div>
      </section>
      <aside
        className="inspector"
        data-focus-group="inspector"
        data-motion-key="inspector"
        data-motion-content={current?.id || ""}
      >
        <div className="inspector-title ui-fixed-region">
          <button
            type="button"
            className="inspector-toggle"
            aria-expanded={!inspectorCollapsed}
            aria-controls="current-object-panel"
            aria-label={
              inspectorCollapsed
                ? $tr(messages.expandObjectPanel)
                : $tr(messages.collapseObjectPanel)
            }
            title={
              inspectorCollapsed
                ? $tr(messages.expandObjectPanel)
                : $tr(messages.collapseObjectPanel)
            }
            onClick={() => setInspectorCollapsed((value) => !value)}
          >
            {desktop ? (
              <ChevronRight className="desktop-inspector-chevron" size={17} />
            ) : inspectorCollapsed ? (
              <ChevronUp size={17} />
            ) : (
              <ChevronDown size={17} />
            )}
            <span>{$tr(messages.currentObject)}</span>
          </button>
          {current && (!desktop || !inspectorCollapsed) && (
            <button
              className="icon-button"
              aria-label={$tr(messages.fullDetails)}
              title={$tr(messages.fullDetails)}
              onClick={() => {
                setInspectorCollapsed(false);
                openNodeDetails(current);
              }}
            >
              <Maximize2 size={17} />
            </button>
          )}
          {current && (!desktop || !inspectorCollapsed) && inspectorActions}
          {current && canEdit && !entry?.active && (!desktop || !inspectorCollapsed) && (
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
          className={"inspector-body" + (current?.shortcutTo ? " inspector-body-shortcut" : "")}
          hidden={inspectorCollapsed}
          aria-label={$tr(messages.currentObjectDetails)}
        >
          {current ? (
            current.shortcutTo ? (
              <ShortcutInspector node={current} />
            ) : (
              <NodeCard node={current} inspector />
            )
          ) : (
            <div className="inspector-empty">
              <Box size={28} />
              <h3>{$tr(messages.detailsStartHere)}</h3>
              <p>{$tr(messages.selectANodeToSeeItsImage)}</p>
            </div>
          )}
          {current && !current.shortcutTo && (
            <div className="inspector-meta">
              <span>
                {$tr(tree.id==="system-permissions"?messages.permissionAssetLevel:isMetaTree(tree)?messages.type:messages.representation)}
                <strong>{nodeLevelName(current, tree?.nodeLevels, $tr, activeLanguage)}</strong>
              </span>
              <span>
                {$tr(messages.directDescendants)}
                <strong>{children(tree.nodes, current.id).length}</strong>
              </span>
              <span>
                {$tr(isPropertyTree(tree) || tree.id.startsWith("system-") ? messages.treeTypeProperties : messages.customProperties2)}
                <strong>{propsFor(current).length}</strong>
              </span>
            </div>
          )}
        </div>
      </aside>
      <NodeDetailsDialog node={detailNode} onClose={() => setDetailNodeId(null)} onNavigate={openNodeDetails} />
    </div>
  );
}
