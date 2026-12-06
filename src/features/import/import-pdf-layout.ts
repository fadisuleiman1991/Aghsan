export type PdfText = {
  str: string;
  transform: number[];
  width?: number;
  height?: number;
  hasEOL?: boolean;
};
// Page text is read column by column; visual headings and indentation are estimates.
export function pdfPageText(
  items: PdfText[],
  width: number,
  columns = 2,
  rtl = true,
  headingSize = 14,
) {
  const count = Math.max(1, Math.min(columns, 4)),
    order = Array.from({ length: count }, (_, i) => (rtl ? count - 1 - i : i));
  const result: string[] = [];
  for (const column of order) {
    const subset = items.filter(
      (item) =>
        item.str.trim() &&
        Math.min(
          count - 1,
          Math.max(0, Math.floor(item.transform[4] / (width / count))),
        ) === column,
    );
    const lines: { items: PdfText[]; y: number }[] = [];
    for (const item of subset) {
      const y = item.transform[5];
      let line = lines.findLast((l) => Math.abs(l.y - y) < 3);
      if (!line) {
        line = { items: [], y };
        lines.push(line);
      }
      line.items.push(item);
    }
    lines.sort((a, b) => b.y - a.y);
    const starts = lines.map((l) =>
      rtl
        ? Math.max(...l.items.map((i) => i.transform[4] + (i.width || 0)))
        : Math.min(...l.items.map((i) => i.transform[4])),
    );
    const edge = rtl ? Math.max(...starts) : Math.min(...starts);
    lines.forEach((line, index) => {
      const text = line.items
        .map((i) => i.str)
        .join(" ")
        .trim();
      if (/^\d+$/.test(text) && line.y < 40) return;
      const size = Math.max(
        ...line.items.map((i) => Math.abs(i.height || i.transform[3])),
      );
      const heading =
        headingSize > 0 && size >= headingSize - 0.5 && !/^[-•*]\s/.test(text);
      const delta = rtl ? edge - starts[index] : starts[index] - edge;
      const depth = Math.min(40, Math.max(0, Math.round(delta / 18)));
      result.push(
        " ".repeat(depth * 4) +
          text +
          (heading && !/[:：]$/.test(text) ? ":" : ""),
      );
    });
  }
  return result.join("\n");
}
