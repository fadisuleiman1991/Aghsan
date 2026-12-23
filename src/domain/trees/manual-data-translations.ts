import { propertyApplies } from "../properties/property-applicability";
import { messages } from "../../shared/i18n/translations";
import { isTextPropertyType } from "../properties/property-types";
import type { PropertyDefinition } from "../properties/tree-properties";
import type { Node, Property } from "./model";
import { hasQuizOptions } from "./quiz";
import type { TreeTextTranslation } from "./translated-tree-text";

export type TranslationField = {
  key: string;
  label: string;
  source: string;
  limit?: number;
  context?: string;
};
export type SchemaTranslationField = TranslationField & { definitionId: string };
export const isTranslatableText = (source: string) =>
  /\p{L}/u.test(source.trim()) && !/^(?:https?:\/\/|mailto:|www\.)\S+$/i.test(source.trim());

export function findTranslation(
  rows: TreeTextTranslation[] | undefined,
  source: string,
  language: string,
) {
  const values = rows?.find((row) => row.source === source.trim())?.values;
  return values && Object.hasOwn(values, language) ? values[language] || "" : "";
}
export function updateTranslation(
  rows: TreeTextTranslation[] | undefined,
  source: string,
  language: string,
  text: string,
) {
  source = source.trim();
  const previous = rows?.find((row) => row.source === source);
  const values = { ...previous?.values };
  if (text.trim()) values[language] = text.trim();
  else delete values[language];
  const next = (rows ?? []).filter((row) => row.source !== source);
  return Object.keys(values).length ? [...next, { source, values }] : next;
}
export function nodeTranslationValue(
  node: Node,
  source: string,
  language: string,
  dictionary?: Readonly<Record<string, string>>,
) {
  return (
    findTranslation(node.dataTranslations, source, language) ||
    (dictionary && Object.hasOwn(dictionary, source.trim()) ? dictionary[source.trim()] || "" : "")
  );
}
export function nodeTranslationFields(
  node: Node,
  definitions: PropertyDefinition[],
): TranslationField[] {
  const fields: TranslationField[] = [];
  const add = (key: string, label: string, source: string, limit = 10000) => {
    if (typeof source === "string" && isTranslatableText(source))
      fields.push({ key, label, source, limit });
  };
  add("name", messages.name, node.name, 200);
  add("description", messages.description, node.description, 20000);
  if (node.quiz) {
    add("quiz.prompt", messages.quizPrompt, node.quiz.prompt, 4000);
    if (hasQuizOptions(node.quiz.kind))
      node.quiz.choices.forEach((value, i) =>
        add("quiz.choice." + i, messages.quizOptions, value, 4000),
      );
    else add("quiz.correct", messages.quizCorrect, node.quiz.correct, 4000);
    add(
      "quiz.correctExplanation",
      messages.quizCorrectExplanation,
      node.quiz.correctExplanation,
      4000,
    );
    add("quiz.wrongExplanation", messages.quizWrongExplanation, node.quiz.wrongExplanation, 4000);
  }
  const visit = (props: Property[], defs: PropertyDefinition[], path = "") => {
    for (const def of defs) {
      if (!propertyApplies(def, node)) continue;
      const field = props.find((p) => p.id === def.id) ?? props.find((p) => p.name === def.name);
      const label = path ? path + " / " + def.name : def.name;
      if (!field) continue;
      if (isTextPropertyType(def.type) && !def.readOnly && def.defaultMode !== "expression")
        add("property." + def.id, label, field.value);
      if (def.children?.length) visit(field.children, def.children, label);
    }
  };
  visit(node.props || [], definitions);
  return fields;
}
export function updateNodeTranslation(
  node: Node,
  source: string,
  language: string,
  text: string,
  propertyId?: string,
): Node {
  // Consolidate older per-property translations into the new editor. Clearing a
  // value must not reveal a hidden legacy translation for the same property text.
  function visit(props: Property[]): Property[] {
    return props.map((property) => {
      const translations = { ...property.translations };
      if (property.id === propertyId && property.value.trim() === source.trim())
        delete translations[language];
      return {
        ...property,
        translations: Object.keys(translations).length ? translations : undefined,
        children: visit(property.children),
      };
    });
  }
  const dataTranslations = updateTranslation(node.dataTranslations, source, language, text);
  return { ...node, props: propertyId ? visit(node.props) : node.props, dataTranslations };
}
export function definitionTranslationFields(
  definitions: PropertyDefinition[],
  parent = "",
): SchemaTranslationField[] {
  return definitions.flatMap((definition) => {
    const prefix = parent ? parent + " / " + definition.name : definition.name;
    const field = (
      key: string,
      label: string,
      source: string,
      limit: number,
    ): SchemaTranslationField => ({
      key: definition.id + "." + key,
      definitionId: definition.id,
      label,
      source,
      limit,
    });
    const fields = [
      field("name", messages.name, definition.name, 200),
      ...definition.options.map((value, i) =>
        field("option." + i, messages.allowedValues, value, 200),
      ),
      ...(isTextPropertyType(definition.type) &&
      definition.defaultMode === "constant" &&
      definition.defaultValue
        ? [field("default", messages.defaultFill, definition.defaultValue, 10000)]
        : []),
    ].filter((f) => isTranslatableText(f.source));
    return [...fields, ...definitionTranslationFields(definition.children, prefix)];
  });
}
export function definitionTranslationValue(
  definitions: PropertyDefinition[],
  source: string,
  language: string,
): string {
  for (const definition of definitions) {
    const value =
      findTranslation(definition.dataTranslations, source, language) ||
      definitionTranslationValue(definition.children, source, language);
    if (value) return value;
  }
  return "";
}
export function updateDefinitionTranslation(
  definitions: PropertyDefinition[],
  field: SchemaTranslationField,
  language: string,
  value: string,
): PropertyDefinition[] {
  return definitions.map((d) =>
    d.id === field.definitionId
      ? {
          ...d,
          dataTranslations: updateTranslation(d.dataTranslations, field.source, language, value),
        }
      : d.children.length
        ? { ...d, children: updateDefinitionTranslation(d.children, field, language, value) }
        : d,
  );
}
