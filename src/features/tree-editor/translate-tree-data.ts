"use client";
import { messages } from "../../shared/i18n/translations";
import { languagePackLimits, validateLanguagePackData } from "../../shared/i18n/language-packs";
import type { Node, Property } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { isFreeTextPropertyValue } from "../../domain/properties/property-types";
import { inferDefinitions } from "../../domain/properties/tree-properties";
import { supportedLanguages } from "../../shared/i18n/locales";
import {
  maxTreeTranslationEntries,
  maxTreeTranslationValueLength,
  type TreeTextVariants,
} from "../../domain/trees/translated-tree-text";
import { api } from "../../infrastructure/browser/workspace-api";

function textualSources(node: Node, definitions: PropertyDefinition[]): string[] {
  const sources = [node.name, node.description];
  if (node.quiz) {
    sources.push(
      node.quiz.prompt,
      ...node.quiz.choices,
      node.quiz.correctExplanation,
      node.quiz.wrongExplanation,
    );
    if (node.quiz.kind === "value") sources.push(node.quiz.correct);
  }
  function visit(props: Property[], defs: PropertyDefinition[]) {
    for (const property of props) {
      const field =
        defs.find((d) => d.id === property.id) ?? defs.find((d) => d.name === property.name);
      if (
        field &&
        isFreeTextPropertyValue(field,property.value) &&
        !field.readOnly &&
        field.defaultMode !== "expression"
      )
        sources.push(property.value);
      if (field?.children?.length) visit(property.children, field.children);
    }
  }
  visit(node.props, definitions);
  return [
    ...new Set(
      sources
        .map((source) => source.trim())
        .filter(
          (source) => /\p{L}/u.test(source) && !/^(?:https?:\/\/|mailto:|www\.)\S+$/i.test(source),
        ),
    ),
  ];
}

function splitText(source: string): string[] {
  // Keep passages together when possible and never split an emoji surrogate pair.
  const chunks: string[] = [];
  let rest = source;
  while (rest.length > 2400) {
    let end = rest.lastIndexOf("\n", 2400);
    if (end < 1200) end = rest.lastIndexOf(" ", 2400);
    if (end < 1200) end = 2400;
    if (/^[\uDC00-\uDFFF]$/.test(rest[end])) end--;
    chunks.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trimStart();
  }
  if (rest) chunks.push(rest);
  return chunks.filter(Boolean);
}

export async function translateTreeData(
  nodes: Node[],
  definitions: PropertyDefinition[] | undefined,
  treeId?: string,
): Promise<Node[]> {
  const schema = definitions ?? inferDefinitions(nodes);
  const selected = nodes.map((node) => {
    const existing = new Map(node.dataTranslations?.map((row) => [row.source, row.values]));
    const sources = textualSources(node, schema);
    if (sources.length > maxTreeTranslationEntries) throw Error(messages.treeTranslateTooLarge);
    return { existing, sources };
  });
  const pending = new Map<string, string[]>();
  for (const { existing, sources } of selected)
    for (const source of sources) {
      const current = existing.get(source);
      if (!pending.has(source) && !supportedLanguages.every((language) => current?.[language]))
        pending.set(source, splitText(source));
    }
  if (!pending.size) return nodes;
  const texts = [...new Set([...pending.values()].flat())];
  if (texts.length > 400 || texts.reduce((total, text) => total + text.length, 0) > 80000)
    throw Error(messages.treeTranslateTooLarge);

  const translated = new Map<string, TreeTextVariants>();
  let cursor = 0;
  while (cursor < texts.length) {
    const batch: string[] = [];
    let characters = 0;
    while (
      cursor < texts.length &&
      batch.length < 24 &&
      characters + texts[cursor].length <= 6000
    ) {
      const text = texts[cursor++];
      batch.push(text);
      characters += text.length;
    }
    const result = await api("/api/translate-tree", {
      ...(treeId ? { treeId } : {}),
      texts: batch,
    });
    if (!Array.isArray(result?.translations) || result.translations.length !== batch.length)
      throw Error(messages.treeTranslateFailed);
    for (let i = 0; i < batch.length; i++) {
      const raw = result.translations[i];
      const values: TreeTextVariants = {};
      for (const language of supportedLanguages) {
        const value: unknown = raw?.[language];
        if (
          typeof value !== "string" ||
          !value.trim() ||
          value.length > maxTreeTranslationValueLength
        )
          throw Error(messages.treeTranslateFailed);
        values[language] = value.trim();
      }
      translated.set(batch[i], values);
    }
  }
  const combined = new Map<string, TreeTextVariants>();
  for (const [source, chunks] of pending) {
    const values: TreeTextVariants = {};
    for (const language of supportedLanguages) {
      const joined = chunks.map((chunk) => translated.get(chunk)?.[language]).join("\n");
      if (joined.length > maxTreeTranslationValueLength) throw Error(messages.treeTranslateFailed);
      values[language] = joined;
    }
    combined.set(source, values);
  }
  return nodes.map((node, i) => {
    const { sources, existing } = selected[i];
    const dataTranslations = sources.flatMap((source) => {
      const fetched = combined.get(source),
        previous = existing.get(source);
      return fetched || previous ? [{ source, values: { ...fetched, ...previous } }] : [];
    });
    return dataTranslations.length ? { ...node, dataTranslations } : node;
  });
}

/** One extra locale is personal; the caller saves this dictionary to the account, not to the tree. */
export async function translatePrivateTreeDictionary(
  nodes: Node[],
  definitions: PropertyDefinition[] | undefined,
  target: string,
  treeId: string,
  previous: Readonly<Record<string, string>> = {},
): Promise<Record<string, string>> {
  const schema = definitions ?? inferDefinitions(nodes);
  const sources = [...new Set(nodes.flatMap((node) => textualSources(node, schema)))];
  const pending = sources.filter((source) => !Object.hasOwn(previous, source));
  if (!pending.length) return { ...previous };
  if (
    Object.keys(previous).length + pending.length > languagePackLimits.dataKeys ||
    pending.some((source) => source.length > languagePackLimits.textChars)
  )
    throw Error(messages.treeTranslateTooLarge);
  const parts = new Map(pending.map((source) => [source, splitText(source)]));
  const chunks = [...new Set([...parts.values()].flat())];
  if (chunks.length > 400 || chunks.reduce((total, chunk) => total + chunk.length, 0) > 80000)
    throw Error(messages.treeTranslateTooLarge);
  const result = new Map<string, string>();
  let cursor = 0;
  while (cursor < chunks.length) {
    const texts: string[] = [];
    let characters = 0;
    while (
      cursor < chunks.length &&
      texts.length < 24 &&
      characters + chunks[cursor].length <= 6000
    ) {
      const text = chunks[cursor++];
      texts.push(text);
      characters += text.length;
    }
    const response = await api("/api/translate-tree", { target, treeId, texts });
    if (!Array.isArray(response?.translations) || response.translations.length !== texts.length)
      throw Error(messages.treeTranslateFailed);
    for (let i = 0; i < texts.length; i++) {
      const value: unknown = response.translations[i]?.value;
      if (
        typeof value !== "string" ||
        !value.trim() ||
        value.length > maxTreeTranslationValueLength
      )
        throw Error(messages.treeTranslateFailed);
      result.set(texts[i], value.trim());
    }
  }
  const data = validateLanguagePackData({
    ...previous,
    ...Object.fromEntries(
      pending.map((source) => [
        source,
        parts
          .get(source)!
          .map((chunk) => result.get(chunk))
          .join("\n"),
      ]),
    ),
  });
  if (!data) throw Error(messages.treeTranslateTooLarge);
  return data;
}
