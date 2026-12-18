import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { getLocale } from "../../shared/i18n/locales";
import type { ExportSettings as Options } from "./export-data";

import type { Node, Tree } from "../../domain/trees/model";
import { children } from "../../domain/trees/model";
import { exportRows } from "./export-scope";
import { formatNode, imageUrl } from "./export-data";
import { openPrintWindow, printWhenImagesReady } from "../../infrastructure/browser/printing";

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
export function printTree(tree: Tree, o: Options, popup = openPrintWindow()) {
  if (!popup) throw Error(messages.allowPrintWindow);
  const nodeText = (n: Node, depth: number) => {
    const link = imageUrl(n.image, window.location.origin);
    let html = esc(
      formatNode(
        n,
        o.template,
        depth,
        window.location.origin,
        o.imageMode === "icon" && n.image ? "" : undefined,
      ),
    );
    if (o.imageMode === "link" && link)
      html = html.split(esc(link)).join('<a href="' + esc(link) + '">' + esc(link) + "</a>");
    if (o.imageMode === "icon" && link && /\{\{\s*image\s*\}\}/.test(o.template))
      html += '<img src="' + esc(link) + '" alt="' + esc(n.name) + '"/>';
    return html;
  };
  const toc = o.toc
    ? '<nav class="toc-section"><h1 class="toc-title">' +
      esc(o.contentsTitle || getLocale(o.language).contentsTitle) +
      '</h1><div class="toc-entries">' +
      exportRows(tree.nodes, o.orderedRows)
        .filter(({ node }) => node.kind === "category")
        .map(
          ({ node, depth }) =>
            '<div style="padding-inline-start:' +
            depth * 12 +
            'px"><a href="#node-' +
            esc(node.id) +
            '">' +
            esc(node.name) +
            "</a></div>",
        )
        .join("") +
      "</div></nav>"
    : "";
  let firstContentHeading = true;
  function render(parent: string | null, depth: number): string {
    const siblings = children(tree.nodes, parent);
    let html = "";
    let list = false;
    for (const n of siblings) {
      if (n.kind === "category") {
        if (list) {
          html += "</ul>";
          list = false;
        }
        const level = Math.min(depth + 1, 6);
        html +=
          "<h" +
          level +
          (firstContentHeading ? ' class="first-content-heading"' : "") +
          ' id="node-' +
          esc(n.id) +
          '">' +
          nodeText(n, depth) +
          "</h" +
          level +
          ">";
        firstContentHeading = false;
        html += render(n.id, depth + 1);
      } else {
        if (!list) {
          html += "<ul>";
          list = true;
        }
        html += "<li>" + nodeText(n, depth) + render(n.id, depth + 1) + "</li>";
      }
    }
    return html + (list ? "</ul>" : "");
  }
  const orderedMarkup = () =>
    exportRows(tree.nodes, true)
      .map(({ node, depth }) => {
        const offset = ' style="margin-inline-start:' + Math.min(depth, 20) * 12 + 'px"';
        if (node.kind !== "category")
          return "<ul" + offset + "><li>" + nodeText(node, depth) + "</li></ul>";
        const level = Math.min(depth + 1, 6);
        const classname = firstContentHeading ? ' class="first-content-heading"' : "";
        firstContentHeading = false;
        return (
          "<h" +
          level +
          offset +
          classname +
          ' id="node-' +
          esc(node.id) +
          '">' +
          nodeText(node, depth) +
          "</h" +
          level +
          ">"
        );
      })
      .join("");
  popup.document.write(
    `<!doctype html><html lang="${esc(o.documentLanguage || o.language || "ar")}" dir="${o.rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(tree.name)}</title><style>@page{size:A4;margin:${o.compact ? "12.7mm" : "25.4mm"};${o.pageNumbers ? "@bottom-center{content:counter(page)}" : ""}}body{font-family:"${esc(o.font)}",sans-serif;font-size:${o.size}pt;color:${esc(o.color)};line-height:1.4}main{column-count:${o.pageColumns};column-gap:6.35mm}h1,h2,h3,h4,h5,h6{break-after:avoid;margin:12px 0 6px;font-size:${o.size + 2}pt}li{margin:0}ul{padding-inline-start:18px;margin:0}img{width:48px;height:48px;object-fit:contain;vertical-align:middle}nav{break-after:page}a{color:inherit}main{white-space:pre-wrap}.toc-entries{column-count:${o.pageColumns};column-gap:6.35mm}.toc-section a{text-decoration:none}.toc-title,.first-content-heading{margin-top:0!important}h1{font-size:${o.size * 1.67}pt}h2{font-size:${o.size * 1.5}pt}h3{font-size:${o.size * 1.33}pt}h4{font-size:${o.size * 1.17}pt}h5{font-size:${o.size * 1.08}pt}h6{font-size:${o.size}pt}h1,h2,h3,h4,h5,h6{color:${esc(o.headingColor || dataColors.wordHeading)}}h3,h6{color:${esc(o.headingColor || dataColors.wordHeadingDeep)}}</style></head><body>${toc}<main>${o.orderedRows ? orderedMarkup() : render(null, 0)}</main></body></html>`,
  );
  printWhenImagesReady(popup);
}
