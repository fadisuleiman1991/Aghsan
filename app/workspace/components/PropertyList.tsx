"use client";
import { messages } from "../../translations";
import type { Node, Property } from "../../lib/model";
import type { PropertyType } from "../../lib/tree-properties";
import { localizedPropertyValue } from "../../lib/localized-tree-properties";
import { usePreferences } from "../../preferences";

export default function PropertyList({
  node, value = node.props, types,
}: {
  node: Node;
  value?: Property[];
  types: ReadonlyMap<string, PropertyType>;
}) {
  const { t: $tr, language, dataDictionary } = usePreferences();
  return (
    <dl className="properties">
      {value.map((p) => (
        <div key={p.id}>
          <div className="prop-pair">
            <dt><bdi>{p.name || $tr(messages.property2)}</bdi></dt>
            <dd><bdi>{localizedPropertyValue(node, p, language, types.get(p.id), dataDictionary) || "—"}</bdi></dd>
          </div>
          {p.children.length > 0 && <PropertyList node={node} value={p.children} types={types} />}
        </div>
      ))}
    </dl>
  );
}
