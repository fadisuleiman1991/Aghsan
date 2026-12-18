import { libraryName } from "../../domain/library/localized-library-name";
import { findTranslation } from "../../domain/trees/manual-data-translations";
import { translatedTreeText } from "../../domain/trees/translated-tree-text";
import { localizedPropertyValue } from "../../domain/properties/localized-tree-properties";
import { isTextPropertyType } from "../../domain/properties/property-types";
import { definitionColumns } from "../../domain/properties/tree-properties";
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
    definitionColumns(schema).map(({ definition }) => [definition.id, definition]),
  );
  // Legacy expressions can reference property names and option values as literals.
  const keepSchema =
    structured && [...definitions.values()].some((d) => d.defaultMode === "expression");
  const names = new Map<string, string>();
  const optionValues = new Map<string, Map<string, string>>();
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
      const options = keepSchema
        ? definition.options
        : distinctLabels(definition.options, (value) => bounded(text(value), value, 200));
      const values = new Map(definition.options.map((value, i) => [value, options[i]]));
      const old = definition.defaultValue;
      const defaultValue =
        !keepSchema && old && definition.defaultMode === "constant"
          ? definition.type === "select"
            ? values.get(old) || old
            : isTextPropertyType(definition.type)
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
          const value =
            definition?.type === "select"
              ? optionValues.get(property.id)?.get(property.value) || property.value
              : keepSchema && definition?.defaultMode
                ? property.value
                : bounded(
                    localizedPropertyValue(
                      node,
                      property,
                      locale.code,
                      definition?.type,
                      locale.dictionary,
                      definition,
                    ),
                    property.value,
                    10000,
                  );
          return {
            ...property,
            name: names.get(property.id) || property.name,
            value,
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
