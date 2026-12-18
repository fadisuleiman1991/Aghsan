"use client";
import { Download, FileText } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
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
function readName(disposition: string) {
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  try {
    return encoded ? decodeURIComponent(encoded) : "";
  } catch {
    return "";
  }
}

type MediaProps = {
  src: string;
  label: string;
  className?: string;
  compact?: boolean;
  priority?: boolean;
};
export default function MediaPreview(props: MediaProps) {
  const { $tr } = useWorkspace();
  const system = useSystemNodeContext();
  const path = systemSourcePath(props.src);
  if (path === null) return <OrdinaryMediaPreview {...props} />;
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
}: MediaProps) {
  const { $tr, user, tree } = useWorkspace();
  const localImage = /^\/(?!\/)[^?#]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(src);
  const knownImage =
    localImage || (!!tree?.imageAttachments && Object.hasOwn(tree.imageAttachments, src));
  const key = (user?.id || "") + ":" + src;
  const [unavailable, setUnavailable] = useState("");
  const [previewKey, setPreviewKey] = useState("");
  const [, refresh] = useState(0);
  useEffect(() => {
    if (knownImage || metadata.has(key)) return;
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
          name: readName(r.headers.get("content-disposition") || ""),
        });
        refresh((n) => n + 1);
      })
      .catch(() => {
        if (!controller.signal.aborted) setUnavailable(key);
      });
    return () => controller.abort();
  }, [key, src, knownImage]);
  const info = knownImage
    ? { kind: "image", name: src.includes("?") ? "" : src.split("/").at(-1) || "", mime: "" }
    : metadata.get(key);
  const name = info?.name || label;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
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
          aria-label={name}
          onDragStart={stop}
        />
      )}
      {info.kind === "audio" && !compact && (
        <audio src={src} controls preload="none" aria-label={name} />
      )}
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
      {dialog}
    </div>
  );
}
