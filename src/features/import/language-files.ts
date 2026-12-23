import { flatten, type Node } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import {
  definitionTranslationFields,
  nodeTranslationFields,
  updateDefinitionTranslation,
  updateNodeTranslation,
} from "../../domain/trees/manual-data-translations";
import type { NameVariants } from "../../domain/library/localized-library-name";
import { messages } from "../../shared/i18n/translations";

export type ImportLanguageFiles = {
  base: string;
  alternatives: [language: string, file: File][];
  manualAlternativeLanguage?: string;
};

export function planLanguageImport(
  files: Readonly<Record<string, File>>,
  requestedBase: string,
  manual?: { language: string; file: File; preferFile: boolean },
) {
  const sources = new Map<string, { file: File; manual: boolean }>(
    Object.entries(files).map(([code, file]) => [code, { file, manual: false }]),
  );
  if (manual && !(manual.preferFile && sources.has(manual.language))) {
    sources.set(manual.language, { file: manual.file, manual: true });
  }
  const base = sources.has(requestedBase)
    ? requestedBase
    : manual?.language ?? sources.keys().next().value ?? "";
  const source = sources.get(base);
  if (!source) return null;
  const alternatives: ImportLanguageFiles["alternatives"] = [];
  let manualAlternativeLanguage: string | undefined;
  for (const [code, entry] of sources) {
    if (code === base) continue;
    alternatives.push([code, entry.file]);
    if (entry.manual) manualAlternativeLanguage = code;
  }
  return {
    ...source,
    languages: { base, alternatives, ...(manualAlternativeLanguage ? { manualAlternativeLanguage } : {}) },
  };
}

type ImportPreview = {
  nodes: Node[];
  definitions: PropertyDefinition[];
};
type LanguagePreview = ImportPreview & { code: string };

export function mergeLanguagePreviews(base: ImportPreview, variants: LanguagePreview[]) {
  const rows = flatten(base.nodes);
  const ownFields = base.definitions.flatMap((definition) =>
    definitionTranslationFields([definition]),
  );
  const nodes = new Map(base.nodes.map((node) => [node.id, node]));
  let definitions = base.definitions;
  for (const variant of variants) {
    const next = flatten(variant.nodes);
    const baseIds = new Set(rows.map(({ node }) => node.id));
    const sharedIds = next.some(({ node }) => baseIds.has(node.id));
    if (
      rows.length !== next.length ||
      rows.some(
        ({ node, depth }, i) =>
          depth !== next[i].depth ||
          node.kind !== next[i].node.kind ||
          (sharedIds && node.id !== next[i].node.id),
      )
    )
      throw Error(messages.importLanguageStructureMismatch);

    const translatedSchema = new Map(
      definitionTranslationFields(variant.definitions).map((field) => [field.key, field]),
    );
    for (const field of ownFields) {
      const match = translatedSchema.get(field.key);
      if (match)
        definitions = updateDefinitionTranslation(definitions, field, variant.code, match.source);
    }
    for (const [i, { node }] of rows.entries()) {
      const translated = new Map(
        nodeTranslationFields(next[i].node, variant.definitions).map((field) => [field.key, field]),
      );
      let merged = nodes.get(node.id)!;
      const seen = new Set<string>();
      for (const field of nodeTranslationFields(node, base.definitions)) {
        const match = translated.get(field.key);
        const source = field.source.trim();
        if (!match || seen.has(source)) continue;
        seen.add(source);
        merged = updateNodeTranslation(merged, source, variant.code, match.source);
      }
      nodes.set(node.id, merged);
    }
  }
  return { nodes: [...nodes.values()], definitions };
}

export function importFileNameVariants(
  base: string,
  name: string,
  alternatives: ImportLanguageFiles["alternatives"],
): NameVariants {
  return Object.fromEntries([
    [base, name],
    ...alternatives.map(([code, file]) => [code, file.name.replace(/\.[^.]+$/, "")]),
  ]);
}
