import { messages as m } from "../../shared/i18n/translations";
import type { PropertyDefinition } from "../properties/tree-properties";
import type { ExampleTranslate } from "./example-translations";
import { exampleTranslations } from "./example-translations";
import type { Node } from "./model";
import type { RelationType } from "./node-relations";
import { taskStates } from "./tasks";

export type ExampleValueType = "mixed" | "text" | "number";
export type TreeExampleOptions = {
  nodes: number;
  depth: number;
  properties: number;
  relations: number;
  shortcuts: number;
  valueType: ExampleValueType;
};

export const exampleLimits = { nodes: 1000, depth: 12, properties: 20 } as const;
export const defaultExampleOptions: TreeExampleOptions = {
  nodes: 20,
  depth: 3,
  properties: 3,
  relations: 4,
  shortcuts: 2,
  valueType: "mixed",
};

function boundedCount(value: number, min: number, max: number) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value))) : min;
}

export function normalizeExampleOptions(input: TreeExampleOptions): TreeExampleOptions {
  const nodes = boundedCount(input.nodes, 1, exampleLimits.nodes);
  const depth = boundedCount(input.depth, 1, Math.min(exampleLimits.depth, nodes));
  return {
    nodes,
    depth,
    properties: boundedCount(input.properties, 0, exampleLimits.properties),
    relations: boundedCount(input.relations, 0, depth > 1 ? nodes - 1 : 0),
    shortcuts: boundedCount(input.shortcuts, 0, nodes - depth),
    valueType:
      input.valueType === "text" || input.valueType === "number" ? input.valueType : "mixed",
  };
}

function buildProperties(options: TreeExampleOptions, t: ExampleTranslate) {
  const mixedTypes = ["text", "number", "select"] as const;
  const labels = [m.sampleValueAvailable, m.sampleValuePlanned, m.sampleValueReview];
  return Array.from({ length: options.properties }, (_, index): PropertyDefinition => {
    const type =
      options.valueType === "mixed" ? mixedTypes[index % mixedTypes.length] : options.valueType;
    const copy = exampleTranslations(t);
    return {
      id: "sample-field-" + index,
      name: copy.text(m.samplePropertyName, index + 1),
      type,
      ...(type === "text" ? { translatable: true } : {}),
      options: type === "select" ? labels.map((label) => copy.text(label)) : [],
      children: [],
      dataTranslations: copy.rows(),
    };
  });
}

function exampleProperty(
  definition: PropertyDefinition,
  index: number,
  field: number,
  t: ExampleTranslate,
) {
  const offset = index + field;
  const copy = exampleTranslations(t);
  const value =
    definition.type === "number"
      ? String(((offset * 13) % 97) + 1)
      : definition.type === "select"
        ? definition.options[offset % definition.options.length]
        : copy.text(m.sampleTextValue, offset + 1);
  const rows = copy.rows();
  return {
    id: definition.id,
    name: definition.name,
    value,
    children: [],
    ...(rows[0] ? { translations: rows[0].values } : {}),
  };
}

function buildRelationTypes(count: number, t: ExampleTranslate): RelationType[] {
  return [m.sampleRelationContains, m.sampleRelationStage, m.sampleRelationTopic]
    .slice(0, count)
    .map((key, index) => {
      const copy = exampleTranslations(t);
      const label = copy.text(key);
      return {
        id: "sample-relation-" + index,
        label,
        localizedName: { source: label, variants: copy.rows()[0]?.values ?? {} },
      };
    });
}

export function configurableTreeExample(
  template: readonly Node[],
  requested: TreeExampleOptions,
  kind: string,
  t: ExampleTranslate,
) {
  const options = normalizeExampleOptions(requested);
  const propertyDefinitions = buildProperties(options, t);
  const relationTypes = buildRelationTypes(options.relations, t);
  const examples = template.filter((node) => node.kind === "item");
  const originalCount = options.nodes - options.shortcuts;
  const branches = options.depth - 1;
  const nodes: Node[] = [];
  const siblingOrders = new Map<string | null, number>();
  let related = 0;
  let items = 0;
  for (let index = 0; index < options.nodes; index++) {
    // A chain guarantees the requested depth; later leaves fill all its levels.
    const parentIndex = index < options.depth ? index - 1 : branches ? index % branches : -1;
    const parentId = nodes[parentIndex]?.id ?? null;
    const order = siblingOrders.get(parentId) ?? 0;
    siblingOrders.set(parentId, order + 1);
    const branch = index < branches;
    const shortcutTarget =
      index >= originalCount
        ? nodes[branches + ((index - originalCount) % (originalCount - branches))]
        : undefined;
    const sample = !branch && !shortcutTarget ? examples[items % examples.length] : undefined;
    const copy = exampleTranslations(t);
    const name = copy.text(
      branch
        ? m.sampleBranchName
        : shortcutTarget
          ? m.sampleShortcutName
          : kind === "quiz"
            ? m.quizExampleQuestionName
            : kind === "tasks"
              ? m.sampleTaskName
              : m.sampleItemName,
      index + 1,
    );
    const copyRows = copy.rows();
    const status = kind === "tasks" && sample ? taskStates[items % taskStates.length] : undefined;
    const relation =
      parentId && related < options.relations
        ? relationTypes[related++ % relationTypes.length]
        : undefined;
    nodes.push({
      id: crypto.randomUUID(),
      parentId,
      order,
      kind: branch ? "category" : "item",
      name,
      color: sample?.color ?? template[0].color,
      image: sample?.image ?? "",
      description: sample?.description ?? "",
      props: shortcutTarget
        ? []
        : propertyDefinitions.map((definition, field) =>
            exampleProperty(definition, index, field, t),
          ),
      dataTranslations: [
        ...copyRows,
        ...(sample?.dataTranslations ?? []).filter(
          ({ source }) => source !== sample?.name && !copyRows.some((row) => row.source === source),
        ),
      ],
      ...(relation ? { relationTypeId: relation.id } : {}),
      ...(shortcutTarget ? { shortcutTo: shortcutTarget.id } : {}),
      ...(sample?.quiz ? { quiz: sample.quiz } : {}),
      ...(status ? { status, done: status === "done" } : {}),
    });
    if (sample) items++;
  }
  return { nodes, propertyDefinitions, ...(relationTypes.length ? { relationTypes } : {}) };
}
