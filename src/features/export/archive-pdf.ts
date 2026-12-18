import type { Tree } from "../../domain/trees/model";
import { exportRows } from "./export-scope";
import { getLocale } from "../../shared/i18n/locales";
import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { formatNode, imageUrl, toTxt, type ExportSettings } from "./export-data";

const encoder = new TextEncoder();
const W = 595,
  H = 842,
  scale = 2;

export function pdfFromImages(pages: Uint8Array[], portableText?: string) {
  const segments: Uint8Array<ArrayBuffer>[] = [];
  const offsets = [0];
  let length = 0;
  const add = (data: string | Uint8Array) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : Uint8Array.from(data);
    segments.push(bytes);
    length += bytes.length;
  };
  function obj(id: number, header: string, stream?: Uint8Array) {
    offsets[id] = length;
    add(id + " 0 obj\n" + header);
    if (stream) {
      add("\nstream\n");
      add(stream);
      add("\nendstream");
    }
    add("\nendobj\n");
  }
  add("%PDF-1.4\n");
  const last = 3 + pages.length * 3;
  obj(
    1,
    "<< /Type /Catalog /Pages 2 0 R" +
      (portableText !== undefined
        ? " /Names << /EmbeddedFiles << /Names [(aghsan-tree.txt) " + last + " 0 R] >> >>"
        : "") +
      " >>",
  );
  obj(
    2,
    "<< /Type /Pages /Count " +
      pages.length +
      " /Kids [" +
      pages.map((_, i) => 3 + i * 3 + " 0 R").join(" ") +
      "] >>",
  );
  for (const [i, jpeg] of pages.entries()) {
    const id = 3 + i * 3,
      stream = encoder.encode("q " + W + " 0 0 " + H + " 0 0 cm /Im0 Do Q\n");
    obj(
      id,
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " +
        W +
        " " +
        H +
        "] /Resources << /XObject << /Im0 " +
        (id + 2) +
        " 0 R >> >> /Contents " +
        (id + 1) +
        " 0 R >>",
    );
    obj(id + 1, "<< /Length " + stream.length + " >>", stream);
    obj(
      id + 2,
      "<< /Type /XObject /Subtype /Image /Width " +
        W * scale +
        " /Height " +
        H * scale +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        jpeg.length +
        " >>",
      jpeg,
    );
  }
  if (portableText !== undefined) {
    const text = encoder.encode(portableText);
    obj(
      last,
      "<< /Type /Filespec /F (aghsan-tree.txt) /UF (aghsan-tree.txt) /EF << /F " +
        (last + 1) +
        " 0 R >> >>",
    );
    obj(
      last + 1,
      "<< /Type /EmbeddedFile /Subtype /text#2Fplain /Length " + text.length + " >>",
      text,
    );
  }
  const xref = length;
  add(
    "xref\n0 " +
      offsets.length +
      "\n0000000000 65535 f \n" +
      offsets
        .slice(1)
        .map((offset) => String(offset).padStart(10, "0") + " 00000 n \n")
        .join("") +
      "trailer\n<< /Size " +
      offsets.length +
      " /Root 1 0 R >>\nstartxref\n" +
      xref +
      "\n%%EOF\n",
  );
  return new Blob(segments, { type: "application/pdf" });
}

function wrapLine(text: string, width: number, ctx: CanvasRenderingContext2D) {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      if (!word) continue;
      const next = line ? line + " " + word : word;
      if (ctx.measureText(next).width <= width) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      if (ctx.measureText(word).width <= width) {
        line = word;
        continue;
      }
      for (const char of word) {
        if (line && ctx.measureText(line + char).width > width) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function createArchivePdf(tree: Tree, options: ExportSettings) {
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const paint = canvas.getContext("2d");
  if (!paint) throw Error(messages.couldNotCompleteTheOperation);
  const ctx = paint;
  ctx.scale(scale, scale);
  const pages: Uint8Array[] = [];
  const margin = options.compact ? 36 : 72;
  const columns = Math.max(1, Math.min(4, options.pageColumns));
  const gap = 18,
    width = (W - margin * 2 - gap * (columns - 1)) / columns;
  let col = 0,
    y = margin;
  const reset = () => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    ctx.direction = options.rtl ? "rtl" : "ltr";
    ctx.textAlign = options.rtl ? "right" : "left";
    ctx.textBaseline = "top";
    col = 0;
    y = margin;
  };
  const page = async () => {
    if (pages.length >= 160) throw Error(messages.libraryArchiveTooLarge);
    if (options.pageNumbers) {
      ctx.font = "10px Arial";
      ctx.textAlign = "center";
      ctx.fillStyle = "#333333";
      ctx.fillText(String(pages.length + 1), W / 2, H - 24);
    }
    const jpeg = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88),
    );
    if (!jpeg) throw Error(messages.couldNotCompleteTheOperation);
    pages.push(new Uint8Array(await jpeg.arrayBuffer()));
    reset();
  };
  const next = async () => {
    if (col + 1 < columns) {
      col++;
      y = margin;
    } else await page();
  };
  const x = (indent: number, imageWidth = 0) =>
    options.rtl
      ? W - margin - col * (width + gap) - indent - imageWidth
      : margin + col * (width + gap) + indent;
  async function text(value: string, size: number, bold: boolean, depth: number, full = false) {
    const indent = full ? 0 : Math.min(depth * 10, width / 3),
      font = (bold ? "bold " : "") + size + "px " + JSON.stringify(options.font) + ", sans-serif";
    ctx.font = font;
    for (const line of wrapLine(value, (full ? W - margin * 2 : width) - indent, ctx)) {
      if (y + size * 1.35 > H - margin) {
        if (full) await page();
        else await next();
      }
      ctx.font = font;
      ctx.fillStyle = bold ? options.headingColor || dataColors.wordHeading : options.color;
      ctx.fillText(line, x(indent), y);
      y += size * 1.4;
    }
  }
  reset();
  await text(tree.name, options.size * 1.67, true, 0, true);
  y += options.size * 0.5;
  const nodes = exportRows(tree.nodes, options.orderedRows);
  if (options.toc && nodes.some((n) => n.node.kind === "category")) {
    await text(
      options.contentsTitle || getLocale(options.language).contentsTitle,
      options.size * 1.4,
      true,
      0,
      true,
    );
    for (const { node, depth } of nodes)
      if (node.kind === "category") await text(node.name, options.size, false, depth);
    await page();
  }
  for (const { node, depth } of nodes) {
    const category = node.kind === "category";
    const icon =
      options.imageMode === "icon" && node.image && /\{\{\s*image\s*\}\}/.test(options.template);
    const value = formatNode(
      node,
      options.template,
      depth,
      window.location.origin,
      icon ? "" : undefined,
    );
    if (category) y += Math.max(3, options.size / 3);
    await text(
      (category ? "" : "• ") + value,
      category ? options.size + 2 : options.size,
      category,
      depth,
    );
    if (icon) {
      try {
        const url = imageUrl(node.image, window.location.origin);
        const result = await fetch(url);
        if (!result.ok || !result.headers.get("content-type")?.startsWith("image/")) continue;
        const bitmap = await createImageBitmap(await result.blob());
        if (y + 48 > H - margin) await next();
        const ratio = Math.min(48 / bitmap.width, 48 / bitmap.height);
        ctx.drawImage(
          bitmap,
          x(Math.min(depth * 10, width / 3), bitmap.width * ratio),
          y,
          bitmap.width * ratio,
          bitmap.height * ratio,
        );
        bitmap.close();
        y += 52;
      } catch {
        /* Same as print: unavailable images do not omit document text. */
      }
    }
  }
  await page();
  return pdfFromImages(pages, toTxt(tree, options, window.location.origin));
}
