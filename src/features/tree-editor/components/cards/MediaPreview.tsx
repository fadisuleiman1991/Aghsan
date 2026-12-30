"use client";
import { Download, Eye, FileText, FlipHorizontal, Image as ImageIcon, Maximize2, Star } from "lucide-react";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isValidNodeMediaReference } from "../../../../domain/trees/example-media";
import type { StudioAction, StudioFace } from "../../../../domain/trees/card-faces";
import StudioSurface from "./StudioSurface";
import { downloadFilename, downloadReference } from "../../../../infrastructure/browser/download";
import { mediaKind } from "../../../../shared/files/media-kind";
import VideoPlayer from "../../../../shared/ui/VideoPlayer";
import { messages } from "../../../../shared/i18n/translations";
import { systemSourcePath } from "../../../app-management/system-source-ref";
import { useSystemNodeContext } from "../../../app-management/SystemNodeContext";
import { useWorkspace } from "../../../../workspace/context";

const FilePreview = lazy(() => import("../../../app-management/CodeFileDialog"));
const metadata = new Map<
  string,
  { kind: ReturnType<typeof mediaKind>; name: string; mime: string }
>();

type DesktopStudio = {
  enter: () => void;
  favorite: boolean;
  favoriteReady: boolean;
  toggleFavorite: () => void;
};

type MediaProps = {
  src: string;
  label: string;
  className?: string;
  compact?: boolean;
  iconOnly?: boolean;
  priority?: boolean;
  print?: boolean;
  scopedPlayback?: boolean;
  studio?: { settings: StudioFace; flip: () => void; activate?: () => void; desktop?: DesktopStudio };
};
/** Media variants share the same tap/double-tap transition. Only opening
 * the particular media reference is variant-specific. */
function performStudioAction(
  studio: NonNullable<MediaProps["studio"]>, action: StudioAction, open: () => void,
) {
  studio.activate?.();
  if (action === "flip") studio.flip();
  else if (studio.desktop) studio.desktop.enter();
  else open();
}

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
  iconOnly = false,
  priority = false,
  print = false,
  scopedPlayback = false,
  studio,
}: MediaProps) {
  const { $tr, user, tree } = useWorkspace();
  const localImage = /^\/(?!\/)[^?#]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(src);
  const knownImage =
    localImage || (!!tree?.imageAttachments && Object.hasOwn(tree.imageAttachments, src));
  const key = (user?.id || "") + ":" + src;
  const [unavailable, setUnavailable] = useState("");
  const [thumbnailFailed, setThumbnailFailed] = useState("");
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
  const printFallback=<span className="print-attachment-fallback" data-print-media-pending={!!src&&!info&&unavailable!==key||undefined}>▧ <bdi>{name}</bdi></span>;
  if (studio) {
    const valid = isValidNodeMediaReference(src);
    const action = (action: StudioAction) => performStudioAction(studio, action, () => {
      if (valid) setPreviewKey(key);
    });
    const playable = valid && unavailable !== key && info?.kind === "video";
    return <>
      <StudioSurface settings={studio.settings} label={label} action={action} interactiveMedia={playable}>
        {print&&valid&&(!info||info.kind!=="image"||unavailable===key) ? printFallback : !valid || unavailable === key || !info ? null
          : info.kind === "image" ? <img src={src} alt={label} draggable={false} loading={priority ? "eager" : "lazy"} className="studio-media-image" />
          : info.kind === "video" ? <VideoPlayer src={src} aria-label={name} isolateGestures
            active={previewKey !== key} className="studio-media-image studio-video" />
          : info.kind === "audio" ? null
          : <StudioDocument src={src} name={name} mime={info.mime} />}
      </StudioSurface>
      {(studio.desktop || playable) && <StudioFooter desktop={studio.desktop} name={name}
        src={valid && unavailable !== key ? src : undefined} view={() => setPreviewKey(key)}
        videoAction={playable ? action : undefined} />}
      {valid && previewKey === key && <Suspense fallback={null}><FilePreview guardOpeningClick={!studio.desktop} attachment={{src,name,mime:info?.mime || ""}} onClose={() => setPreviewKey("")} /></Suspense>}
    </>;
  }
  if(print&&(!info||info.kind!=="image"))return printFallback;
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
  if (iconOnly) {
    const Icon = info.kind === "image" ? ImageIcon : FileText;
    return <>
      <button type="button" className="icon-button table-media-icon" title={name}
        aria-label={openLabel} aria-haspopup="dialog" onClick={open}>
        {info.kind === "image" && thumbnailFailed !== key
          ? <img className="table-media-thumbnail" src={src} alt="" draggable={false}
              loading="lazy" decoding="async" onError={()=>setThumbnailFailed(key)} />
          : <Icon size={16} aria-hidden="true" />}
      </button>
      {dialog}
    </>;
  }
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
  const video = info.kind === "video" && !compact;
  // Image-only thumbnail geometry must not constrain native video playback.
  const attachmentClass = video ? className.split(/\s+/).filter(c => c !== "node-image" && c !== "draft-media-preview").join(" ") : className;
  return (
    <div
      ref={playback}
      className={attachmentClass + " media-attachment" + (video ? " media-video-attachment" : "")}
      onClick={stop}
      onPointerDown={stop}
      onTouchStart={stop}
    >
      {video && (
        <VideoPlayer
          className="media-video"
          src={src}
          isolateGestures
          active={previewKey !== key}
          disablePictureInPicture={scopedPlayback || undefined}
          disableRemotePlayback={scopedPlayback || undefined}
          controlsList={scopedPlayback ? "nofullscreen noremoteplayback" : undefined}
          aria-label={name}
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
  const name = path.split("/").at(-1) || label;
  const action = (action: StudioAction) => {
    if (studio) performStudioAction(studio, action, () => {
      if (path && system?.openFile) system.openFile(path);
    });
  };
  return <>
    <StudioSurface settings={studio!.settings} label={name} title={label} action={action}>
      {path && system?.openFile ? <StudioDocument path={path} name={name} mime="" /> : null}
    </StudioSurface>
    {studio?.desktop && <StudioFooter desktop={studio.desktop} name={name}
      src={path && system?.openFile ? "/api/code-file?path=" + encodeURIComponent(path) : undefined}
      view={() => system?.openFile?.(path)} />}
  </>;
}

/** Independent operations: neither a click nor a double click on this
 * footer can start a card gesture or change the current face. */
function StudioFooter({ desktop, name, src, view, videoAction }: {
  desktop?: DesktopStudio; name: string; src?: string; view: () => void;
  videoAction?: (action: StudioAction) => void;
}) {
  const { $tr, setError } = useWorkspace();
  const [downloading, setDownloading] = useState(false);
  const favoriteLabel = $tr(desktop?.favorite ? messages.removeNodeFromFavorites : messages.addNodeToFavorites);
  const viewLabel = $tr(messages.cardStudioView);
  const downloadLabel = $tr(messages.downloadAttachment);
  const flipLabel = $tr(messages.cardStudioFlip);
  const enterLabel = $tr(desktop ? messages.cardStudioEnter : messages.cardStudioOpen);
  return <div className="studio-media-actions" onClick={event => event.stopPropagation()}
    onDoubleClick={event => event.stopPropagation()}>
    {videoAction && <>
      <button type="button" className="icon-button" title={flipLabel} aria-label={flipLabel}
        data-studio-operation="flip" onClick={() => videoAction("flip")}><FlipHorizontal size={16} aria-hidden="true" /></button>
      <button type="button" className="icon-button" title={enterLabel} aria-label={enterLabel}
        data-studio-operation="open" onClick={() => videoAction("open")}><Maximize2 size={16} aria-hidden="true" /></button>
    </>}
    {desktop && <>
    <button type="button" className="icon-button" disabled={!src} title={viewLabel}
      aria-label={viewLabel + ": " + name} aria-haspopup="dialog" data-studio-operation="view" onClick={view}>
      <Eye size={16} aria-hidden="true" />
    </button>
    <button type="button" className="icon-button" disabled={!src || downloading} title={downloadLabel}
      aria-label={downloadLabel + ": " + name} data-studio-operation="download"
      onClick={async () => {
        if (!src || downloading) return;
        setDownloading(true);
        try { await downloadReference(src, name); }
        catch { setError?.($tr(messages.attachmentDownloadFailed)); }
        finally { setDownloading(false); }
      }}>
      <Download size={16} aria-hidden="true" />
    </button>
    <button type="button" className="icon-button" disabled={!desktop.favoriteReady} title={favoriteLabel}
      aria-label={favoriteLabel + ": " + name} aria-pressed={desktop.favorite}
      data-studio-operation="favorite" onClick={desktop.toggleFavorite}>
      <Star size={16} aria-hidden="true" fill={desktop.favorite ? "currentColor" : "none"} />
    </button>
    </>}
  </div>;
}
