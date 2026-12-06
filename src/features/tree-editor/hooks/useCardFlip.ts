"use client";
import { motionDisabled } from "../../../shared/motion/motion";
import { useEffect, useRef, useState } from "react";
export function useCardFlip(globalBack: boolean, nodeKey: string, rememberNodes = false) {
  const [back, setBack] = useState(globalBack),
    [phase, setPhase] = useState<"idle" | "out" | "in">("idle");
  const target = useRef(globalBack),
    savedFaces = useRef(new Map<string, boolean>());
  const [identity, setIdentity] = useState({ globalBack, nodeKey });
  // Reset during rendering so navigation commits the destination face once.
  // An effect here would cause a second DOM change and cancel slide motion.
  if (identity.globalBack !== globalBack || identity.nodeKey !== nodeKey) {
    const globalChanged = identity.globalBack !== globalBack;
    if (globalChanged) savedFaces.current.clear();
    const nextBack = rememberNodes
      ? (savedFaces.current.get(nodeKey) ?? globalBack)
      : globalBack;
    target.current = nextBack;
    setIdentity({ globalBack, nodeKey });
    if (identity.nodeKey !== nodeKey || motionDisabled()) {
      setBack(nextBack);
      setPhase("idle");
    } else {
      setPhase(back === nextBack ? "idle" : "out");
    }
  }

  function flip() {
    target.current = !target.current;
    if (rememberNodes) savedFaces.current.set(nodeKey, target.current);
    if (motionDisabled()) {
      setBack(target.current);
      setPhase("idle");
      return;
    }
    if (phase === "idle") setPhase("out");
  }
  function complete() {
    if (phase === "out") {
      setBack(target.current);
      setPhase("in");
    } else if (phase === "in")
      setPhase(back === target.current ? "idle" : "out");
  }
  // Complete even if the browser suppresses an animation event in a hidden tab.
  useEffect(() => {
    if (phase === "idle") return;
    const timer = setTimeout(complete, 220);
    return () => clearTimeout(timer);
  }, [phase, back]);
  return { back, phase, flip, complete };
}
