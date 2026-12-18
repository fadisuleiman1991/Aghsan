import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { translateText } from "../../shared/i18n/i18n";
import { getLocale, isLanguage } from "../../shared/i18n/locales";
import { download } from "../../infrastructure/browser/download";
import { iconData } from "../../infrastructure/browser/export-image";
import type { ExportSettings as Options } from "./export-data";

import type { Tree } from "../../domain/trees/model";
import { exportRows } from "./export-scope";
import { formatNode, imageUrl } from "./export-data";

export async function createWord(tree: Tree, o: Options) {
  const d = await import("docx");
  const color = o.color.replace("#", "");
  const run = (text: string, heading = false) =>
    new d.TextRun({
      children: text
        .split(/\r?\n/)
        .flatMap((line, index) => (index ? [new d.CarriageReturn(), line] : [line])),
      ...(!heading
        ? { font: o.font, size: o.size * 2, color }
        : o.headingColor
          ? { color: o.headingColor.replace("#", "") }
          : {}),
      rightToLeft: o.rtl,
    });
  const blocks: any[] = [];
  const rows = exportRows(tree.nodes, o.orderedRows);
  const originals = new Set(rows.filter(({ node }) => !node.shortcutTo).map(({ node }) => node.id));
  const bookmarks = new Map<string, string>();
  for (const { node } of rows)
    if (node.shortcutTo && originals.has(node.shortcutTo) && !bookmarks.has(node.shortcutTo))
      bookmarks.set(node.shortcutTo, "AghsanNode" + (bookmarks.size + 1));
  const unavailable = translateText(
    messages.shortcutOriginalUnavailable,
    isLanguage(o.language) ? o.language : "ar",
  );
  const nameToken = "\0aghsan-node-name\0";
  let firstHeading = true;
  for (const { node: n, depth } of rows) {
    const embedded = o.imageMode === "icon" && /\{\{\s*image\s*\}\}/.test(o.template) && n.image;
    const anchor = n.shortcutTo ? bookmarks.get(n.shortcutTo) : undefined;
    const heading = n.kind === "category";
    let text = formatNode(
      n,
      o.template,
      depth,
      window.location.origin,
      embedded ? "" : undefined,
      anchor ? nameToken : undefined,
    );
    if (anchor && !text.includes(nameToken)) text = nameToken + (text ? "\n" + text : "");
    if (n.shortcutTo && !anchor) text += (text ? " " : "") + "(" + unavailable + ")";
    const imageLink = o.imageMode === "link" && n.image ? imageUrl(n.image, window.location.origin) : "";
    const parts = (value: string) =>
      imageLink
        ? value
            .split(imageLink)
            .flatMap((part, i) =>
              i
                ? [
                    new d.ExternalHyperlink({ link: imageLink, children: [run(imageLink, heading)] }),
                    run(part, heading),
                  ]
                : [run(part, heading)],
            )
        : [run(value, heading)];
    const inline = anchor
      ? text.split(nameToken).flatMap((part, i) =>
          i
            ? [
                new d.InternalHyperlink({
                  anchor,
                  children: [
                    new d.TextRun({
                      text: n.name,
                      style: "Hyperlink",
                      rightToLeft: o.rtl,
                    }),
                  ],
                }),
                ...parts(part),
              ]
            : parts(part),
        )
      : parts(text);
    const bookmark = bookmarks.get(n.id);
    blocks.push(
      new d.Paragraph({
        children: bookmark ? [new d.Bookmark({ id: bookmark, children: inline })] : inline,
        bidirectional: o.rtl,
        spacing: {
          before: n.kind === "category" ? (firstHeading ? 0 : 240) : 0,
          after: 100,
        },
        ...(n.kind === "category"
          ? { heading: ("Heading" + Math.min(depth + 1, 9)) as any }
          : {
              numbering: {
                reference: "tree-bullets",
                level: Math.min(depth, 8),
              },
            }),
      }),
    );
    if (n.kind === "category") firstHeading = false;
    if (embedded) {
      const png = await iconData(n.image);
      blocks.push(
        new d.Paragraph({
          children: [
            new d.ImageRun({
              type: "png",
              data: png.data,
              transformation: { width: png.width, height: png.height },
              altText: { title: n.name, name: n.name, description: n.name },
            }),
          ],
          bidirectional: o.rtl,
        }),
      );
    }
  }
  const margin = o.compact ? 720 : 1440;
  const headingFactors = [1.67, 1.5, 1.33, 1.17, 1.08, 1, 0.92, 0.83, 0.75];
  const headingStyles = headingFactors.map((factor, i) => ({
    id: "Heading" + (i + 1),
    name: "heading " + (i + 1),
    basedOn: "Normal",
    next: "Normal",
    quickFormat: true,
    run: {
      size: Math.max(16, Math.round(o.size * factor * 2)),
      color: (
        o.headingColor || ([2, 5, 8].includes(i) ? dataColors.wordHeadingDeep : dataColors.wordHeading)
      ).replace("#", ""),
      bold: i < 3,
      italics: [3, 6, 8].includes(i),
    },
    paragraph: {
      outlineLevel: i,
      keepNext: true,
      spacing: { before: 240, after: 100 },
    },
  }));
  const sectionProperties = {
    type: d.SectionType.NEXT_PAGE,
    column: { count: o.pageColumns, space: 360, equalWidth: true },
    page: {
      margin: { top: margin, bottom: margin, left: margin, right: margin },
    },
  };
  const footer = () =>
    o.pageNumbers
      ? {
          footers: {
            default: new d.Footer({
              children: [
                new d.Paragraph({
                  alignment: d.AlignmentType.CENTER,
                  children: [new d.TextRun({ children: [d.PageNumber.CURRENT] })],
                }),
              ],
            }),
          },
        }
      : {};
  const tocTitle = o.contentsTitle || getLocale(o.language).contentsTitle;
  const sections: any[] = [];
  if (o.toc)
    sections.push({
      properties: sectionProperties,
      ...footer(),
      children: [
        new d.Paragraph({
          style: "TOCHeading",
          children: [run(tocTitle, true)],
          bidirectional: o.rtl,
          spacing: { before: 0, after: 120 },
        }),
        new d.TableOfContents(tocTitle, {
          hyperlink: false,
          headingStyleRange: "1-9",
          tabLeader: d.LeaderType.NONE,
        }),
      ],
    });
  sections.push({
    properties: sectionProperties,
    ...footer(),
    children: blocks,
  });
  const doc = new d.Document({
    creator: messages.aghsan,
    title: tree.name,
    features: { updateFields: true },
    styles: {
      default: { document: { run: { font: o.font, size: o.size * 2, color } } },
      paragraphStyles: [
        ...headingStyles,
        {
          id: "TOCHeading",
          name: "TOC Heading",
          basedOn: "Heading1",
          next: "Normal",
          run: { underline: { type: d.UnderlineType.NONE } },
          paragraph: {
            outlineLevel: 9,
            keepNext: true,
            spacing: { before: 0, after: 120 },
          },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: "tree-bullets",
          levels: Array.from({ length: 9 }, (_, i) => ({
            level: i,
            format: d.LevelFormat.BULLET,
            text: "•",
            alignment: o.rtl ? d.AlignmentType.RIGHT : d.AlignmentType.LEFT,
            style: {
              paragraph: { indent: { start: 240 * (i + 1), hanging: 120 } },
            },
          })),
        },
      ],
    },
    sections,
  });
  return d.Packer.toBlob(doc);
}
export type PreparedWord = { blob: Blob; name: string };

export async function exportWord(tree: Tree, o: Options, onReady?: (file: PreparedWord) => void) {
  const blob = await createWord(tree, o);
  const name = tree.name + ".docx";
  onReady?.({ blob, name });
  download(blob, name);
}
