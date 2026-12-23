"use client";
import { messages } from "../../../../shared/i18n/translations";
import type { Node, Property } from "../../../../domain/trees/model";
import { findTranslation } from "../../../../domain/trees/manual-data-translations";
import type { PropertyDefinition, PropertyType } from "../../../../domain/properties/tree-properties";
import { localizedPropertyValue } from "../../../../domain/properties/localized-tree-properties";
import { usePreferences } from "../../../preferences/preferences";

export default function PropertyList({
  node,
  value = node.props,
  types,
  definitions,
}: {
  node: Node;
  value?: Property[];
  types: ReadonlyMap<string, PropertyType>;
  definitions: ReadonlyMap<string, PropertyDefinition>;
}) {
  const { t: $tr, activeLanguage, dataDictionary } = usePreferences();
  return (
    <dl className="properties">
      {value.map((p) => {
        const def = definitions.get(p.id);
        return (
          <div key={p.id}>
            <div className="prop-pair">
              <dt>
                <bdi>
                  {(def && findTranslation(def.dataTranslations, def.name, activeLanguage)) ||
                    p.name ||
                    $tr(messages.property2)}
                </bdi>
              </dt>
              {def?.type !== "heading" && <dd>
                <bdi>
                  {localizedPropertyValue(
                    node,
                    p,
                    activeLanguage,
                    types.get(p.id),
                    dataDictionary,
                    def,
                  ) || "—"}
                </bdi>
              </dd>}
            </div>
            {p.children.length > 0 && (
              <PropertyList
                node={node}
                value={p.children}
                types={types}
                definitions={definitions}
              />
            )}
          </div>
        );
      })}
    </dl>
  );
}
