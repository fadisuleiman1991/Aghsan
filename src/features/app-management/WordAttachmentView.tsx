"use client";
import { createElement, useEffect, useState, type ReactNode } from "react";

// Mammoth translates document relationships to HTML. Treat that HTML as
// untrusted: the detached template never loads resources, and only the
// elements and attributes we construct below reach the rendered page.
const supported = new Set(
  "h1 h2 h3 h4 h5 h6 p br hr ol ul li table thead tbody tr th td strong em b i u s del sub sup blockquote span div".split(
    " ",
  ),
);
const discard = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "template",
  "link",
  "input",
  "video",
  "audio",
]);
export function embeddedWordImage(value: string) {
  return (
    value.length <= 4_200_000 &&
    /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}
export function renderWordAttachment(html: string): ReactNode[] {
  const template = document.createElement("template");
  template.innerHTML = html;
  let budget = 22000;
  function walk(node: ChildNode, key: number, depth: number): ReactNode {
    if (--budget < 0 || depth > 50) return null;
    if (node.nodeType === 3) return node.textContent;
    if (node.nodeType !== 1) return null;
    const element = node as Element,
      tag = element.localName;
    if (discard.has(tag)) return null;
    if (tag === "img") {
      const src = element.getAttribute("src") || "";
      return embeddedWordImage(src)
        ? createElement("img", {
            key,
            src,
            alt: element.getAttribute("alt")?.slice(0, 300) || "",
            loading: "lazy",
          })
        : null;
    }
    const childNodes = Array.from(element.childNodes, (child, i) => walk(child, i, depth + 1));
    if (!supported.has(tag)) return createElement("span", { key }, childNodes);
    const props: Record<string, string | number> = { key };
    const dir = element.getAttribute("dir");
    if (dir === "ltr" || dir === "rtl") props.dir = dir;
    else if (tag === "p" || /^h[1-6]$/.test(tag)) props.dir = "auto";
    if (tag === "td" || tag === "th") {
      for (const [attr, prop] of [
        ["rowspan", "rowSpan"],
        ["colspan", "colSpan"],
      ]) {
        const size = Number(element.getAttribute(attr));
        if (Number.isInteger(size) && size > 1 && size <= 100) props[prop] = size;
      }
    }
    if (tag === "br" || tag === "hr") return createElement(tag, props);
    return createElement(tag, props, childNodes);
  }
  return Array.from(template.content.childNodes, (child, i) => walk(child, i, 0));
}

export default function WordAttachmentView({ html, name }: { html: string; name: string }) {
  const [content, setContent] = useState<ReactNode[]>([]);
  useEffect(() => setContent(renderWordAttachment(html)), [html]);
  return (
    <article className="code-word-document" tabIndex={0} aria-label={name}>
      {content}
    </article>
  );
}
