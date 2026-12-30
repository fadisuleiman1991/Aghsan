"use client";

// Keep the workspace's historical API, but cards, training, system trees,
// and the workspace now read the same responsive viewport source.
export {
  useDesktopViewport as useDesktopWorkspace,
  desktopViewportMediaQuery as desktopWorkspaceMediaQuery,
} from "../../shared/ui/hooks/useDesktopViewport";
