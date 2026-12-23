"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from "pdfjs-dist";
import { messages as m } from "../../shared/i18n/translations";
import { documentPreviewColors } from "../../shared/theme/colors";
import ActionButton from "../../shared/ui/ActionButton";
import type { Translate } from "../../workspace/contracts";

const steps = [0.75, 1, 1.25, 1.5, 2, 2.5];
const fitIndex = 1;

export default function PdfAttachmentView({
  file,
  name,
  t,
  thumbnail = false,
}: {
  file: Blob;
  name: string;
  t: Translate;
  thumbnail?: boolean;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(fitIndex);
  const [available, setAvailable] = useState(0);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const region = scroll.current;
    if (!region) return;
    const fit = () => setAvailable(region.clientWidth);
    const resize = new ResizeObserver(fit);
    fit();
    resize.observe(region);
    return () => resize.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false;
    let task: PDFDocumentLoadingTask | undefined;
    void (async () => {
      try {
        const [pdfjs, buffer] = await Promise.all([import("pdfjs-dist"), file.arrayBuffer()]);
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.mjs";
        pdfjs.GlobalWorkerOptions.rendererSrc = "/pdf/pdf.renderer.min.mjs";
        task = pdfjs.getDocument({
          data: new Uint8Array(buffer),
          cMapUrl: "/pdf/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdf/standard_fonts/",
          wasmUrl: "/pdf/wasm/",
        });
        const document = await task.promise;
        if (!cancelled) setPdf(document);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      void task?.destroy().catch(() => {});
    };
  }, [file]);
  useEffect(() => {
    if (!pdf || !canvas.current || available < 24) return;
    const element = canvas.current;
    let cancelled = false,
      render: RenderTask | undefined;
    setReady(false);
    void (async () => {
      try {
        const sheet = await pdf.getPage(page);
        if (cancelled) return;
        const size = sheet.getViewport({ scale: 1 });
        if (!(size.width > 0 && size.height > 0) || !Number.isFinite(size.width * size.height))
          throw Error();
        const scale = (Math.min(available, 1080) / size.width) * steps[zoom];
        const viewport = sheet.getViewport({ scale });
        const density = Math.min(
          window.devicePixelRatio || 1,
          2.5,
          4096 / Math.max(viewport.width, viewport.height),
          Math.sqrt(9_000_000 / (viewport.width * viewport.height)),
        );
        const width = Math.ceil(viewport.width),
          height = Math.ceil(viewport.height);
        element.width = Math.max(1, Math.floor(viewport.width * density));
        element.height = Math.max(1, Math.floor(viewport.height * density));
        element.style.inlineSize = width + "px";
        element.style.blockSize = height + "px";
        render = sheet.render({
          canvas: element,
          viewport,
          background: documentPreviewColors.paper,
          transform: [element.width / viewport.width, 0, 0, element.height / viewport.height, 0, 0],
        });
        await render.promise;
        if (!cancelled) setReady(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      render?.cancel();
    };
  }, [pdf, page, zoom, available]);
  const turn = (offset: number) => {
    setReady(false);
    setPage((value) => value + offset);
    scroll.current?.scrollTo({ top: 0, left: 0 });
  };
  if (failed) return thumbnail ? null : <p role="status">{t(m.systemFileNoPreview)}</p>;
  return (
    <div className="code-document-preview">
      {pdf && !thumbnail && (
        <div className="code-pdf-controls">
          <div className="code-pdf-control-group code-pdf-page-nav">
            <ActionButton
              className="button"
              aria-label={t(m.systemFilePreviousPage)}
              title={t(m.systemFilePreviousPage)}
              disabled={page <= 1}
              onClick={() => turn(-1)}
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </ActionButton>
            <bdi dir="ltr" aria-live="polite">
              {page} / {pdf.numPages}
            </bdi>
            <ActionButton
              className="button"
              aria-label={t(m.systemFileNextPage)}
              title={t(m.systemFileNextPage)}
              disabled={page >= pdf.numPages}
              onClick={() => turn(1)}
            >
              <ChevronRight size={17} aria-hidden="true" />
            </ActionButton>
          </div>
          <div className="code-pdf-control-group">
            <ActionButton
              className="button"
              aria-label={t(m.systemFileZoomOut)}
              title={t(m.systemFileZoomOut)}
              disabled={zoom === 0}
              onClick={() => setZoom((value) => value - 1)}
            >
              <Minus size={17} aria-hidden="true" />
            </ActionButton>
            <ActionButton
              className="button code-pdf-zoom-value"
              title={t(m.systemFileFitWidth)}
              aria-label={t(m.systemFileFitWidth)}
              onClick={() => setZoom(fitIndex)}
            >
              <bdi dir="ltr">{steps[zoom] * 100}%</bdi>
            </ActionButton>
            <ActionButton
              className="button"
              aria-label={t(m.systemFileZoomIn)}
              title={t(m.systemFileZoomIn)}
              disabled={zoom === steps.length - 1}
              onClick={() => setZoom((value) => value + 1)}
            >
              <Plus size={17} aria-hidden="true" />
            </ActionButton>
          </div>
        </div>
      )}
      {!ready && !thumbnail && (
        <p className="code-pdf-loading" role="status">
          {t(m.manageSourceLoading)}
        </p>
      )}
      <div
        className="code-pdf-scroll"
        ref={scroll}
        dir="ltr"
        tabIndex={thumbnail ? -1 : 0}
        role="region"
        aria-label={name}
        aria-busy={!ready}
        data-operation-native
      >
        <canvas ref={canvas} hidden={!ready} role="img" aria-label={name + " · " + page} />
      </div>
    </div>
  );
}
