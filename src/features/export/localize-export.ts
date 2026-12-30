import { libraryName } from "../../domain/library/localized-library-name";
import { findTranslation } from "../../domain/trees/manual-data-translations";
import { translatedTreeText } from "../../domain/trees/translated-tree-text";
import { localizedPropertyValues, localizedPropertyValue } from "../../domain/properties/localized-tree-properties";
import { propertyValues,duplicatePropertyValueIndices } from "../../domain/properties/multiple-property-values";
import { hasPropertyOptions, isFreeTextPropertyValue } from "../../domain/properties/property-types";
import { definitionEntries } from "../../domain/properties/tree-properties";
import type { Property, Tree } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import type { Language } from "../../shared/i18n/locales";

export type ExportLanguage = {
  code: string;
  direction: "ltr" | "rtl";
  base: Language;
  dictionary?: Readonly<Record<string, string>>;
  messages?: Readonly<Record<string, string>>;
};

function distinctLabels(values: string[], translate: (text: string) => string) {
  const localized = values.map(translate);
  return new Set(localized).size === values.length ? localized : values;
}

function bounded(value: string, original: string, max: number) {
  return value.length <= max ? value : original;
}

/** A file-specific projection; never mutates the tree, preferences or app language. */
export function localizeExport(tree: Tree, locale: ExportLanguage, structured = false): Tree {
  const schema = tree.propertyDefinitions || [];
  const definitions = new Map(
    definitionEntries(schema).map(({ definition }) => [definition.id, definition]),
  );
  // Legacy expressions can reference property names and option values as literals.
  const keepSchema =
    structured && [...definitions.values()].some((d) => d.defaultMode === "expression");
  const names = new Map<string, string>();
  const optionValues = new Map<string, Map<string, string>>();
  // Different canonical source values may share a translated caption. Export
  // their source identities for that field rather than collapse distinct data
  // or make a translated file fail uniqueness validation when re-imported.
  const retainMultipleSource=new Set<string>();
  const projectedOptions=new Map<string,string[]>();
  for(const definition of definitions.values()){
    const translated=keepSchema?definition.options:distinctLabels(definition.options,value=>
      bounded(findTranslation(definition.dataTranslations,value,locale.code)||value,value,200));
    projectedOptions.set(definition.id,translated);
  }
  function prospectiveValues(node:Tree["nodes"][number],p:Property,d:PropertyDefinition){
    const labels=localizedPropertyValues(node,p,locale.code,d.type,locale.dictionary,d);
    const options=projectedOptions.get(d.id)??d.options;
    return propertyValues(p).map((source,index)=>{
      const option=d.options.indexOf(source);
      return d.type==="date"||d.type==="file"||d.type==="link"?source:
        hasPropertyOptions(d.type)&&option>=0?options[option]:
        keepSchema&&d.defaultMode?source:bounded(labels[index]??source,source,10000);
    });
  }
  if([...definitions.values()].some(d=>d.multiple))for(const node of tree.nodes){
    const visit=(props:Property[])=>props.forEach(p=>{
      const d=definitions.get(p.id);
      if(d?.multiple&&!retainMultipleSource.has(d.id)&&p.values!==undefined){
        const values=prospectiveValues(node,p,d), options=projectedOptions.get(d.id)??d.options;
        if(duplicatePropertyValueIndices(values,{type:d.type,options}).length)retainMultipleSource.add(d.id);
      }
      visit(p.children);
    });
    visit(node.props);
  }
  const definitionsFor = (level: PropertyDefinition[]): PropertyDefinition[] => {
    const labels = keepSchema
      ? level.map((d) => d.name)
      : distinctLabels(
          level.map((d) => d.name),
          (name) => {
            const field = level.find((d) => d.name === name)!;
            return bounded(
              findTranslation(field.dataTranslations, name, locale.code) || name,
              name,
              200,
            );
          },
        );
    return level.map((definition, index) => {
      const text = (value: string) =>
        findTranslation(definition.dataTranslations, value, locale.code) || value;
      const options = retainMultipleSource.has(definition.id)?definition.options:projectedOptions.get(definition.id)??definition.options;
      const values = new Map(definition.options.map((value, i) => [value, options[i]]));
      const old = definition.defaultValue;
      const defaultValue =
        !keepSchema && !retainMultipleSource.has(definition.id) && old && definition.defaultMode === "constant"
          ? hasPropertyOptions(definition.type) && values.has(old)
            ? values.get(old) || old
            : isFreeTextPropertyValue(definition,old)
              ? bounded(text(old), old, 10000)
              : old
          : old;
      names.set(definition.id, labels[index]);
      optionValues.set(definition.id, values);
      return {
        ...definition,
        name: labels[index],
        options,
        defaultValue,
        children: definitionsFor(definition.children),
      };
    });
  };
  const propertyDefinitions = definitionsFor(schema);

  return {
    ...tree,
    name: libraryName(tree, locale.code),
    propertyDefinitions: tree.propertyDefinitions ? propertyDefinitions : undefined,
    nodes: tree.nodes.map((node) => {
      const text = (value: string, max: number) =>
        bounded(translatedTreeText(node, value, locale.code, locale.dictionary), value, max);
      const properties = (items: Property[]): Property[] =>
        items.map((property) => {
          const definition = definitions.get(property.id);
          const sourceValues=property.values!==undefined?propertyValues(property):[property.value];
          const localized=property.values!==undefined
            ? localizedPropertyValues(node,property,locale.code,definition?.type,locale.dictionary,definition)
            : [localizedPropertyValue(node,property,locale.code,definition?.type,locale.dictionary,definition)];
          const values=sourceValues.map((source,index)=>
            retainMultipleSource.has(property.id)?source:
            definition?.type === "date" || definition?.type === "file" || definition?.type === "link" ? source :
            hasPropertyOptions(definition?.type) && optionValues.get(property.id)?.has(source)
              ? optionValues.get(property.id)?.get(source) || source
              : keepSchema && definition?.defaultMode
                ? source
                : bounded(localized[index]??source,source,10000),
          );
          const value=values[0]??"";
          return {
            ...property,
            name: names.get(property.id) || property.name,
            value,
            ...(property.values!==undefined?{values}:{}),
            children: properties(property.children),
          };
        });
      const quiz = node.quiz;
      return {
        ...node,
        name: text(node.name, 200),
        description: text(node.description, 20000),
        props: properties(node.props),
        ...(quiz
          ? {
              quiz: {
                ...quiz,
                prompt: text(quiz.prompt, 4000),
                choices: quiz.choices.map((choice) => text(choice, 500)),
                correct: quiz.kind === "value" ? text(quiz.correct, 500) : quiz.correct,
                correctExplanation: text(quiz.correctExplanation, 4000),
                wrongExplanation: text(quiz.wrongExplanation, 4000),
              },
            }
          : {}),
      };
    }),
  };
}
