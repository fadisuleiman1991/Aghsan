"use client";
import { useContext, useEffect, useLayoutEffect, useRef, useState, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import { messages as m } from "../../shared/i18n/translations";
import Dialog, { DialogChildLayer } from "../../shared/ui/Dialog";
import { usePreferences } from "../preferences/preferences";
import { useWorkspace } from "../../workspace/context";
import { codeFilePreview } from "../../shared/files/code-file-kind";
import CodeSyntax from "./CodeSyntax";
import CodeAssetPreview from "./CodeAssetPreview";
import { isValidNodeMediaReference } from "../../domain/trees/example-media";
import { maxMediaBytes, mediaKind } from "../../shared/files/media-kind";

export type PreviewAttachment = { src: string; name: string; mime: string };
type PreviewFormat = ReturnType<typeof codeFilePreview>;
type LoadedFile = {
  request: string;
  reader: string;
  source?: string;
  file?: Blob;
  url?: string;
  kind?: PreviewFormat["kind"];
  error?: string;
};

// Ordinary previews use the original media endpoint, not the admin-only source API.
export function attachmentFormat(name: string, mime: string): PreviewFormat {
  const kind = mediaKind(mime);
  return kind === "file" ? codeFilePreview(name) : { kind, mime };
}

export default function CodeFileDialog({
  path = null,
  attachment,
  onClose,
  inline = false,
  guardOpeningClick = false,
}: {
  path?: string | null;
  attachment?: PreviewAttachment;
  onClose: () => void;
  inline?: boolean;
  guardOpeningClick?: boolean;
}) {
  const { t } = usePreferences();
  const { user } = useWorkspace();
  const sourceReader = user?.role === "admin" && !user.must_change ? user.id : null;
  const reader = attachment ? (user?.id ?? "guest") : sourceReader;
  const request = attachment
    ? isValidNodeMediaReference(attachment.src)
      ? attachment.src
      : null
    : path
      ? "/api/code-file?path=" + encodeURIComponent(path)
      : null;
  const name = attachment?.name ?? path?.split("/").at(-1) ?? "";
  const attachmentMime = attachment?.mime;
  const layer = useContext(DialogChildLayer);
  const setChildActive = layer?.setActive;
  const visible = !!request && !!reader;
  const [loaded, setLoaded] = useState<LoadedFile | null>(null);
  // A studio touch can finish on the card's pointerup before Android
  // dispatches its compatibility click. That click may be retargeted to the
  // newly opened native dialog (even its backdrop or close/download button).
  // Only a new pointer/key interaction, or coordinate-less accessible click,
  // belongs to the preview. Do not impose a delay on a real next tap.
  const openingClick = useRef(guardOpeningClick);
  useLayoutEffect(() => {
    if (inline || !visible || !setChildActive) return;
    setChildActive(true);
    return () => setChildActive(false);
  }, [inline, visible, setChildActive]);

  useEffect(() => {
    if (!request || !reader) {
      setLoaded(null);
      return;
    }
    const controller = new AbortController();
    setLoaded(null);
    const target = request,
      account = reader;
    let url: string | undefined;
    async function read() {
      try {
        const response = await fetch(target, {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
          redirect: "error",
        });
        if (controller.signal.aborted) return;
        const mediaType = response.headers.get("content-type")?.split(";")[0] ?? "";
        const preview = path
          ? codeFilePreview(path)
          : attachmentFormat(name, mediaType || attachmentMime || "");
        const expectedSource = preview.kind === "text" ? "text/plain" : "application/octet-stream";
        if (!response.ok || (path && mediaType !== expectedSource)) {
          setLoaded({
            request: target,
            reader: account,
            error:
              response.status === 403
                ? path
                  ? m.administratorsOnly
                  : m.notAllowed
                : m.manageSourceUnavailable,
          });
          return;
        }
        if (!path && Number(response.headers.get("content-length")) > maxMediaBytes) throw Error();
        const bytes = await response.arrayBuffer();
        if (controller.signal.aborted) return;
        if (!path && bytes.byteLength > maxMediaBytes) throw Error();
        let kind = preview.kind;
        if (kind === "text" && (path || bytes.byteLength <= 350_000)) {
          try {
            const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
            if (!source.includes("\0")) {
              if (path) {
                setLoaded({ request: target, reader: account, source });
                return;
              }
              // Uploads stay downloadable even when rendered as text.
              const file = new Blob([bytes], { type: "application/octet-stream" });
              url = URL.createObjectURL(file);
              setLoaded({ request: target, reader: account, source, file, url, kind });
              return;
            }
          } catch {}
          if (path) throw Error();
        }
        if (kind === "text") kind = "download";
        const file = new Blob([bytes], {
          type: kind === "download" ? "application/octet-stream" : preview.mime,
        });
        url = URL.createObjectURL(file);
        setLoaded({ request: target, reader: account, file, url, kind });
      } catch {
        if (!controller.signal.aborted)
          setLoaded({ request: target, reader: account, error: m.manageSourceUnavailable });
      }
    }
    void read();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [request, reader, path, name, attachmentMime]);

  if (!request || !reader) return null;
  const file = loaded?.request === request && loaded.reader === reader ? loaded : null;
  if (inline) return <div className="studio-document-content">
    {!!file?.source && <CodeSyntax source={file.source} path={path ?? name} name={name} />}
    {file?.file && file.url && file.kind && file.kind !== "text" && (
      <CodeAssetPreview key={file.url} file={file.file} url={file.url} kind={file.kind} name={name} t={t} thumbnail />
    )}
  </div>;
  const stop = (event: SyntheticEvent) => event.stopPropagation();
  const dialog = (
    <Dialog
      open={!layer || layer.active}
      className="modal wide code-file-dialog"
      title={
        <>
          {t(path ? m.manageSourceFile : m.openAttachment)}: <bdi dir="ltr">{name}</bdi>
        </>
      }
      onCloseRequest={onClose}
      onPointerDownCapture={() => { openingClick.current = false; }}
      onKeyDownCapture={() => { openingClick.current = false; }}
      onClickCapture={event => {
        if (!openingClick.current ||
          (event.detail === 0 && event.clientX === 0 && event.clientY === 0)) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onClick={stop}
      onDoubleClick={stop}
      onPointerDown={stop}
      onPointerMove={stop}
      onPointerUp={stop}
      onPointerCancel={stop}
      onTouchStart={stop}
      onTouchMove={stop}
      onTouchEnd={stop}
      onTouchCancel={stop}
      onContextMenu={stop}
      onDragStart={stop}
      onDragOver={stop}
      onDragEnd={stop}
      onDrop={stop}
      onKeyDown={stop}
      onKeyUp={stop}
    >
      {path && (
        <p className="code-file-path muted">
          <bdi dir="ltr">{path}</bdi>
        </p>
      )}
      {!file && <p role="status">{t(m.manageSourceLoading)}</p>}
      {file?.error && (
        <p role="alert" className="form-error">
          {t(file.error)}
        </p>
      )}
      {file?.source === "" && <p>{t(m.manageSourceEmpty)}</p>}
      {!!file?.source && <CodeSyntax source={file.source} path={path ?? name} name={name} />}
      {file?.file && file.url && (
        <>
          {file.kind && file.kind !== "text" && (
            <CodeAssetPreview
              key={file.url}
              file={file.file}
              url={file.url}
              kind={file.kind}
              name={name}
              t={t}
            />
          )}
          <a className="button code-file-download" href={file.url} download={name}>
            {t(m.downloadAttachment)}
          </a>
        </>
      )}
    </Dialog>
  );
  // The top layer changes hit-testing, not DOM ancestry: mount the full
  // preview outside the card's native long-press/swipe/pinch listeners. Keep
  // the existing child host when a parent dialog must be suspended; inline
  // studio thumbnails above still live within their own gesture surface.
  if (layer) return layer.host && createPortal(dialog, layer.host);
  const host = typeof document !== "undefined" ? document.fullscreenElement ?? document.body : null;
  return host?.nodeType === 1 ? createPortal(dialog, host) : dialog;
}
