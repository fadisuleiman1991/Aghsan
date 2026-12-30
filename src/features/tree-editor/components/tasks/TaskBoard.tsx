"use client";
import { isForeignDialogTarget } from "../../../../shared/ui/dialog-event-boundary";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import type { Node } from "../../../../domain/trees/model";
import {
  groupTaskStages,
  orderedTaskStages,
  taskStageTitle,
} from "../../../../domain/trees/task-stages";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import {
  dropBoardTasks,
  taskBoardBlockedTargets,
  type TaskBoardDrop,
} from "../../../../domain/trees/task-board-drop";
import { messages } from "../../../../shared/i18n/translations";
import { useTouchPickup } from "../../../../shared/ui/hooks/useTouchPickup";
import { usePreferences } from "../../../preferences/preferences";
import { useWorkspace } from "../../../../workspace/context";
import { levelIdFor, nodeLevelRules } from "../../../../domain/trees/node-levels";
import { nodeIndex } from "../../../../domain/trees/model";
import { dropZone } from "../../drop-zone";
import {
  useTaskBoardOrientation,
  visibleTaskBoardSlots,
} from "../../hooks/useTaskBoardOrientation";
import { createDragCarry, dragLayoutRect } from "../../../../shared/ui/drag-visual";
import DropFeedback from "../../../../shared/ui/DropFeedback";
import NodeCard from "../cards/NodeCard";

type Point = { clientX: number; clientY: number };
type Pickup = {
  source: string;
  pointer: number | null;
  surface: HTMLElement | null;
  point: Point;
  start: Point;
  ids: Set<string>;
  blocked: Set<string>;
  names: string[];
  active: boolean;
};
type Target = TaskBoardDrop & { invalid?: boolean; reason?: string; horizontal?: boolean };
type Preview = { target: Target | null };

const canGrab = (target: EventTarget | null) => {
  const el = target as Element | null;
  return (
    !!el?.closest?.(".task-board-cards > [data-node-id]") &&
    !el.closest(
      "button,a,input,select,textarea,label,summary,[contenteditable],[role=button],video,audio,iframe",
    )
  );
};
const targetKey = (target: Target | null) =>
  target &&
  [target.stageId, target.cardId, target.zone, target.reason, target.horizontal].join(":");

export default function TaskBoard({
  nodes,
  onShowDetails,
  onOpenFullDetails,
  pinchPreview=false,
}: {
  nodes?: Node[];
  onShowDetails?: (node: Node) => void;
  onOpenFullDetails?: (node: Node) => void;
  pinchPreview?:boolean;
}) {
  const {
    $tr,
    levelNodes,
    levelOccurrences,
    repeatedSortKey,
    displayLimit,
    tree,
    canEdit,
    busy,
    commit,
    multiIds,
    taskBoardLayout,
    gridColumns,
    autoGridColumns,
    setAutoGridColumns,
    setError,
  } = useWorkspace();
  const { language, activeLanguage, dataDictionary } = usePreferences();
  const id = useId();
  const board = useRef<HTMLDivElement>(null);
  const pickup = useRef<Pickup | null>(null);
  const suppressClick = useRef(false);
  const repaint = useRef(0);
  const carry = useRef<ReturnType<typeof createDragCarry>>(null);
  const carriedSource = useRef<HTMLElement | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const stages = useMemo(() => orderedTaskStages(tree?.taskStages), [tree?.taskStages]);
  const columns = useMemo(
    () => groupTaskStages(nodes ?? levelNodes, stages, pinchPreview?80:displayLimit),
    [nodes, levelNodes, displayLimit, stages,pinchPreview],
  );
  const number = new Intl.NumberFormat(language);
  const orientation = useTaskBoardOrientation(taskBoardLayout);
  const movable = !repeatedSortKey && !pinchPreview && !!tree && canEdit && !busy;
  const configuredCount =
    Number.isInteger(gridColumns) && gridColumns >= 1 && gridColumns <= 8 ? gridColumns : 0;
  const visibleCount = configuredCount || autoGridColumns || 1;
  useEffect(() => {
    const container = board.current;
    if (pinchPreview || configuredCount || !container || !setAutoGridColumns) return;
    const track =
      orientation === "rows"
        ? (container.querySelector<HTMLElement>(".task-board-cards") ?? container)
        : container;
    const measure = () => {
      const css = getComputedStyle(track);
      const width =
        track.clientWidth -
        (parseFloat(css.paddingLeft) || 0) -
        (parseFloat(css.paddingRight) || 0);
      if (width > 0)
        setAutoGridColumns(
          visibleTaskBoardSlots(width, parseFloat(css.columnGap) || 0, orientation),
        );
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [configuredCount, columns, orientation, setAutoGridColumns,pinchPreview]);

  function targetAt(point: Point, held: Pickup): Target | null {
    const el = document.elementFromPoint(point.clientX, point.clientY);
    const section = el?.closest<HTMLElement>("[data-task-stage]");
    const stageId = section?.dataset.taskStage;
    if (!stageId || !board.current?.contains(section!)) return null;
    const horizontal = orientation === "rows";
    const grid = section?.querySelector<HTMLElement>(".task-board-cards");
    const rtl = grid ? getComputedStyle(grid).direction === "rtl" : false;
    const lane = grid?.getBoundingClientRect();
    if (
      !grid ||
      !lane ||
      point.clientX < lane.left ||
      point.clientX > lane.right ||
      point.clientY < lane.top ||
      point.clientY > lane.bottom
    )
      return { stageId };
    const peers = Array.from(grid.querySelectorAll<HTMLElement>(":scope > [data-node-id]"));
    // The projected cards translate, but hit testing stays on their original slots.
    const slots = peers.map((card) => ({ card, rect: dragLayoutRect(card) }));
    const coordinate = horizontal ? point.clientX : point.clientY;
    let card: HTMLElement | undefined;
    let zone: "before" | "inside" | "after" = "after";
    const underPointer = slots.find(
      ({ rect }) =>
        point.clientX >= rect.left &&
        point.clientX < rect.right &&
        point.clientY >= rect.top &&
        point.clientY < rect.bottom,
    );
    if (underPointer) {
      card = underPointer.card;
      zone = dropZone(point, underPointer.rect, horizontal, rtl);
    } else {
      let nearest = Infinity;
      for (const { card: candidate, rect } of slots) {
        const cardId = candidate.dataset.nodeId;
        if (!cardId || held.blocked.has(cardId)) continue;
        const start = horizontal ? rect.left : rect.top;
        const end = horizontal ? rect.right : rect.bottom;
        if (coordinate < start && start - coordinate < nearest) {
          nearest = start - coordinate;
          card = candidate;
          zone = horizontal && rtl ? "after" : "before";
        } else if (coordinate > end && coordinate - end < nearest) {
          nearest = coordinate - end;
          card = candidate;
          zone = horizontal && rtl ? "before" : "after";
        }
      }
      if (!card || nearest > 24) return { stageId };
    }
    const cardId = card.dataset.nodeId;
    if (!cardId) return { stageId };
    const byId = tree ? nodeIndex(tree.nodes).byId : undefined;
    const target = byId?.get(cardId);
    const parent =
      zone === "inside" ? target : target?.parentId ? byId?.get(target.parentId) : undefined;
    const rules = nodeLevelRules(tree?.nodeLevels);
    const reason = !target
      ? messages.nodeNotFound
      : held.blocked.has(cardId)
        ? messages.aNodeCannotBeMovedIntoItself
        : parent?.shortcutTo
          ? messages.nodeShortcutNoChildren
          : [...held.ids].some((id) => !byId?.has(id))
            ? messages.nodeNotFound
            : [...held.ids].some(
                  (id) =>
                    !rules.permits(parent ? levelIdFor(parent) : null, levelIdFor(byId!.get(id)!)),
                )
              ? messages.invalidParentLevel
              : [...held.ids].some((id) => {
                    const row = byId!.get(id)!;
                    return !!row.relationTypeId && !held.blocked.has(row.parentId ?? "") && !parent;
                  })
                ? messages.rootRelationNotAllowed
                : [...held.ids].some((id) => {
                      const row = byId!.get(id)!;
                      return (
                        !!row.relationTypeId &&
                        !held.blocked.has(row.parentId ?? "") &&
                        parent?.allowedChildRelationTypeIds !== undefined &&
                        !parent.allowedChildRelationTypeIds.includes(row.relationTypeId)
                      );
                    })
                  ? messages.parentRejectsRelation
                  : undefined;
    return { stageId, cardId, horizontal, zone, invalid: !!reason, reason };
  }
  function clearVisuals() {
    carry.current?.remove();
    carry.current = null;
    carriedSource.current?.removeAttribute("data-task-carry-origin");
    carriedSource.current = null;
  }

  function paintVisuals(held: Pickup) {
    const source = held.surface;
    if (!source) return;
    if (!carry.current) {
      let content: HTMLElement | undefined;
      if (held.names.length > 1) {
        content = source.ownerDocument.createElement("div");
        content.className = "task-board-carry-labels";
        for (const name of held.names.slice(0, 5)) {
          const label = source.ownerDocument.createElement("bdi");
          label.textContent = name;
          content.appendChild(label);
        }
        if (held.names.length > 5) {
          const count = source.ownerDocument.createElement("bdi");
          count.textContent = "+" + number.format(held.names.length - 5);
          content.appendChild(count);
        }
      }
      carry.current = createDragCarry(source, held.start, {
        content,
        className: "task-board-carry",
      });
      if (carry.current) {
        carriedSource.current = source;
        source.setAttribute("data-task-carry-origin", "");
      }
    }
    carry.current?.move(held.point);


  }

  function stop() {
    const held = pickup.current;
    pickup.current = null;
    if (held?.pointer != null && held.surface?.hasPointerCapture(held.pointer))
      held.surface.releasePointerCapture(held.pointer);
    cancelAnimationFrame(repaint.current);
    clearVisuals();
    setPreview(null);
  }
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && pickup.current?.active) {
        event.preventDefault();
        event.stopPropagation();
        stop();
      }
    };
    window.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("keydown", escape, true);
      cancelAnimationFrame(repaint.current);
      clearVisuals();
    };
  }, []);
  function paint() {
    const held = pickup.current;
    const element = board.current;
    if (!held?.active || !element) return;
    const { clientX: x, clientY: y } = held.point;
    const rect = element.getBoundingClientRect();
    const scrollParent = element.closest<HTMLElement>(".ui-scroll-region");
    const viewport = scrollParent?.getBoundingClientRect() ?? rect;
    const bounds = {
      left: Math.max(rect.left, viewport.left),
      right: Math.min(rect.right, viewport.right),
      top: Math.max(rect.top, viewport.top),
      bottom: Math.min(rect.bottom, viewport.bottom),
    };
    if (x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom) {
      const edge = 50;
      const speed = (point: number, start: number, end: number) =>
        point < start + edge
          ? -Math.ceil((start + edge - point) / 5)
          : point > end - edge
            ? Math.ceil((point - end + edge) / 5)
            : 0;
      const pointStage = document
        .elementFromPoint(x, y)
        ?.closest<HTMLElement>(".task-board-column");
      const lane =
        orientation === "rows" && pointStage && element.contains(pointStage)
          ? pointStage.querySelector<HTMLElement>(".task-board-cards")
          : null;
      const scrollX = orientation === "columns" ? element : lane;
      if (scrollX) {
        const horizontal = scrollX.getBoundingClientRect();
        const dx = speed(
          x,
          Math.max(horizontal.left, bounds.left),
          Math.min(horizontal.right, bounds.right),
        );
        if (dx) scrollX.scrollBy({ left: dx });
      }
      const dy = speed(y, bounds.top, bounds.bottom);
      if (dy) scrollParent?.scrollBy({ top: dy });
    }
    const target = targetAt(held.point, held);
    paintVisuals(held);
    setPreview((current) =>
      current && targetKey(current.target) === targetKey(target) ? current : { target },
    );
    repaint.current = requestAnimationFrame(paint);
  }
  function prepare(surface: HTMLElement, point: Point, pointer: number | null) {
    const source = surface.dataset.nodeId;
    if (!movable || !tree || !source || !board.current?.contains(surface)) return;
    const selected = multiIds.has(source)
      ? tree.nodes.filter((item) => item.kind === "item" && multiIds.has(item.id))
      : tree.nodes.filter((item) => item.id === source);
    if (!selected.length) return;
    const ids = new Set(selected.map((item) => item.id));
    const names = [
      selected.find((item) => item.id === source)!,
      ...selected.filter((item) => item.id !== source),
    ].map((item) => translatedTreeText(item, item.name, activeLanguage, dataDictionary));
    pickup.current = {
      source,
      pointer,
      surface,
      start: point,
      point,
      ids,
      names,
      blocked: taskBoardBlockedTargets(tree.nodes, ids),
      active: pointer === null,
    };
    if (pointer === null) paint();
    else surface.setPointerCapture(pointer);
  }
  function finish(point: Point) {
    const held = pickup.current;
    const target = held?.active ? targetAt(point, held) : null;
    if (held?.active) suppressClick.current = true;
    stop();
    if (!held || !target || target.invalid || !tree || !movable) return;
    try {
      if (!stages.some((stage) => stage.id === target.stageId)) {
        setError(messages.dropTaskStageMissing);
        return;
      }
      const nodes = dropBoardTasks(tree.nodes, held.ids, stages, target);
      if (nodes !== tree.nodes) commit(nodes);
    } catch (error) {
      setError(error instanceof Error ? error.message : messages.dropActionRejected);
    }
  }
  const touch = useTouchPickup(
    board,
    movable,
    "",
    {
      start(_source, point) {
        const card = document
          .elementFromPoint(point.clientX, point.clientY)
          ?.closest<HTMLElement>(".task-board-cards > [data-node-id]");
        if (card) prepare(card, point, null);
      },
      move(point) {
        if (pickup.current?.pointer === null) pickup.current.point = point;
      },
      end(point) {
        if (pickup.current?.pointer === null) finish(point);
      },
      cancel: stop,
    },
    suppressClick,
    { allowStart: canGrab },
  );
  function pointerStart(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" || !event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    if (!canGrab(event.target) || !movable) return;
    const card = (event.target as Element).closest<HTMLElement>(
      ".task-board-cards > [data-node-id]",
    );
    if (card) prepare(card, { clientX: event.clientX, clientY: event.clientY }, event.pointerId);
  }
  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const held = pickup.current;
    if (!held || held.pointer !== event.pointerId) return;
    held.point = { clientX: event.clientX, clientY: event.clientY };
    if (
      !held.active &&
      Math.hypot(event.clientX - held.start.clientX, event.clientY - held.start.clientY) >= 5
    ) {
      held.active = true;
      paint();
    }
  }

  return (
    <div
      ref={board}
      className="task-board"
      data-layout={taskBoardLayout ?? "auto"}
      data-orientation={orientation}
      data-task-movable={movable || undefined}
      data-task-dragging={!!preview || touch.active || undefined}
      style={
        {
          "--ui-task-stage-count": columns.length,
          "--ui-task-visible-count": visibleCount,
        } as CSSProperties
      }
      role="region"
      aria-label={$tr(messages.taskBoard)}
      tabIndex={0}
      onDragStartCapture={(event) => { if (!isForeignDialogTarget(event.target, event.currentTarget)) event.preventDefault(); }}
      onPointerDown={pointerStart}
      onPointerMove={pointerMove}
      onPointerUp={(event) => {
        if (pickup.current?.pointer === event.pointerId) finish(event);
      }}
      onPointerCancel={(event) => {
        if (pickup.current?.pointer === event.pointerId) stop();
      }}
      onLostPointerCapture={(event) => {
        if (pickup.current?.pointer === event.pointerId) stop();
      }}
      onClickCapture={(event) => {
        if (isForeignDialogTarget(event.target, event.currentTarget)) return;
        if (suppressClick.current && event.detail > 0) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <DropFeedback
        surface={board}
        target="[data-task-drop-invalid=true]"
        text={preview?.target?.reason ? $tr(preview.target.reason) : undefined}
      />
      {columns.map(({ stage, nodes, total }) => (
        <section
          key={stage.id}
          className="task-board-column"
          data-task-status={stage.status}
          data-task-stage={stage.id}
          data-task-over={
            (preview?.target?.stageId === stage.id && !preview.target.cardId) || undefined
          }
          aria-labelledby={id + stage.id}
        >
          <div className="task-board-heading">
            <h3 id={id + stage.id}>{taskStageTitle(stage, $tr, activeLanguage)}</h3>
            <bdi>{number.format(total)}</bdi>
          </div>
          {nodes.length ? (
            <div
              className="grid-view task-board-cards"
              tabIndex={orientation === "rows" ? 0 : undefined}
              role={orientation === "rows" ? "region" : undefined}
              aria-label={
                orientation === "rows" ? taskStageTitle(stage, $tr, activeLanguage) : undefined
              }
            >
              {(repeatedSortKey&&!pinchPreview?levelOccurrences.filter(({node})=>nodes.some(n=>n.id===node.id)):nodes.map(node=>({node,occurrence:undefined}))).slice(0,displayLimit).map(({node,occurrence}) => {
                const target = preview?.target?.cardId === node.id ? preview.target : null;
                return (
                  <NodeCard
                    key={occurrence?.id??node.id}
                    node={node}
                    occurrence={occurrence}
                    taskBoard
                    pinchPreview={pinchPreview}
                    onShowDetails={onShowDetails}
                    onOpenFullDetails={onOpenFullDetails}
                    taskBoardTarget={target ?? undefined}
                  />
                );
              })}
            </div>
          ) : (
            total === 0 && <p className="task-board-empty">{$tr(messages.taskBoardEmptyColumn)}</p>
          )}
        </section>
      ))}
    </div>
  );
}
