import { pdfPageText } from "./import-pdf-layout";
import { textToNodes } from "./import-text";
import type { Node } from "../../domain/trees/model";
type Options = {
  ocrLanguage?: string;
  forceOcr?: boolean;
  useAghsanAttachment?: boolean;
  progress?: (message: string) => void;
  columns?: number;
  headingSize?: number;
  rtl?: boolean;
  onText?: (text: string) => void;
};
async function ocrWorker(options: Options) {
  const { createWorker } = await import("tesseract.js");
  return createWorker(options.ocrLanguage || "ara+eng", 1, {
    workerPath: new URL("/ocr/worker.min.js", location.origin).href,
    corePath: new URL("/ocr/core", location.origin).href,
    langPath: new URL("/ocr/lang", location.origin).href,
    gzip: true,
    logger: (progress) => {
      options.progress?.(
        "OCR " + Math.round((progress.progress || 0) * 100) + "%",
      );
    },
  });
}
export async function readDocument(
  file: File,
  format: string,
  options: Options = {},
): Promise<Node[]> {
  if (format === "txt") {
    const text = await file.text();
    options.onText?.(text);
    return options.onText ? [] : textToNodes(text);
  }
  if (format === "image") {
    options.progress?.("Preparing OCR…");
    const worker = await ocrWorker(options);
    try {
      const result = await worker.recognize(file);
      options.onText?.(result.data.text);
      return options.onText ? [] : textToNodes(result.data.text);
    } finally {
      await worker.terminate();
    }
  }
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: "/pdf/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdf/standard_fonts/",
    wasmUrl: "/pdf/wasm/",
  });
  const pdf = await task.promise;
  let worker: Awaited<ReturnType<typeof ocrWorker>> | null = null;
  const pages: string[] = [];
  try {
    if (options.useAghsanAttachment && !options.forceOcr) {
      const attachments = await pdf.getAttachments().catch(()=>null);
      const name="aghsan-tree.txt", attachment=attachments?.get(name);
      const embedded=attachment && (attachment.content ?? await pdf.getAttachmentContent(name).catch(()=>null));
      if (embedded && embedded.length <= 4 * 1024 * 1024) {
        const text = new TextDecoder().decode(embedded);
        options.onText?.(text);
        return options.onText ? [] : textToNodes(text);
      }
    }
    for (let i = 1; i <= pdf.numPages; i++) {
      options.progress?.(`PDF ${i} / ${pdf.numPages}`);
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const items = content.items.filter((item) => "str" in item);
      let text = pdfPageText(
        items as any,
        page.getViewport({ scale: 1 }).width,
        options.columns || 1,
        options.rtl,
        options.headingSize ?? 14,
      );

      if (options.forceOcr || text.trim().length < 15) {
        if (!worker) worker = await ocrWorker(options);
        const viewport = page.getViewport({ scale: 1.6 });
        const scale = Math.min(
          1,
          2400 / Math.max(viewport.width, viewport.height),
        );
        const final = page.getViewport({ scale: 1.6 * scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(final.width);
        canvas.height = Math.ceil(final.height);
        await page.render({
          canvas,
          canvasContext: canvas.getContext("2d")!,
          viewport: final,
        }).promise;
        const result = await worker.recognize(canvas);
        text = result.data.text;
        canvas.width = 0;
        canvas.height = 0;
      }
      pages.push(text);
      page.cleanup();
    }
    const text = pages.join("\n\n");
    options.onText?.(text);
    return options.onText ? [] : textToNodes(text);
  } finally {
    if (worker) await worker.terminate();
    await task.destroy();
  }
}
