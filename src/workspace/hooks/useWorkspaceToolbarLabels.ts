"use client";
import { useLayoutEffect, useRef } from "react";

/** Show labels only when the translated toolbar fits on a single line. */
export function useWorkspaceToolbarLabels(desktop: boolean) {
  const toolbar = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const toolbarElement = toolbar.current;
    // On touch and compact layouts, the view buttons share a dedicated row
    // with the view shortcuts instead of the full desktop command bar.
    const bar = desktop ? toolbarElement : toolbarElement?.querySelector<HTMLElement>(".workspace-view-row");
    if (!bar) return;
    let measuredWidth = -1;
    let frame = 0;

    function measure() {
      if (!bar) return;
      frame = 0;
      measuredWidth = bar.clientWidth;
      bar.setAttribute("data-measuring-labels", "");
      const style = getComputedStyle(bar);
      const gap = Number.parseFloat(style.columnGap) || 0;
      const padding = (Number.parseFloat(style.paddingInlineStart) || 0) +
        (Number.parseFloat(style.paddingInlineEnd) || 0);

      const fits = (labels: "all" | "views") => {
        bar.setAttribute("data-show-labels", labels);
        const widths = Array.from(bar.children, child => child.getBoundingClientRect().width).filter(Boolean);
        const needed = widths.reduce((total, width) => total + width, 0) +
          Math.max(0, widths.length - 1) * gap + padding;
        return needed <= measuredWidth;
      };

      // Keep view names before adding any primary action labels.
      const ownerActions = desktop && bar.querySelector(".add-node-action, .tree-save-action");
      const candidates = ownerActions ? (["all", "views"] as const) : (["views"] as const);
      const mode = style.display === "flex" ? candidates.find(fits) : undefined;
      if (!mode) bar.removeAttribute("data-show-labels");
      bar.removeAttribute("data-measuring-labels");
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    const resize = new ResizeObserver(() => {
      if (bar.clientWidth !== measuredWidth) schedule();
    });
    resize.observe(bar);
    const content = new MutationObserver(schedule);
    content.observe(bar, { childList: true, characterData: true, subtree: true });
    document.fonts?.addEventListener("loadingdone", schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      content.disconnect();
      document.fonts?.removeEventListener("loadingdone", schedule);
      bar.removeAttribute("data-show-labels");
    };
  }, [desktop]);

  return toolbar;
}
