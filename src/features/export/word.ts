import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { getLocale } from "../../shared/i18n/locales";
import { download } from "../../infrastructure/browser/download";
import { iconData } from "../../infrastructure/browser/export-image";
import type { ExportSettings as Options } from "./export-data";

import type { Node, Tree } from "../../domain/trees/model";
import { children, flatten } from "../../domain/trees/model";
import { formatNode, imageUrl } from "./export-data";

export async function createWord(tree: Tree, o: Options) {
  const d = await import("docx");
  const color = o.color.replace("#", "");
  const run = (text: string, heading = false) =>
    new d.TextRun({
      children: text
        .split(/\r?\n/)
        .flatMap((line, index) =>
          index ? [new d.CarriageReturn(), line] : [line],
        ),
      ...(!heading
        ? { font: o.font, size: o.size * 2, color }
        : o.headingColor
          ? { color: o.headingColor.replace("#", "") }
          : {}),
      rightToLeft: o.rtl,
    });
  const blocks: any[] = [];
  let firstHeading = true;
  for (const { node: n, depth } of flatten(tree.nodes)) {
    const embedded =
      o.imageMode === "icon" &&
      /\{\{\s*image\s*\}\}/.test(o.template) &&
      n.image;
    const text = formatNode(
      n,
      o.template,
      depth,
      window.location.origin,
      embedded ? "" : undefined,
    );
    blocks.push(
      new d.Paragraph({
        children:
          o.imageMode === "link" && n.image
            ? text
                .split(imageUrl(n.image, window.location.origin))
                .flatMap((part, index) =>
                  index
                    ? [
                        new d.ExternalHyperlink({
                          link: imageUrl(n.image, window.location.origin),
                          children: [
                            run(
                              imageUrl(n.image, window.location.origin),
                              n.kind === "category",
                            ),
                          ],
                        }),
                        run(part, n.kind === "category"),
                      ]
                    : [run(part, n.kind === "category")],
                )
            : [run(text, n.kind === "category")],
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
        o.headingColor ||
        ([2, 5, 8].includes(i)
          ? dataColors.wordHeadingDeep
          : dataColors.wordHeading)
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
                  children: [
                    new d.TextRun({ children: [d.PageNumber.CURRENT] }),
                  ],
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
export async function exportWord(tree: Tree, o: Options) {
  download(await createWord(tree, o), tree.name + ".docx");
}
