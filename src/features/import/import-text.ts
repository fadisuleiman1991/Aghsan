import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import type { Node, Property } from "../../domain/trees/model";
import { validateNodes } from "../../domain/trees/model";
import { parseTemplate, normalizeImage } from "./import-mapping";
export function textToNodes(
  text: string,
  options: { template?: string; indent?: number; origin?: string } = {},
): Node[] {
  const lines = text
    .replace(/\r/g, "")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      const heading = line.trim().match(/^(#{1,9})\s+(.+)$/);
      const leading =
        line.match(/^\s*/)?.[0].replace(/\t/g, " ".repeat(options.indent || 4))
          .length || 0;
      const bullet = /^[-*•]\s+/.test(line.trim());
      const clean = (heading ? heading[2] : line.trim()).replace(
        /^[-*•]\s+/,
        "",
      );
      return {
        indent: heading ? heading[1].length - 1 : leading,
        heading: !!heading,
        bullet,
        text: clean,
      };
    });
  const nodes: Node[] = [],
    stack: { id: string; indent: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    while (stack.length && stack.at(-1)!.indent >= line.indent) stack.pop();
    const hasChildren = !!lines[i + 1] && lines[i + 1].indent > line.indent;
    const category =
      line.heading ||
      (!line.bullet && (/[:：]$/.test(line.text) || hasChildren));
    const full = (
      category ? line.text.replace(/[:：]$/, "") : line.text
    ).trim();
    if (!full) continue;
    const fields = parseTemplate(full, options.template || "{{name}}");
    const name = fields.name || full;
    const props: Property[] = Object.entries(fields)
      .filter(([key]) => key.startsWith("p:"))
      .map(([key, value]) => ({
        id: key.slice(2),
        name: key.slice(2),
        value: value.slice(0, 10000),
        children: [],
      }));
    if (fields.props)
      for (const part of fields.props.split(/،\s*|;\s*/)) {
        const split = part.indexOf(":");
        if (split > 0)
          props.push({
            id: crypto.randomUUID(),
            name: part.slice(0, split).trim().slice(0, 200),
            value: part
              .slice(split + 1)
              .trim()
              .slice(0, 10000),
            children: [],
          });
      }
    const segments = name.match(/[\s\S]{1,19000}/g) || [];
    const id = crypto.randomUUID();
    for (let j = 0; j < segments.length; j++) {
      const content = segments[j],
        node: Node = {
          id: j === 0 ? id : crypto.randomUUID(),
          parentId: stack.at(-1)?.id || null,
          kind: category ? "category" : "item",
          name: content.length > 200 ? content.slice(0, 197) + "…" : content,
          color: /^#[0-9a-f]{6}$/i.test(fields.color || "")
            ? fields.color
            : dataColors.node,
          image: normalizeImage(
            fields.image || "",
            options.origin || "https://example.invalid",
          ),
          description: (
            fields.description || (content.length > 200 ? content : "")
          ).slice(0, 20000),
          props,
          order: nodes.length,
        };
      nodes.push(node);
    }
    stack.push({ id, indent: line.indent });
  }
  if (!nodes.length) throw Error(messages.noImportableText);
  return validateNodes(nodes);
}
