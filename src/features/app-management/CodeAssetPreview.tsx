"use client";
import VideoPlayer from "../../shared/ui/VideoPlayer";
import { useEffect, useState } from "react";
import PdfAttachmentView from "./PdfAttachmentView";
import WordAttachmentView from "./WordAttachmentView";
import { messages as m } from "../../shared/i18n/translations";
import type { Translate } from "../../workspace/contracts";
import { codeFilePreview } from "../../shared/files/code-file-kind";

type Worksheet = { name: string; rows: string[][] };
const unavailable = (t: Translate) => <p role="status">{t(m.systemFileNoPreview)}</p>;

function OfficePreview({
  file,
  name,
  kind,
  t,
  thumbnail,
}: {
  file: Blob;
  name: string;
  kind: "word" | "sheet";
  t: Translate;
  thumbnail: boolean;
}) {
  const [data, setData] = useState<string | Worksheet[]>();
  const [failed, setFailed] = useState(false);
  const [sheet, setSheet] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [{ boundedOfficePreview }, raw] = await Promise.all([
          import("./office-preview-archive"),
          file.arrayBuffer(),
        ]);
        if (cancelled) return;
        const buffer = boundedOfficePreview(raw, kind);
        if (kind === "word") {
          const mammoth = await import("mammoth");
          let imageBudget = 8_000_000;
          const { value } = await mammoth.convertToHtml(
            { arrayBuffer: buffer },
            {
              externalFileAccess: false,
              styleMap: [
                "p[style-name='Title'] => h1:fresh",
                "p[style-name='Subtitle'] => p:fresh",
                "u => u",
              ],
              convertImage: mammoth.images.imgElement(async (image) => {
                if (!/^image\/(?:png|jpeg|gif|webp)$/i.test(image.contentType) || imageBudget <= 0)
                  return { src: "" };
                const encoded = await image.read("base64");
                if (encoded.length > 4_100_000 || (imageBudget -= encoded.length) < 0)
                  return { src: "" };
                return { src: "data:" + image.contentType.toLowerCase() + ";base64," + encoded };
              }),
            },
          );
          if (value.length > 14_000_000) throw Error();
          if (!cancelled) setData(value.trim());
        } else {
          const ExcelJS = (await import("exceljs")).default;
          const book = new ExcelJS.Workbook();
          await book.xlsx.load(buffer);
          const sheets = book.worksheets
            .filter((ws) => ws.state === "visible")
            .slice(0, 40)
            .map((ws) => ({
              name: ws.name,
              rows: Array.from(
                { length: Math.min(ws.actualRowCount ? ws.rowCount : 0, 100) },
                (_, r) =>
                  Array.from({ length: Math.min(ws.columnCount, 25) }, (_, c) =>
                    ws.getCell(r + 1, c + 1).text.slice(0, 4000),
                  ),
              ),
            }));
          if (!cancelled) setData(sheets);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file, kind]);
  if (failed) return thumbnail ? null : unavailable(t);
  if (data === undefined) return thumbnail ? null : <p role="status">{t(m.manageSourceLoading)}</p>;
  if (typeof data === "string")
    return (
      <div className="code-document-preview">
        {!thumbnail && <p className="muted">{t(m.systemFileWordPreview)}</p>}
        {data ? <WordAttachmentView html={data} name={name} /> : thumbnail ? null : <p>{t(m.manageSourceEmpty)}</p>}
      </div>
    );
  if (!data.length) return thumbnail ? null : unavailable(t);
  const current = data[sheet] ?? data[0];
  return (
    <div className="code-document-preview">
      {!thumbnail && <p className="muted">{t(m.systemFileSheetPreview)}</p>}
      {!thumbnail && data.length > 1 && (
        <div className="inline code-sheet-tabs">
          {data.map((entry, i) => (
            <button
              key={i}
              type="button"
              className="button"
              aria-pressed={i === sheet}
              onClick={() => setSheet(i)}
            >
              <bdi>{entry.name}</bdi>
            </button>
          ))}
        </div>
      )}
      <div className="code-sheet-scroll" tabIndex={0} role="region" aria-label={current.name}>
        <table aria-label={current.name}>
          <tbody>
            {current.rows.map((row, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                {row.map((cell, j) => (
                  <td key={j}>
                    <bdi>{cell}</bdi>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function CodeAssetPreview({
  file,
  url,
  kind,
  name,
  t,
  thumbnail = false,
}: {
  file: Blob;
  url: string;
  kind: ReturnType<typeof codeFilePreview>["kind"];
  name: string;
  t: Translate;
  thumbnail?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return thumbnail ? null : unavailable(t);
  if (kind === "image")
    return (
      <img src={url} alt={name} className="code-image-preview" onError={() => setFailed(true)} />
    );
  if (kind === "video")
    return (
      <VideoPlayer
        src={url}
        aria-label={name}
        controls={!thumbnail}
        muted={thumbnail || undefined}
        onError={() => setFailed(true)}
        className={"code-image-preview" + (thumbnail ? "" : " code-video-preview")}
      />
    );
  if (kind === "audio")
    return thumbnail ? null : <audio src={url} aria-label={name} controls onError={() => setFailed(true)} />;
  if (kind === "pdf") return <PdfAttachmentView file={file} name={name} t={t} thumbnail={thumbnail} />;
  if (kind === "word" || kind === "sheet")
    return <OfficePreview file={file} name={name} kind={kind} t={t} thumbnail={thumbnail} />;
  return thumbnail ? null : unavailable(t);
}
