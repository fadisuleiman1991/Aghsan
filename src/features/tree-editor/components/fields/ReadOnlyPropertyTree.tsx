"use client";
import type { CSSProperties, ReactNode } from "react";
import { Box, ChevronLeft, Folder } from "lucide-react";
import { outlineIndentStep } from "../../hooks/useViewFormatting";

/** A value-bearing property remains an item even when it contains subproperties. */
export type PropertyOutlineNode = {
  id: string;
  kind: "category" | "item" | "heading";
  label: string;
  value?: ReactNode;
  multiline?: boolean;
  children: PropertyOutlineNode[];
};

export default function ReadOnlyPropertyTree({
  roots,
  spacing,
}: {
  roots: PropertyOutlineNode[];
  spacing?: string;
}) {
  const step = outlineIndentStep(spacing);
  function branch(node: PropertyOutlineNode, depth: number) {
    const expandable = node.children.length > 0;
    const attributes = {
      ...(node.kind !== "item"
        ? { "data-full-property-group": node.id }
        : { "data-full-property-key": node.id }),
      "data-property-outline-depth": depth,
      "data-property-outline-kind": node.kind,
    };
    const empty = node.value == null || (typeof node.value === "string" && !node.value.trim());
    const rowProps = {
      className: "outline-row property-outline-row",
      style: { "--ui-node-indent": 4 + Math.min(depth, 30) * step + "px",
        "--ui-property-outline-depth": Math.min(depth, 30) } as CSSProperties,
      "data-property-outline-value": node.kind === "item" || undefined,
      "data-property-outline-multiline": node.kind === "item" && node.multiline && !empty || undefined,
    };
    const Content = expandable ? "span" : "div";
    const Value = expandable ? "span" : "div";
    const row = <>
      <span className="disclosure" aria-hidden="true">
        {expandable ? <ChevronLeft size={15} /> : <span />}
      </span>
      <span className="kind-icon" aria-hidden="true">
        {node.kind === "category" ? <Folder size={18} /> : <Box size={17} />}
      </span>
      <Content className="property-outline-content">
        <span className="node-name"><bdi>{node.label}</bdi></span>
        {node.kind === "item" && <Value className="property-outline-value">
          {typeof node.value === "string" || node.value == null
            ? <bdi>{empty ? "—" : node.value}</bdi> : node.value}
        </Value>}
      </Content>
    </>;
    return expandable ? (
      <details key={node.id} open {...attributes}>
        <summary {...rowProps}>{row}</summary>
        {node.children.map(child => branch(child, depth + 1))}
      </details>
    ) : (
      <div key={node.id} {...attributes} {...rowProps}>{row}</div>
    );
  }
  return <div className="full-node-property-groups" onClick={event => event.stopPropagation()}>
    {roots.map(root => branch(root, 0))}
  </div>;
}
