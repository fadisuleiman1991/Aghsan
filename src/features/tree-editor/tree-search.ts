import { librarySummaryKeys } from "../../domain/meta/library-tree-metadata";
import { compileFilter, type FilterRule, type FilterType } from "../../domain/filtering/filtering";
import { nodeIndex, type Node } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import {
  compileCapabilityFilter,
  isCapabilityColumn,
} from "../app-management/interface-capabilities";

type SearchContext = {
  cell: (node: Node, key: string) => string;
  propertyEntries: (node: Node, localized: boolean) => [string, string][];
  translate: (node: Node, source: string) => string;
  hasTaskStatus: boolean;
  meta: boolean;
  quiz: boolean;
};

/** Search raw text and what the user sees, but not hidden quiz answers. */
export function allNodeSearchValues(node: Node, context: SearchContext) {
  const { cell, propertyEntries, translate, hasTaskStatus, meta } = context;
  const quiz = context.quiz && node.kind === "item" ? node.quiz : undefined;
  const quizText = quiz
    ? [quiz.prompt, ...quiz.choices, quiz.correctExplanation, quiz.wrongExplanation]
    : [];
  return [
    node.name,
    node.description,
    cell(node, "name"),
    cell(node, "description"),
    cell(node, "kind"),
    ...(hasTaskStatus ? [cell(node, "status")] : []),
    ...(meta ? [cell(node, "metaVisibility"), cell(node, "metaType"), cell(node, "metaNodeCount"),...librarySummaryKeys.map(key=>cell(node,key))] : []),
    ...propertyEntries(node, false).flatMap(([key, value]) => [key, value]),
    ...propertyEntries(node, true).map(([, value]) => value),
    ...quizText.flatMap((source) => [source, translate(node, source)]),
  ];
}

export function searchValuesMatch(
  values: readonly string[],
  rule: FilterRule,
  test: (value: string) => boolean,
) {
  const hit = rule.operator === "empty" ? values.every(test) : values.some(test);
  return rule.exclude ? !hit : hit;
}

export function compileTreeColumnFilter(
  treeId: string | undefined,
  key: string,
  type: FilterType,
  rule: FilterRule,
  translations?: PropertyDefinition["dataTranslations"],
  options: readonly string[] = [],
) {
  if (treeId === "system-interface" && isCapabilityColumn(key))
    return compileCapabilityFilter(rule);
  // Saved Code Tree views may still contain the former free-text rules.
  if (
    treeId === "system-code" &&
    (key === "p:sys-file-role" || key === "p:sys-extension") &&
    type === "select" &&
    !Array.isArray(rule.values) &&
    rule.value &&
    rule.operator !== "empty" &&
    rule.operator !== "notEmpty"
  ) {
    const positive = compileFilter({ ...rule, exclude: false }, "text");
    const labels = new Map(translations?.map((row) => [row.source, Object.values(row.values)]));
    return {
      error: positive.error,
      test: (value: string) =>
        searchValuesMatch([value, ...(labels.get(value) ?? [])], rule, positive.test),
    };
  }
  return compileFilter(rule, type, options);
}

/** Keep the paths of matched rows for the outline and filtered exports. */
export function matchingAncestorIds(
  nodes: Node[],
  rows: readonly { node: Node }[],
  matches: (node: Node) => boolean,
) {
  const index = nodeIndex(nodes);
  const keep = new Set<string>();
  for (const { node } of rows) {
    if (!matches(node)) continue;
    let id: string | null = node.id;
    while (id && !keep.has(id)) {
      keep.add(id);
      id = index.byId.get(id)?.parentId || null;
    }
  }
  return keep;
}
