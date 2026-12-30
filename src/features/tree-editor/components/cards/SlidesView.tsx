"use client";
import { messages } from "../../../../shared/i18n/translations";
import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, GitBranch, Plus, Star } from "lucide-react";
import { useWorkspace } from "../../../../workspace/context";
import NodeCard from "./NodeCard";
import NodeActions from "../node-actions/NodeActions";
import CountLabel from "../../../../shared/ui/CountLabel";
import { useSlideSwipe } from "../../hooks/useSlideSwipe";
import { usePreferences } from "../../../preferences/preferences";
import type { Node } from "../../../../domain/trees/model";
import { getLocale } from "../../../../shared/i18n/locales";
export default function SlidesView({
  onShowDetails,
}: { onShowDetails?: (node: Node) => void } = {}) {
  const {
    view,
    $tr,
    levelNodes,
    levelOccurrences,
    repeatedSortKey,
    slide,
    setSlide,
    markNavigation,
    drag,
    setNodeDropTarget,
    finishNodeDrag,
    scope,
    canEdit,
    addNode,
    favoritesOnly,
    flatShortcutView,
    slideFormat,
  } = useWorkspace();
  const { language } = usePreferences();
  const frame = useRef<HTMLDivElement>(null);
  const presentationActive = view === "slides";
  const displaySlides=repeatedSortKey?levelOccurrences:levelNodes.map(node=>({node,occurrence:undefined}));
  const currentOccurrence=displaySlides[Math.max(0,Math.min(slide,displaySlides.length-1))];
  const currentSlide=currentOccurrence?.node;

  const suppressSwipeClick = useSlideSwipe(
    frame,
    presentationActive && !!currentSlide,
    getLocale(language).direction === "rtl",
    displaySlides.length,
    (next) => {markNavigation?.();setSlide(next);},
    drag,
  );
  const timer = useRef<ReturnType<typeof setInterval> | null>(null),
    direction = useRef(0),
    navigate = useRef(setSlide);
  navigate.current = setSlide;
  function stop() {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
    direction.current = 0;
  }
  function hover(value: number) {
    if (!currentSlide || !drag.current || !value) {
      stop();
      return;
    }
    setNodeDropTarget(null);
    if (direction.current === value && timer.current !== null) return;
    stop();
    direction.current = value;
    timer.current = setInterval(() => {
      if (!drag.current) {
        stop();
        return;
      }
      navigate.current((index) => Math.max(0, Math.min(displaySlides.length - 1, index + value)));
    }, 550);
  }
  useEffect(() => {
    if (view !== "slides" || typeof document === "undefined" || !document.addEventListener) return;
    const touch = (event: Event) =>
      hover((event as CustomEvent<{ direction: number }>).detail.direction);
    document.addEventListener("aghsan-drag-hover", touch);
    document.addEventListener("dragend", stop);
    document.addEventListener("drop", stop);
    document.addEventListener("pointerup", stop);
    document.addEventListener("pointercancel", stop);
    return () => {
      stop();
      document.removeEventListener("aghsan-drag-hover", touch);
      document.removeEventListener("dragend", stop);
      document.removeEventListener("drop", stop);
      document.removeEventListener("pointerup", stop);
      document.removeEventListener("pointercancel", stop);
    };
  }, [view, displaySlides.length]);
  const dragProps = (value: number) => ({
    "data-slide-direction": value,
    onDragOver: (e: React.DragEvent) => {
      if (!currentSlide || !drag.current) return;
      e.preventDefault();
      e.stopPropagation();
      hover(value);
    },
    onDragLeave: () => stop(),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      stop();
      finishNodeDrag();
    },
  });
  return (
    view === "slides" && (
      <div
        className="slides"
        data-slide-image-fit={slideFormat?.image}
        onKeyDown={(e) => {
          if (currentSlide && drag.current && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
            e.preventDefault();
            setSlide((index) =>
              Math.max(
                0,
                Math.min(displaySlides.length - 1, index + (e.key === "ArrowLeft" ? 1 : -1)),
              ),
            );
          }
        }}
      >
        <div
          className="slide-frame"
          ref={frame}
          onClickCapture={currentSlide ? suppressSwipeClick : undefined}
        >
          {currentSlide ? (
            <NodeCard
              node={currentSlide}
              occurrence={currentOccurrence.occurrence}
              onShowDetails={onShowDetails}
              onOpenFullDetails={onShowDetails}
              inspector={false}
            />
          ) : (
            <div className="node-card slide-empty-card">
              <div className="empty-canvas slide-empty-content ui-scroll-region" role="status">
                {flatShortcutView ? (
                  <p>{$tr(messages.shortcutNoMatches)}</p>
                ) : favoritesOnly ? (
                  <>
                    <Star size={27} aria-hidden="true" />
                    <p>{$tr(messages.noFavoriteNodes)}</p>
                  </>
                ) : (
                  <>
                    <GitBranch size={32} aria-hidden="true" />
                    <h3>{$tr(messages.roomForANewBranch)}</h3>
                    <p>{$tr(messages.noNodesAtThisLevel)}</p>
                  </>
                )}
              </div>
              <div className="card-footer ui-fixed-region">
                <span className="muted">
                  <CountLabel count={0} label={$tr(messages.branches)} />
                </span>
                {canEdit && !favoritesOnly && !flatShortcutView && (
                  <button type="button" className="button" onClick={() => addNode(scope)}>
                    <Plus size={16} aria-hidden="true" />
                    {$tr(messages.addNode)}
                  </button>
                )}
                <NodeActions node={null} />
              </div>
            </div>
          )}
        </div>
        <div className="slide-controls ui-fixed-region">
          <span {...dragProps(-1)}>
            <button
              type="button"
              className="icon-button"
              title={$tr(messages.whileDraggingHoverOverTheArrowTo)}
              aria-label={$tr(messages.previousItem)}
              disabled={!currentSlide || slide === 0}
              onClick={() => {markNavigation?.();setSlide((s) => s - 1);}}
            >
              <ChevronRight />
            </button>
          </span>
          {slideFormat?.counter !== false && (
            <span className="slide-position-count">
              {Math.min(slide + 1, displaySlides.length)} / {displaySlides.length}
            </span>
          )}
          <span {...dragProps(1)}>
            <button
              type="button"
              className="icon-button"
              title={$tr(messages.whileDraggingHoverOverTheArrowTo)}
              aria-label={$tr(messages.nextItem)}
              disabled={!currentSlide || slide >= displaySlides.length - 1}
              onClick={() => {markNavigation?.();setSlide((s) => s + 1);}}
            >
              <ChevronLeft />
            </button>
          </span>
        </div>
      </div>
    )
  );
}
