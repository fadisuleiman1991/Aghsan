"use client";
import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useWorkspace } from "../context";
import NodeCard from "./NodeCard";
import { useSlideSwipe } from "../hooks/useSlideSwipe";
import { usePreferences } from "../../preferences";
import { getLocale } from "../../lib/locales";
export default function SlidesView() {
  const { view, $tr, levelNodes, slide, setSlide, drag, setNodeDropTarget } =
    useWorkspace();
  const { language } = usePreferences();
  const frame = useRef<HTMLDivElement>(null);
  const suppressSwipeClick = useSlideSwipe(frame, view === "slides", getLocale(language).direction === "rtl", levelNodes.length, setSlide, drag);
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
    if (!drag.current || !value) {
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
      if (!drag.current) return;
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
  return (
    view === "slides" && (
      <div
        className="slides"
        onKeyDown={(e) => {
          if (
            drag.current &&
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
        {levelNodes.length > 0 && (
          <>
            <div
              className="slide-frame"
              ref={frame}
              onClickCapture={suppressSwipeClick}
            >
              <NodeCard
                node={levelNodes[Math.min(slide, levelNodes.length - 1)]}
                inspector={false}
              />
            </div>
            <div className="slide-controls">
              <span {...dragProps(-1)}>
                <button
                  type="button"
                  className="icon-button"
                  title={$tr("أثناء السحب، ابق فوق السهم للتنقل")}
                  aria-label={$tr("العنصر السابق")}
                  disabled={slide === 0}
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
                  title={$tr("أثناء السحب، ابق فوق السهم للتنقل")}
                  aria-label={$tr("العنصر التالي")}
                  disabled={slide >= levelNodes.length - 1}
                  onClick={() => setSlide((s) => s + 1)}
                >
                  <ChevronLeft />
                </button>
              </span>
            </div>
          </>
        )}
      </div>
    )
  );
}
