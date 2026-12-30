"use client";
import { useLayoutEffect, useRef, type ComponentPropsWithoutRef, type SyntheticEvent } from "react";

/** Native playback is shared by attachments, studio cards and the full viewer.
 * Do not cancel native control events: only keep them out of card gestures. */
export default function VideoPlayer({
  active = true, isolateGestures = false, controls = true, src, ...props
}: ComponentPropsWithoutRef<"video"> & {
  active?: boolean;
  isolateGestures?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => {
    const element = video.current;
    if (!active) element?.pause();
    return () => { element?.pause(); };
  }, [active, src]);
  const stop = (event: SyntheticEvent) => event.stopPropagation();
  return <video {...props} ref={video} src={src} controls={controls} playsInline
    preload={props.preload ?? "metadata"} draggable={false}
    {...(isolateGestures ? {
      onClick: stop, onDoubleClick: stop, onPointerDown: stop, onPointerUp: stop,
      onPointerMove: stop, onPointerCancel: stop, onTouchStart: stop, onTouchEnd: stop,
      onTouchMove: stop, onTouchCancel: stop, onKeyDown: stop, onKeyUp: stop,
      onDragStart: stop, onContextMenu: stop,
    } : {})} />;
}
