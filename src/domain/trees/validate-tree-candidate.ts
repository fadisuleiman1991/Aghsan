import { validateNodes, type Node } from "./model";
import { inferDefinitions, normalizeProperties, validateDefinitions, type PropertyDefinition } from "../properties/tree-properties";
import { validatePropertyLevels, validateRequiredPropertyChanges } from "../properties/property-applicability";
import { normalizeNodeLevels, validateRankedTree, type NodeLevel } from "./node-levels";
import { validateSiblingNames } from "./unique-node-path";
import { normalizeRelationTypes, validateNodeRelations, type RelationType } from "./node-relations";

export type TreeCandidateInput = {
  nodes: unknown;
  definitions?: unknown;
  nodeLevels?: unknown;
  relationTypes?: unknown;
  /** A validated, unchanged snapshot of the existing destination. Omit for new trees. */
  baseline?: Node[];
  priorDefinitions?: PropertyDefinition[];
  priorNodeLevels?: readonly NodeLevel[];
  priorRelationTypes?: readonly RelationType[];
};

/** Shared import preflight, editor and authoritative write validation. No writes
 * or reference authorization: the server separately checks media ownership. */
export function validateTreeCandidate(input: TreeCandidateInput) {
  const raw = validateNodes(input.nodes);
  validateSiblingNames(raw,input.baseline);
  const propertyDefinitions = input.definitions === undefined
    ? input.priorDefinitions ?? inferDefinitions(raw)
    : validateDefinitions(input.definitions, input.priorDefinitions);
  const nodeLevels = normalizeNodeLevels(input.nodeLevels,input.priorNodeLevels);
  const relationTypes = normalizeRelationTypes(input.relationTypes,input.priorRelationTypes);
  validatePropertyLevels(propertyDefinitions, nodeLevels);
  const nodes = normalizeProperties(raw, propertyDefinitions);
  validateRankedTree(nodes, nodeLevels);
  validateNodeRelations(nodes, relationTypes);
  validateRequiredPropertyChanges(nodes, input.baseline ?? [], propertyDefinitions);
  return {nodes, propertyDefinitions, nodeLevels, relationTypes};
}
