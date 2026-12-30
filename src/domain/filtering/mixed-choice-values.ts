import { propertyApplies } from "../properties/property-applicability";
import { findNodeProperty, localizedPropertyValues } from "../properties/localized-tree-properties";
import { duplicatePropertyValueIndices, propertyValues } from "../properties/multiple-property-values";
import type { PropertyDefinition } from "../properties/tree-properties";
import { findTranslation } from "../trees/manual-data-translations";
import type { Node } from "../trees/model";

export type ObservedFreeChoice = {
  /** Exact persisted identity: never substitute the translated caption. */
  value: string;
  label: string;
  searchLabels: readonly string[];
};

/** Choices entered as free text, from the entire authorized tree rather than
 * the currently filtered projection. The configured options stay separate. */
export function observedFreeChoices(
  nodes: readonly Node[],
  definition: PropertyDefinition,
  language: string,
  dictionary?: Readonly<Record<string, string>>,
): ObservedFreeChoice[] {
  if(definition.type!=="selectText")return [];
  const configured=new Set(definition.options);
  const observed=new Map<string,Set<string>>();
  for(const node of nodes){
    if(!propertyApplies(definition,node))continue;
    const p=findNodeProperty(node.props,definition.id);
    if(!p)continue;
    const values=definition.multiple?propertyValues(p):[p.value];
    if(!values.some(value=>value!==""&&!configured.has(value)))continue;
    const localized=localizedPropertyValues(node,p,language,definition.type,dictionary,definition);
    const duplicates=new Set(definition.multiple?duplicatePropertyValueIndices(values,definition):[]);
    for(const [index,value] of values.entries()){
      if(!value||configured.has(value)||duplicates.has(index))continue;
      let captions=observed.get(value);
      if(!captions){captions=new Set();observed.set(value,captions);}
      captions.add(localized[index]||value);
    }
  }
  const fixedLabels=new Set(definition.options.map(value=>findTranslation(definition.dataTranslations,value,language)||value));
  const rows=[...observed].map(([value,captions])=>({value,label:[...captions][0]??value,searchLabels:[...captions]}));
  const captions=new Map<string,number>();
  for(const row of rows)captions.set(row.label,(captions.get(row.label)??0)+1);
  for(const row of rows){
    if((fixedLabels.has(row.label)||(captions.get(row.label)??0)>1)&&row.label!==row.value)
      row.label+=" ("+row.value+")";
  }
  const collator=new Intl.Collator(language||undefined,{numeric:true,sensitivity:"base"});
  return rows.sort((a,b)=>collator.compare(a.label,b.label)||
    (a.value<b.value?-1:a.value>b.value?1:0));
}
