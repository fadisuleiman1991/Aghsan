import { populatedPropertyValues } from "./multiple-property-values";
import { messages } from "../../shared/i18n/translations";
import type { Node, Property } from "../trees/model";
import { defaultNodeLevels, levelIdFor, type NodeLevel } from "../trees/node-levels";
import type { PropertyDefinition } from "./tree-properties";

type LevelNode = Pick<Node, "kind" | "levelId" | "shortcutTo">;
export function propertyApplies(definition: PropertyDefinition | undefined, node: LevelNode) {
  return (
    !node.shortcutTo && (!definition?.levelIds || definition.levelIds.includes(levelIdFor(node)))
  );
}

export function applicableDefinitions(
  definitions: PropertyDefinition[],
  nodes: readonly LevelNode[],
): PropertyDefinition[] {
  return definitions.flatMap((definition) => {
    const eligible = nodes.filter((node) => propertyApplies(definition, node));
    return eligible.length
      ? [{ ...definition, children: applicableDefinitions(definition.children, eligible) }]
      : [];
  });
}

export function visibleProperties(
  values: Property[],
  definitions: ReadonlyMap<string, PropertyDefinition>,
  node: LevelNode,
): Property[] {
  return values
    .filter((property) => propertyApplies(definitions.get(property.id), node))
    .map((property) =>
      property.children.length
        ? { ...property, children: visibleProperties(property.children, definitions, node) }
        : property,
    );
}

export function validatePropertyLevels(
  definitions: PropertyDefinition[],
  levels: readonly NodeLevel[] = defaultNodeLevels,
) {
  const valid = new Set(levels.map(({ id }) => id));
  function visit(defs: PropertyDefinition[], parentIds: ReadonlySet<string>) {
    for (const def of defs) {
      if (def.levelIds?.some((id) => !parentIds.has(id)))
        throw Error(messages.invalidPropertyLevels);
      visit(def.children, def.levelIds ? new Set(def.levelIds) : parentIds);
    }
  }
  visit(definitions, valid);
}

type RequiredField = { id: string; label: string };
export function missingRequiredProperties(
  node: Node,
  definitions: PropertyDefinition[],
): RequiredField[] {
  const missing: RequiredField[] = [];
  function visit(defs: PropertyDefinition[], values: Property[], prefix = "") {
    for (const def of defs) {
      if (!propertyApplies(def, node)) continue;
      const value = values.find((p) => p.id === def.id);
      const label = prefix ? prefix + " / " + def.name : def.name;
      if (def.required && !populatedPropertyValues(value).length) missing.push({ id: def.id, label });
      visit(def.children, value?.children ?? [], label);
    }
  }
  visit(definitions, node.props);
  return missing;
}

/** Existing incomplete nodes are grandfathered when a schema is adopted. A
 * new node, changing level or clearing a required value cannot create a gap. */
export function validateRequiredPropertyChanges(
  nodes: Node[],
  previous: Node[],
  defs: PropertyDefinition[],
) {
  if (
    !defs.some(function required(def): boolean {
      return !!def.required || def.children.some(required);
    })
  )
    return;
  const before = new Map(previous.map((node) => [node.id, node]));
  for (const node of nodes) {
    // A structural placeholder has no user data until it becomes a regular row.
    if (node.temporaryLevel) continue;
    const prior = before.get(node.id);
    const missing = missingRequiredProperties(node, defs);
    if (!missing.length) continue;
    if (!prior || prior.temporaryLevel || levelIdFor(node) !== levelIdFor(prior))
      throw Error(messages.requiredPropertiesMissing);
    const preexisting = new Set(missingRequiredProperties(prior, defs).map(({ id }) => id));
    if (missing.some(({ id }) => !preexisting.has(id)))
      throw Error(messages.requiredPropertiesMissing);
  }
}
