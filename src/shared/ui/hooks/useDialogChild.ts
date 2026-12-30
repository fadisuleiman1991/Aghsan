"use client";
import { useContext, useLayoutEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DialogChildLayer } from "../Dialog";

/** Child dialogs temporarily suspend the parent instead of stacking native modals. */
export function useDialogChild(open: boolean) {
  const layer = useContext(DialogChildLayer);
  const setActive = layer?.setActive;
  useLayoutEffect(() => {
    if (!open || !setActive) return;
    setActive(true);
    return () => setActive(false);
  }, [open, setActive]);
  return {
    nested: !!layer,
    active: !layer || layer.active,
    render: (content: ReactNode) => layer
      ? open && layer.host ? createPortal(content, layer.host) : null
      : content,
  };
}
