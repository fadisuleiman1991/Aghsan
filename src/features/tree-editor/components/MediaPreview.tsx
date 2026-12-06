"use client";
import { Download, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { mediaKind } from "../../../infrastructure/cloudflare/media-files";
import { messages } from "../../../shared/i18n/translations";
import { useNodeCardsState } from "../../../workspace/context";

const metadata = new Map<string, { kind: ReturnType<typeof mediaKind>; name: string }>();
function readName(disposition: string) {
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  try { return encoded ? decodeURIComponent(encoded) : ""; }
  catch { return ""; }
}

export default function MediaPreview({ src, label, className = "", compact = false, measuring = false }: {
  src: string; label: string; className?: string; compact?: boolean; measuring?: boolean;
}) {
  const { $tr, user } = useNodeCardsState();
  const localImage = /^\/(?!\/)[^?#]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(src);
  const key = (user?.id || "") + ":" + src;
  const [unavailable, setUnavailable] = useState("");
  const [, refresh] = useState(0);
  useEffect(() => {
    if (measuring || localImage || metadata.has(key)) return;
    const controller = new AbortController();
    fetch(src, { method: "HEAD", signal: controller.signal }).then(r => {
      if (!r.ok) { setUnavailable(key); return; }
      if (metadata.size >= 300) metadata.delete(metadata.keys().next().value!);
      metadata.set(key, {
        kind: mediaKind((r.headers.get("content-type") || "").split(";")[0]),
        name: readName(r.headers.get("content-disposition") || ""),
      });
      refresh(n => n + 1);
    }).catch(() => { if (!controller.signal.aborted) setUnavailable(key); });
    return () => controller.abort();
  }, [key, src, localImage, measuring]);
  const info = localImage ? { kind: "image", name: "" } : metadata.get(key);
  const name = info?.name || label;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  if (!info && unavailable === key)
    return <a className={className + " text-button media-attachment media-attachment-link"}
              href={src} onClick={stop} download aria-label={$tr(messages.downloadAttachment) + ": " + label}>
      <Download size={16} aria-hidden="true" />
    </a>;
  if (!info) return <div className={className + " media-attachment media-pending"} aria-hidden="true" />;
  if (info.kind === "image")
    return measuring ? <div className={className} aria-hidden="true" /> :
      <img className={className} src={src} alt={label} draggable={false} loading="lazy" />;
  if (measuring) return <div className={className + " media-attachment"} aria-hidden="true" />;
  const download = info.kind === "file" || (!compact && info.kind === "pdf");
  const downloadable = download || (!compact && (info.kind === "video" || info.kind === "audio"));
  return (
    <div className={className + " media-attachment"} onClick={stop} onPointerDown={stop} onTouchStart={stop}>
      {info.kind === "video" && !compact && (
        <video className="media-video" src={src} controls playsInline preload="metadata"
               aria-label={name} onDragStart={stop} />
      )}
      {info.kind === "audio" && !compact && (
        <audio src={src} controls preload="none" aria-label={name} />
      )}
      {info.kind === "pdf" && !compact && (
        <iframe title={name} src={src} loading="lazy" className="media-pdf" />
      )}
      <a className="text-button media-attachment-link"
        aria-label={$tr(downloadable ? messages.downloadAttachment : messages.openAttachment) + ": " + name}
        title={name}
        href={downloadable ? src + "&download=1" : src}
        download={downloadable ? info.name || true : undefined}
        target={downloadable ? undefined : "_blank"}
        rel="noopener noreferrer">
        {downloadable ? <Download size={16} aria-hidden="true" /> : <FileText size={16} aria-hidden="true" />}
        {!compact && <bdi>{name}</bdi>}
      </a>
    </div>
  );
}
