"use client";
import { Download, FileText } from "lucide-react";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isValidNodeMediaReference } from "../../../../domain/trees/example-media";
import type { StudioAction, StudioFace } from "../../../../domain/trees/card-faces";
import StudioSurface from "./StudioSurface";
import { downloadFilename, downloadReference } from "../../../../infrastructure/browser/download";
import { mediaKind } from "../../../../shared/files/media-kind";
import { messages } from "../../../../shared/i18n/translations";
import { systemSourcePath } from "../../../app-management/system-source-ref";
import { useSystemNodeContext } from "../../../app-management/SystemNodeContext";
import { useWorkspace } from "../../../../workspace/context";

const FilePreview = lazy(() => import("../../../app-management/CodeFileDialog"));
const metadata = new Map<
  string,
  { kind: ReturnType<typeof mediaKind>; name: string; mime: string }
>();

type MediaProps = {
  src: string;
  label: string;
  className?: string;
  compact?: boolean;
  priority?: boolean;
  scopedPlayback?: boolean;
  studio?: { settings: StudioFace; flip: () => void; activate?: () => void };
};
export default function MediaPreview(props: MediaProps) {
  const { $tr } = useWorkspace();
  const system = useSystemNodeContext();
  const path = systemSourcePath(props.src);
  if (path === null) return <OrdinaryMediaPreview {...props} />;
  if (props.studio) return <StudioSystemMedia {...props} path={path} />;
  if (!path || !system?.openFile) return null;
  const name = path.split("/").at(-1) || props.label;
  return (
    <button
      type="button"
      className={(props.className || "") + " text-button media-attachment media-attachment-link"}
      title={name}
      aria-label={$tr(messages.systemOpenFile) + ": " + name}
      onClick={(event) => {
        event.stopPropagation();
        system.openFile?.(path);
      }}
    >
      <FileText size={16} aria-hidden="true" />
      {!props.compact && <bdi>{name}</bdi>}
    </button>
  );
}

function OrdinaryMediaPreview({
  src,
  label,
  className = "",
  compact = false,
  priority = false,
  scopedPlayback = false,
  studio,
}: MediaProps) {
  const { $tr, user, tree, setError } = useWorkspace();
  const localImage = /^\/(?!\/)[^?#]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(src);
  const knownImage =
    localImage || (!!tree?.imageAttachments && Object.hasOwn(tree.imageAttachments, src));
  const key = (user?.id || "") + ":" + src;
  const [unavailable, setUnavailable] = useState("");
  const [previewKey, setPreviewKey] = useState("");
  const [, refresh] = useState(0);
  useEffect(() => {
    if ((studio && !isValidNodeMediaReference(src)) || !src || knownImage || metadata.has(key)) return;
    const controller = new AbortController();
    fetch(src, { method: "HEAD", signal: controller.signal })
      .then((r) => {
        if (!r.ok) {
          setUnavailable(key);
          return;
        }
        if (metadata.size >= 300) metadata.delete(metadata.keys().next().value!);
        const mime = (r.headers.get("content-type") || "").split(";")[0];
        metadata.set(key, {
          kind: mediaKind(mime),
          mime,
          name: downloadFilename(r.headers.get("content-disposition") || ""),
        });
        refresh((n) => n + 1);
      })
      .catch(() => {
        if (!controller.signal.aborted) setUnavailable(key);
      });
    return () => controller.abort();
  }, [key, src, knownImage, !!studio]);
  const info = knownImage
    ? { kind: "image", name: src.includes("?") ? "" : src.split("/").at(-1) || "", mime: "" }
    : metadata.get(key);
  const playback = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const container = playback.current;
    if (!scopedPlayback || !container) return;
    return () => {
      for (const media of container.querySelectorAll<HTMLMediaElement>("video, audio")) media.pause();
    };
  }, [scopedPlayback, src, info?.kind]);
  const name = info?.name || label;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  if (studio) {
    const valid = isValidNodeMediaReference(src);
    const action = (action: StudioAction) => {
      studio.activate?.();
      if (action === "flip") studio.flip();
      else if (valid && action === "open") setPreviewKey(key);
      else if (valid && action === "download") {
        void downloadReference(src, name).catch(() => setError(messages.attachmentDownloadFailed));
      }
    };
    return <>
      <StudioSurface settings={studio.settings} label={label} action={action}>
        {!valid || unavailable === key || !info ? null
          : info.kind === "image" ? <img src={src} alt={label} draggable={false} loading={priority ? "eager" : "lazy"} className="studio-media-image" />
          : info.kind === "video" ? <video src={src} aria-label={name} muted playsInline preload="metadata" className="studio-media-image" />
          : info.kind === "audio" ? null
          : <StudioDocument src={src} name={name} mime={info.mime} />}
      </StudioSurface>
      {valid && previewKey === key && <Suspense fallback={null}><FilePreview attachment={{src,name,mime:info?.mime || ""}} onClose={() => setPreviewKey("")} /></Suspense>}
    </>;
  }
  if (!info && unavailable === key)
    return (
      <a
        className={className + " text-button media-attachment media-attachment-link"}
        href={src}
        onClick={stop}
        download
        aria-label={$tr(messages.downloadAttachment) + ": " + label}
      >
        <Download size={16} aria-hidden="true" />
      </a>
    );
  if (!info)
    return <div className={className + " media-attachment media-pending"} aria-hidden="true" />;
  const open = (event: React.SyntheticEvent) => {
    event.stopPropagation();
    setPreviewKey(key);
  };
  const openLabel = $tr(messages.systemOpenFile) + ": " + name;
  const dialog =
    previewKey === key ? (
      <Suspense fallback={null}>
        <FilePreview
          attachment={{ src, name, mime: info.mime }}
          onClose={() => setPreviewKey("")}
        />
      </Suspense>
    ) : null;
  if (info.kind === "image")
    return (
      <>
        <button
          type="button"
          className="media-image-preview-trigger"
          aria-label={openLabel}
          aria-haspopup="dialog"
          onClick={open}
        >
          <img
            className={className}
            src={src}
            alt={label}
            draggable={false}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
          />
        </button>
        {dialog}
      </>
    );
  return (
    <div
      ref={playback}
      className={className + " media-attachment"}
      onClick={stop}
      onPointerDown={stop}
      onTouchStart={stop}
    >
      {info.kind === "video" && !compact && (
        <video
          className="media-video"
          src={src}
          controls
          playsInline
          preload="metadata"
          disablePictureInPicture={scopedPlayback || undefined}
          disableRemotePlayback={scopedPlayback || undefined}
          controlsList={scopedPlayback ? "nofullscreen noremoteplayback" : undefined}
          aria-label={name}
          onDragStart={stop}
        />
      )}
      {info.kind === "audio" && !compact && (
        <audio src={src} controls preload="none" aria-label={name} />
      )}
      {!(scopedPlayback && (info.kind === "video" || info.kind === "audio")) && (
        <button
          type="button"
          className="text-button media-attachment-link"
          aria-label={openLabel}
          aria-haspopup="dialog"
          title={name}
          onClick={open}
        >
          <FileText size={16} aria-hidden="true" />
          {!compact && <bdi>{name}</bdi>}
        </button>
      )}
      {dialog}
    </div>
  );
}

function StudioDocument({src, name, mime, path}: {src?:string;name:string;mime:string;path?:string}) {
  const surface = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div ref={surface} className="studio-document-frame">
    {visible ? <Suspense fallback={null}>
      <FilePreview inline attachment={src ? {src,name,mime} : undefined} path={path} onClose={() => {}} />
    </Suspense> : null}
  </div>;
}

function StudioSystemMedia({ path, studio, label }: MediaProps & {path:string}) {
  const system = useSystemNodeContext();
  const {setError} = useWorkspace();
  const name = path.split("/").at(-1) || label;
  const action = (action: StudioAction) => {
    studio?.activate?.();
    if (action === "flip") studio?.flip();
    else if (path && system?.openFile) {
      if (action === "open") system.openFile(path);
      else void downloadReference("/api/code-file?path=" + encodeURIComponent(path), name)
        .catch(() => setError(messages.attachmentDownloadFailed));
    }
  };
  return <StudioSurface settings={studio!.settings} label={name} action={action}>
    {path && system?.openFile ? <StudioDocument path={path} name={name} mime="" /> : null}
  </StudioSurface>;
}
