import { canonicalListName } from "../trees/unique-list-name";
import type { Node } from "../trees/model";
import type { Language } from "../../shared/i18n/locales";

export const semanticLimits = {
  items: 12, textChars: 200, categories: 48, segmentChars: 80, existingDepth: 6,
  newDepth: 2, requestBytes: 32_000, providerBytes: 24_000, outputTokens: 2_048,
  responseBytes: 64_000,
} as const;
export type SemanticText = { title: string; description: string };
export type SemanticClassificationInput = {
  consent: true; language: Language; treeId?: string;
  items: SemanticText[]; categories: string[][];
};
export type SemanticPath = string[] | null;
export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function exactFields(value: Record<string, unknown>, fields: readonly string[]) {
  return Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key));
}

// Only the opted-in metadata is eligible for transmission. Strip common
// credential patterns and links even if someone pasted them into a title.
export function semanticText(value: string, maximum: number = semanticLimits.textChars) {
  return value
    .replace(/(?:https?:\/\/|www\.|mailto:)[^\s<>"']+/giu, " ")
    .replace(/\b(?:sk-[a-zA-Z0-9_-]{12,}|eyJ[a-zA-Z0-9_-]{20,}(?:\.[a-zA-Z0-9_-]+){1,2}|Bearer\s+\S+)/giu, " ")
    .replace(/\b(?:api[_ -]?key|password|token|secret|resourcekey)\s*[:=]\s*[^\s,;]+/giu, " ")
    .replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/gu, " ").trim()
    .slice(0, maximum);
}
function segment(value: unknown): value is string {
  return typeof value === "string" && value === value.trim() && value.length > 0 &&
    value.length <= semanticLimits.segmentChars && value !== "." && value !== ".." &&
    /[\p{L}\p{N}]/u.test(value) && !/[\/\\<>\p{Cc}\p{Cf}]/u.test(value) &&
    !/(?:https?:|www\.|mailto:|\bsk-[a-zA-Z0-9_-]{12,}|\bBearer\s+|\b(?:password|token|secret|api[_ -]?key)\s*[:=])/iu.test(value);
}
export function validSemanticPath(value: unknown, maximum: number = semanticLimits.existingDepth + semanticLimits.newDepth): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.length <= maximum && value.every(segment);
}
function pathKey(path: readonly string[]) { return JSON.stringify(path.map(canonicalListName)); }

/** Only category paths (labels), never node IDs, descriptions, property values,
 * URLs, files or sibling content. Relative to the selected insertion point.
 * Skip ambiguous paths and shortcut/malformed branches. */
function comparisonTerms(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").split(" ").filter(word=>word.length>=2);
}
export function semanticCategoryPaths(nodes: readonly Node[] = [], scope: string | null = null, evidence: string = ""): string[][] {
  const index = new Map(nodes.map(node => [node.id, node]));
  if (scope && (index.get(scope)?.kind !== "category" || index.get(scope)?.shortcutTo)) return [];
  const counts = new Map<string, number>();
  for (const n of nodes) {
    const key = JSON.stringify([n.parentId, canonicalListName(n.name)]);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const ranked: {path:string[]; score:number; order:number}[] = [], seen = new Set<string>();
  const terms=new Set(comparisonTerms(evidence));
  for (const node of nodes) {
    let candidate: Node | undefined = node;
    const visited = new Set<string>(), path: string[] = [];
    let valid = false;
    while (candidate) {
      if (candidate.id === scope) { valid = true; break; }
      if (candidate.kind !== "category" || candidate.shortcutTo || candidate.metaArchived || visited.has(candidate.id) ||
        (counts.get(JSON.stringify([candidate.parentId, canonicalListName(candidate.name)])) ?? 0) !== 1 ||
        path.length >= semanticLimits.existingDepth || !segment(candidate.name)) break;
      visited.add(candidate.id);
      path.unshift(candidate.name);
      if (candidate.parentId === null) { valid = scope === null; break; }
      candidate = index.get(candidate.parentId);
    }
    if (!valid || !path.length || seen.has(pathKey(path))) continue;
    seen.add(pathKey(path));
    const ownLabels=[node.name,...(node.dataTranslations??[]).filter(t=>canonicalListName(t.source)===canonicalListName(node.name)).flatMap(t=>Object.values(t.values))];
    const score=2*new Set(ownLabels.flatMap(comparisonTerms).filter(w=>terms.has(w))).size+
      new Set(path.slice(0,-1).flatMap(comparisonTerms).filter(w=>terms.has(w))).size;
    ranked.push({path,score,order:ranked.length});
  }
  const paths=ranked.sort((a,b)=>b.score-a.score||a.path.length-b.path.length||a.order-b.order).slice(0,semanticLimits.categories).map(row=>row.path);
  // Multibyte labels and JSON escaping count against the provider body limit.
  // Keep the candidate segment of the request under a strict byte ceiling.
  while (new TextEncoder().encode(JSON.stringify(paths)).length > 8_000) paths.pop();
  return paths;
}
export function semanticInput(value: unknown): SemanticClassificationInput | null {
  if (!isRecord(value) || !exactFields(value, value.treeId === undefined ?
    ["consent", "language", "items", "categories"] :
    ["consent", "language", "items", "categories", "treeId"])) return null;
  if (value.consent !== true || !["ar", "en", "de"].includes(value.language as string)) return null;
  if (value.treeId !== undefined && (typeof value.treeId !== "string" || !/^[a-zA-Z0-9:_-]{1,200}$/.test(value.treeId))) return null;
  if (!Array.isArray(value.items) || !value.items.length || value.items.length > semanticLimits.items ||
    !Array.isArray(value.categories) || value.categories.length > semanticLimits.categories ||
    (!value.treeId && value.categories.length)) return null;
  const items: SemanticText[] = [];
  for (const row of value.items) {
    if (!isRecord(row) || !exactFields(row, ["title", "description"]) ||
      typeof row.title !== "string" || typeof row.description !== "string" ||
      row.title.length > semanticLimits.textChars || row.description.length > semanticLimits.textChars) return null;
    items.push({ title: semanticText(row.title), description: semanticText(row.description) });
  }
  if (!items.some(row => row.title || row.description)) return null;
  const categories: string[][] = [], seen = new Set<string>();
  for (const path of value.categories) {
    if (!validSemanticPath(path, semanticLimits.existingDepth) || seen.has(pathKey(path))) return null;
    seen.add(pathKey(path));
    categories.push(path);
  }
  const input = {
    consent: true as const, language: value.language as Language,
    ...(value.treeId ? { treeId: value.treeId } : {}), items, categories,
  };
  return new TextEncoder().encode(JSON.stringify({ items, categories })).length <= 16_000 ? input : null;
}

/** All output rows are indexed, complete, shape-checked and limited to
 * local category indexes or at most two new safe labels. No tree mutations. */
export function semanticResult(value: unknown, input: SemanticClassificationInput): SemanticPath[] {
  if (!isRecord(value) || !exactFields(value, ["classifications"]) ||
    !Array.isArray(value.classifications) || value.classifications.length !== input.items.length) throw Error("invalid classifications");
  const ordered: SemanticPath[] = [], seen = new Set<number>();
  for (const row of value.classifications) {
    if (!isRecord(row) || !exactFields(row, ["index", "category_index", "new_segments", "uncertain"]) ||
      typeof row.index !== "number" || !Number.isInteger(row.index) || row.index < 0 ||
      row.index >= input.items.length || seen.has(row.index) || typeof row.uncertain !== "boolean" ||
      !Array.isArray(row.new_segments) || row.new_segments.length > semanticLimits.newDepth ||
      !row.new_segments.every(segment) || (row.category_index !== null &&
        (typeof row.category_index !== "number" || !Number.isInteger(row.category_index) ||
          row.category_index < 0 || row.category_index >= input.categories.length))) throw Error("invalid classification row");
    seen.add(row.index);
    if (row.uncertain || (!input.items[row.index].title && !input.items[row.index].description)) {
      if (row.uncertain && (row.category_index !== null || row.new_segments.length)) throw Error("uncertain classification has path");
      ordered[row.index] = null;
      continue;
    }
    if (row.category_index === null && !row.new_segments.length) throw Error("empty classification");
    const path = [...(row.category_index === null ? [] : input.categories[row.category_index as number]), ...row.new_segments];
    if (!validSemanticPath(path) || new Set(path.map(canonicalListName)).size !== path.length) throw Error("invalid classification path");
    ordered[row.index] = path;
  }
  return ordered;
}
