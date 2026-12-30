"use client";
import RichTextValue from "../../../../shared/ui/RichTextValue";
import {fieldRichText} from "../field-rich-text";
import {LinkPropertyValues} from "./LinkPropertyInput";
import {FilePropertyValue} from "./FilePropertyInput";
import { messages } from "../../../../shared/i18n/translations";
import type { Node, Property } from "../../../../domain/trees/model";
import { findTranslation } from "../../../../domain/trees/manual-data-translations";
import type { PropertyDefinition, PropertyType } from "../../../../domain/properties/tree-properties";
import { propertyValues } from "../../../../domain/properties/multiple-property-values";
import { localizedPropertyValue, localizedPropertyValues } from "../../../../domain/properties/localized-tree-properties";
import { SystemIconValue, useSystemNodeContext } from "../../../app-management/SystemNodeContext";
import { interfaceIconProperty } from "../../../app-management/interface-condition-keys";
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
  const system = useSystemNodeContext();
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
                {system?.showIconProperty && p.id === interfaceIconProperty
                  ? <SystemIconValue node={node} value={p.value || "—"} />
                  : def?.type === "link" ? <LinkPropertyValues values={propertyValues(p)}/> : def?.multiple && propertyValues(p).length ? <span className="multiple-property-display">{def.type==="file"?propertyValues(p).map((value,i)=><FilePropertyValue key={i} label={def.name} value={value}/>):localizedPropertyValues(node,p,activeLanguage,types.get(p.id),dataDictionary,def).map((value,i)=><bdi key={i}><RichTextValue text={value||"—"} doc={fieldRichText(node,"p:"+p.id,value)}/></bdi>)}</span>
                  : def?.type === "file" ? <FilePropertyValue label={def.name} value={p.value}/> : <bdi>
                  {(()=>{const text=localizedPropertyValue(node,p,activeLanguage,types.get(p.id),dataDictionary,def)||"—";return <RichTextValue text={text} doc={fieldRichText(node,"p:"+p.id,text)}/>;})()}
                </bdi>}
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
