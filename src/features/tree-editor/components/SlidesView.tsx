"use client";
import { messages } from "../../../shared/i18n/translations";
import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, ChevronUp, GitBranch, Maximize, Minimize, Plus, Star } from "lucide-react";
import { useTreePresentationState } from "../../../workspace/context";
import NodeCard from "./NodeCard";
import NodeActions from "./NodeActions";
import CountLabel from "../../../shared/ui/CountLabel";
import { useSlideSwipe } from "../hooks/useSlideSwipe";
import { useSlideFullscreen } from "../hooks/useSlideFullscreen";
import { usePreferences } from "../../preferences/preferences";
import { nodeIndex } from "../../../domain/trees/model";
import { getLocale } from "../../../shared/i18n/locales";
export default function SlidesView() {
  const { view, $tr, levelNodes, slide, setSlide, drag, setNodeDropTarget, tree, scope, setScope, setSelected, owned, addNode, favoritesOnly } =
    useTreePresentationState();
  const { language } = usePreferences();
  const frame = useRef<HTMLDivElement>(null);
  const slides = useRef<HTMLDivElement>(null);
  const parentBranch = scope && tree ? nodeIndex(tree.nodes).byId.get(scope) : null;
  const presentationActive = view === "slides";
  const { fullscreen, toggleFullscreen, exitFullscreen } = useSlideFullscreen(slides, presentationActive);
  const currentSlide = levelNodes[Math.max(0, Math.min(slide, levelNodes.length - 1))];
  const fullscreenLabel = $tr(fullscreen ? messages.exitSlideFullscreen : messages.enterSlideFullscreen);

  const suppressSwipeClick = useSlideSwipe(frame, presentationActive && !!currentSlide, getLocale(language).direction === "rtl", levelNodes.length, setSlide, drag);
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
      navigate.current((index) =>
        Math.max(0, Math.min(levelNodes.length - 1, index + value)),
      );
    }, 550);
  }
  useEffect(() => {
    if (
      view !== "slides" ||
      typeof document === "undefined" ||
      !document.addEventListener
    )
      return;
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
  }, [view, levelNodes.length]);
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
      drag.current = null;
      setNodeDropTarget(null);
    },
  });
  const previousLevel = parentBranch && (
    <button
      type="button"
      className="icon-button"
      aria-label={$tr(messages.previousLevel)}
      title={$tr(messages.previousLevel)}
      onClick={() => {
        setScope(parentBranch.parentId);
        setSelected(parentBranch.id);
      }}
    >
      <ChevronUp aria-hidden="true" />
    </button>
  );
  return (
    view === "slides" && (
      <div
        className="slides"
        ref={slides}
        data-slide-fullscreen={fullscreen || undefined}
        onKeyDown={(e) => {
          if (e.key === "Escape" && fullscreen === "viewport") {
            e.preventDefault();
            e.stopPropagation();
            exitFullscreen();
            return;
          }
          if (
            currentSlide && drag.current &&
            (e.key === "ArrowLeft" || e.key === "ArrowRight")
          ) {
            e.preventDefault();
            setSlide((index) =>
              Math.max(
                0,
                Math.min(
                  levelNodes.length - 1,
                  index + (e.key === "ArrowLeft" ? 1 : -1),
                ),
              ),
            );
          }
        }}
      >
        <div className="slide-frame" ref={frame} onClickCapture={currentSlide ? suppressSwipeClick : undefined}>
          {currentSlide ? <NodeCard node={currentSlide} inspector={false} /> : (
            <div className="node-card slide-empty-card">
              <div className="empty-canvas slide-empty-content ui-scroll-region" role="status">
                {favoritesOnly ? (
                  <><Star size={27} aria-hidden="true" /><p>{$tr(messages.noFavoriteNodes)}</p></>
                ) : (
                  <>
                    <GitBranch size={32} aria-hidden="true" />
                    <h3>{$tr(messages.roomForANewBranch)}</h3>
                    <p>{$tr(messages.noNodesAtThisLevel)}</p>
                  </>
                )}
              </div>
              <div className="card-footer ui-fixed-region">
                <span className="muted"><CountLabel count={0} label={$tr(messages.branches)} /></span>
                {owned && !favoritesOnly && (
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
          {previousLevel}
          <span {...dragProps(-1)}>
            <button
              type="button"
              className="icon-button"
              title={$tr(messages.whileDraggingHoverOverTheArrowTo)}
              aria-label={$tr(messages.previousItem)}
              disabled={!currentSlide || slide === 0}
              onClick={() => setSlide((s) => s - 1)}
            >
              <ChevronRight />
            </button>
          </span>
          <span>
            {Math.min(slide + 1, levelNodes.length)} / {levelNodes.length}
          </span>
          <span {...dragProps(1)}>
            <button
              type="button"
              className="icon-button"
              title={$tr(messages.whileDraggingHoverOverTheArrowTo)}
              aria-label={$tr(messages.nextItem)}
              disabled={!currentSlide || slide >= levelNodes.length - 1}
              onClick={() => setSlide((s) => s + 1)}
            >
              <ChevronLeft />
            </button>
          </span>
          <button
            type="button"
            className="icon-button slide-fullscreen-toggle"
            aria-label={fullscreenLabel}
            title={fullscreenLabel}
            onClick={toggleFullscreen}
            disabled={!currentSlide && !fullscreen}
          >
            {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
          </button>
        </div>
      </div>
    )
  );
}
