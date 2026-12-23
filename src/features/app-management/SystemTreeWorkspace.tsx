"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Ellipsis, FileText, IndentDecrease, IndentIncrease, Pencil } from "lucide-react";
import { WorkspaceContext, useWorkspace, type WorkspaceController } from "../../workspace/context";
import { useDesktopWorkspace } from "../../workspace/hooks/useDesktopWorkspace";
import { useTouchPickup } from "../../shared/ui/hooks/useTouchPickup";
import { useSpatialFocus, workspaceFocusOrder } from "../../shared/ui/spatial-focus";
import { filterActive } from "../../domain/filtering/filtering";
import { messages as m } from "../../shared/i18n/translations";
import { baseTypes, children, type Node, type Tree } from "../../domain/trees/model";
import { usePreferences } from "../preferences/preferences";
import { useSavedState } from "../preferences/settings-store";
import type { MotionMode } from "../../shared/motion/motion";
import type { LibraryView } from "../library/library-view";
import { NodeTypeProvider } from "../tree-editor/components/fields/NodeTypeProvider";
import Breadcrumb from "../tree-editor/components/Breadcrumb";
import TreeCanvas from "../tree-editor/components/TreeCanvas";
import TreeHeading from "../tree-editor/components/TreeHeading";
import TreeFullscreen from "../tree-editor/components/TreeFullscreen";
import WorkspaceHeader from "../../workspace/components/WorkspaceHeader";
import DesktopApplicationMenu, {
  type DesktopApplicationRoutes,
} from "../../workspace/components/DesktopApplicationMenu";
import type { ReactNode, RefObject } from "react";
import WorkspaceToolbar from "../../workspace/components/WorkspaceToolbar";
import { isShortcutTextControl } from "../tree-editor/editor-shortcuts";
import { useTreePresentation } from "../tree-editor/hooks/useTreePresentation";
import { isInterfaceConditionColumn } from "./interface-condition-keys";
import { useViewFormatting } from "../tree-editor/hooks/useViewFormatting";
import {
  makeSystemTree,
  knownSystemCodePath,
  type Binding,
  type SystemTreeKind,
} from "./system-tree-model";
import { systemGlyphs } from "./system-glyphs";
import { SystemNodeContext } from "./SystemNodeContext";
import { useInterfaceLayoutEditor } from "./useInterfaceLayoutEditor";
import { interfaceItemHidden, primaryUtilityNode, secondaryUtilityNode } from "./interface-layout";
import type { DropZone } from "../tree-editor/drop-zone";
import { InterfaceCapabilityButton } from "./InterfaceCapabilityFilter";
import { isCapabilityColumn, selectedCapabilities } from "./interface-capabilities";

import SystemTreeDialogs from "./SystemTreeDialogs";
import SystemTreeFooter from "./SystemTreeFooter";
import { useSystemTreeNavigation } from "./useSystemTreeNavigation";
import { useSystemTreeRelease } from "./useSystemTreeRelease";

export default function SystemTreeWorkspace({
  kind,
  onExit,
  application,
  navigationGuard,
  librarySidebar,
  onProperties,
}: {
  kind: SystemTreeKind;
  onExit: () => void;
  application?: DesktopApplicationRoutes;
  librarySidebar: ReactNode;
  onProperties?: (tree: Tree) => void;
  navigationGuard?: RefObject<((action: () => void) => void) | null>;
}) {
  // Read only the account identity; never inherit the real editor's mutation callbacks.
  const { user, setNotice, updateApplication, busy, leaving, sidebar, setSidebar } = useWorkspace();
  const { activeLanguage, theme, setTheme, t } = usePreferences();
  const canReadSource = user?.role === "admin" && !user.must_change;
  const [motion] = useSavedState<MotionMode>("account:motion", "auto");
  const [library] = useSavedState<LibraryView>("account:library", "folders");
  const desktop = useDesktopWorkspace();
  const interfaceMode = kind === "interface";
  const editLayout = kind === "interface" || kind === "operations";
  const layout = useInterfaceLayoutEditor(
    editLayout,
    desktop ? "desktop" : "compact",
    kind === "operations" ? "operations" : "interface",
  );
  const config = layout.layout;
  const [options, setOptions] = useState<string | null>(null);
  const { leave, leaveFor, cancelNavigation, finishNavigation } = useSystemTreeNavigation(
    layout.dirty,
    navigationGuard,
  );
  const newCatalog = useSystemTreeRelease(kind);
  const { tree, entries, sourceReview } = useMemo(
    () =>
      makeSystemTree(
        kind,
        t,
        { ...config, shortcuts: layout.shortcuts },
        {
          theme: t(m[theme]),
          locale: activeLanguage,
          motion: t(m[motion === "off" ? "turnAnimationsOff" : "automatic"]),
          library: t(m[library]),
        },
        canReadSource,
        layout.size,
        activeLanguage,
      ),
    [
      kind,
      t,
      config,
      theme,
      activeLanguage,
      motion,
      library,
      canReadSource,
      layout.size,
      layout.shortcuts,
    ],
  );
  const presentation = useTreePresentation(
    tree,
    baseTypes,
    user?.id ?? null,
    interfaceMode ? (key) => key === "kind" || isCapabilityColumn(key) || isInterfaceConditionColumn(tree.id,key) : undefined,
  );
  const capabilities = selectedCapabilities(presentation.filters);
  const [capabilityFilterOpen, setCapabilityFilterOpen] = useState(false);
  const formatting = useViewFormatting(tree.id);
  const root = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    root.current?.querySelector<HTMLElement>(".workspace-app-logo")?.focus({ preventScroll: true });
  }, []);
  useSpatialFocus(root, workspaceFocusOrder);
  const [editing, setEditing] = useState<string | null>(null);
  const [editingShortcut, setEditingShortcut] = useState(false);
  const [file, setFile] = useState<string | null>(null);
  const [applied, setApplied] = useState("");
  const [positionsOpen, setPositionsOpen] = useState(false);
  const [desktopInspectorCollapsed, setDesktopInspectorCollapsed] = useState(false);
  const [gridColumns, setGridColumns] = useState(0);
  const [autoGridColumns, setAutoGridColumns] = useState<number | undefined>(1);
  const [showProps, setShowProps] = useState(true);
  const current = tree.nodes.find((node) => node.id === presentation.selected) ?? null;
  const entry = current ? entries.get(current.id) : undefined;
  const editNode = tree.nodes.find((node) => node.id === editing);
  const editEntry = editNode ? entries.get(editNode.id) : undefined;
  const editBinding: Binding | undefined =
    editingShortcut && editEntry?.shortcutCommand
      ? { kind: "shortcut", id: editEntry.shortcutCommand }
      : editEntry?.binding;
  const optionsNode = tree.nodes.find((node) => node.id === options);
  const optionsEntry = optionsNode ? entries.get(optionsNode.id) : undefined;
  function showDestination(id: string) {
    const destination = tree.nodes.find((node) => node.id === id);
    const expand = destination?.kind === "category" ? id : destination?.parentId;
    if (expand)
      presentation.setExpanded(
        (current) => new Set([...current, expand, ...(interfaceMode ? ["group-selection"] : [])]),
      );
  }
  const narrowedByOtherFilters = Object.entries(presentation.filters).some(
    ([key, rule]) => !isCapabilityColumn(key) && filterActive(rule),
  );
  const canDragLayout =
    !presentation.searchActive &&
    !presentation.sort &&
    !narrowedByOtherFilters &&
    !presentation.favoritesOnly &&
    presentation.view !== "slides";
  useEffect(() => {
    layout.dragDisplay.current = {
      nodes: tree.nodes,
      expanded: presentation.expanded,
      view: presentation.view,
      toggle: presentation.toggle,
      t,
    };
  }, [
    layout.dragDisplay,
    tree.nodes,
    presentation.expanded,
    presentation.view,
    presentation.toggle,
    t,
  ]);
  useTouchPickup(
    layout.dragContext.canvasRef,
    editLayout && canDragLayout,
    "",
    {
      ...layout.touchDrag,
      end(point) {
        layout.touchDrag.end(point, showDestination);
      },
    },
    layout.suppressClick,
    { allowStart: layout.allowTouchDrag },
  );
  function applyMove(id: string, zone: DropZone) {
    if (optionsNode && layout.stageMove(layout.targets(optionsNode.id), id, zone))
      showDestination(id);
    setOptions(null);
  }
  function branchActions(id: string) {
    if (!editLayout || presentation.favoritesOnly) return null;
    return (
      <span className="system-branch-actions">
        {(["indent", "outdent"] as const).map((action) => {
          const target = layout.step(id, action, tree.nodes);
          const Icon = action === "indent" ? IndentIncrease : IndentDecrease;
          return (
            target && (
              <button
                type="button"
                className="icon-button"
                key={action}
                aria-label={t(m[action])}
                title={t(m[action])}
                onClick={(event) => {
                  event.stopPropagation();
                  if (layout.stageMove(layout.targets(id), target.id, target.zone))
                    showDestination(target.id);
                }}
              >
                <Icon size={16} aria-hidden="true" />
              </button>
            )
          );
        })}
      </span>
    );
  }
  function closeOptions() {
    setOptions(null);
  }
  function saveLayout() {
    const saved = layout.save();
    if (saved) {
      setApplied(m.systemLayoutSaved);
      setNotice(m.systemLayoutSaved);
    }
    return saved;
  }
  function openFile(path: string) {
    if (canReadSource && knownSystemCodePath(path)) setFile(path);
  }
  function activate(node: Node) {
    if (node.shortcutTo && presentation.openNodeShortcut(node)) return;
    const definition = entries.get(node.id);
    if (editLayout && layout.movable(node.id)) setOptions(node.id);
    else if (interfaceMode && definition?.shortcutCommand) setOptions(node.id);
    else if (definition?.binding) {
      setEditingShortcut(false);
      setEditing(node.id);
    } else if (definition?.path) openFile(definition.path);
  }
  function dispatchNodeAction(id: string) {
    const node = tree.nodes.find((node) => node.id === id);
    if (!node) return;
    if (node.shortcutTo && presentation.openNodeShortcut(node)) return;
    presentation.setSelected(id);
    if (editLayout) setOptions(node.id);
    else activate(node);
  }
  const workspace = {
    ...presentation,
    ...formatting,
    tree,
    user,
    current,
    types: baseTypes,
    activeType: baseTypes.find(type => type.id === tree.type) ?? baseTypes[0],
    $tr: t,
    owned: false,
    busy: false,
    dirty: editLayout && layout.dirty,
    trees: [],
    theme,
    setTheme,
    sidebar,
    setSidebar,
    goHome: () => leaveFor(onExit),
    openPropertyTree: onProperties ? () => onProperties(tree) : undefined,
    layoutHistory: editLayout
      ? {
          canSave: layout.canSave,
          canUndo: layout.canUndo,
          canRedo: layout.canRedo,
          save: saveLayout,
          undo: layout.undo,
          redo: layout.redo,
        }
      : undefined,
    gridColumns,
    setGridColumns,
    autoGridColumns,
    setAutoGridColumns,
    ...layout.dragContext,
    drop: (...args: Parameters<typeof layout.dragContext.drop>) => {
      const next = layout.dragContext.drop(...args);
      if (next && args[1]?.id) showDestination(args[1].id);
    },
    clipboard: null,
    clipboardIds: layout.dragContext.multiIds,
    ops: options,
    modal:
      editing ||
      file ||
      (capabilityFilterOpen
        ? "interfaceCapabilities"
        : positionsOpen
          ? "interfacePositions"
          : leave
            ? "interfaceLeave"
            : null),
    inspectorSize: 25,
    desktopInspectorCollapsed,
    setDesktopInspectorCollapsed,
    showProps,
    setShowProps,
    toggleBranchForNode: presentation.toggle,
    toggleFavoriteForNode: presentation.toggleFavorite,
    editNode: activate,
    depth: (node: Node) =>
      children(tree.nodes, node.id).length ? presentation.depth(node) : activate(node),
    openNodeOperation: dispatchNodeAction,
    openCardOperations: dispatchNodeAction,
    setOps: (value) => {
      if (typeof value === "string") dispatchNodeAction(value);
    },
  } satisfies Partial<WorkspaceController>;
  const inspectorActions = (
    <>
      {current && presentation.view === "slides" && branchActions(current.id)}
      {entry?.path && canReadSource && (
        <button
          className="icon-button"
          type="button"
          title={t(m.systemOpenFile)}
          aria-label={t(m.systemOpenFile)}
          onClick={() => openFile(entry.path!)}
        >
          <FileText size={17} aria-hidden="true" />
        </button>
      )}
      {(entry?.binding || entry?.shortcutCommand) && (
        <button
          className="icon-button"
          type="button"
          title={t(m.systemNodeSettings)}
          aria-label={t(m.systemNodeSettings)}
          onClick={() => activate(current!)}
        >
          <Pencil size={16} aria-hidden="true" />
        </button>
      )}
    </>
  );
  return (
    <WorkspaceContext.Provider value={workspace as unknown as WorkspaceController}>
      <SystemNodeContext.Provider
        value={{
          iconFor: (id) => systemGlyphs[entries.get(id)?.glyph ?? ""],
          activate,
          openFile: canReadSource ? openFile : undefined,
          movable: editLayout ? layout.movable : undefined,
          canDragLayout: editLayout && canDragLayout,
          branchActions,
          hidden: interfaceMode ? (id) => interfaceItemHidden(config, id, layout.size) : undefined,
        }}
      >
        <NodeTypeProvider>
          <div
            className="app-shell system-tree-shell"
            data-desktop-workspace={desktop || undefined}
            data-system-tree={kind}
            ref={root}
            onPointerDownCapture={
              editLayout
                ? (event) => layout.pointerDown(event, canDragLayout, showDestination)
                : undefined
            }
            onClickCapture={editLayout ? layout.ignoreClick : undefined}
            onKeyDown={(event) => {
              if (
                event.key !== "F2" ||
                !current ||
                editing ||
                file ||
                options ||
                positionsOpen ||
                capabilityFilterOpen ||
                event.defaultPrevented ||
                isShortcutTextControl(event.target as Element)
              )
                return;
              if (
                current.shortcutTo ||
                layout.movable(current.id) ||
                entry?.binding ||
                entry?.shortcutCommand ||
                (entry?.path && canReadSource)
              ) {
                event.preventDefault();
                activate(current);
              }
            }}
          >
            {librarySidebar}
            <main className="workspace">
              <WorkspaceHeader system />
              {desktop && (
                <DesktopApplicationMenu
                  application={application}
                  system
                  onLayoutOptions={interfaceMode ? () => setPositionsOpen(true) : undefined}
                />
              )}
              <TreeFullscreen shortcuts={editLayout}>
                {(control) => (
                  <>
                    <TreeHeading desktop={desktop} system />
                    <WorkspaceToolbar
                      desktop={desktop}
                      fullscreenControl={control}
                      readOnlySystem
                      layoutOptions={
                        interfaceMode && (
                          <>
                            <InterfaceCapabilityButton
                              count={capabilities.length}
                              onClick={() => setCapabilityFilterOpen(true)}
                              t={t}
                            />
                            <button
                              type="button"
                              className="button tree-operations-action"
                              aria-haspopup="dialog"
                              aria-label={t(m.systemEditPositions)}
                              title={t(m.systemEditPositions)}
                              onClick={() => setPositionsOpen(true)}
                            >
                              <Ellipsis size={18} aria-hidden="true" />
                              <span>{t(m.systemEditPositions)}</span>
                            </button>
                          </>
                        )
                      }
                    />
                    <Breadcrumb />
                    <TreeCanvas desktop={desktop} hideShare inspectorActions={inspectorActions} />
                    <SystemTreeFooter
                      t={t}
                      interfaceMode={interfaceMode}
                      editLayout={editLayout}
                      missingSources={sourceReview.missing.length}
                      newCatalog={newCatalog}
                      refreshDisabled={layout.dirty || busy || leaving}
                      updateApplication={updateApplication}
                      applied={applied}
                      canReadSource={canReadSource}
                    />
                  </>
                )}
              </TreeFullscreen>
            </main>
          </div>
          <SystemTreeDialogs
            treeId={tree.id}
            treeNodes={tree.nodes}
            t={t}
            layout={layout}
            editLayout={editLayout}
            interfaceMode={interfaceMode}
            canReadSource={canReadSource}
            optionsNode={optionsNode}
            optionsEntry={optionsEntry}
            editNode={editNode}
            editBinding={editBinding}
            capabilityFilterOpen={capabilityFilterOpen}
            capabilities={capabilities}
            positionsOpen={positionsOpen}
            leave={leave}
            file={file}
            setFile={setFile}
            setEditing={setEditing}
            setEditingShortcut={setEditingShortcut}
            setCapabilityFilterOpen={setCapabilityFilterOpen}
            setPositionsOpen={setPositionsOpen}
            setFilters={presentation.setFilters}
            applyMove={applyMove}
            closeOptions={closeOptions}
            branchActions={branchActions}
            openFile={openFile}
            onApplied={() => {
              setApplied(m.manageApplied);
              setNotice(m.manageApplied);
            }}
            cancelNavigation={cancelNavigation}
            finishNavigation={finishNavigation}
            saveLayout={saveLayout}
          />
        </NodeTypeProvider>
      </SystemNodeContext.Provider>
    </WorkspaceContext.Provider>
  );
}
