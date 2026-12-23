import { applicableDefinitions } from "../properties/property-applicability";
import { validateRankedTree } from "./node-levels";
import { isMetaTree } from "../meta/meta-tree";
import type { PropertyDefinition } from "../properties/tree-properties";
import { messages } from "../../shared/i18n/translations";
import { flatten, nodeIndex, validateNodes, type Node, type Property, type Tree } from "./model";
import {
  emptyQuiz,
  encodeChoiceSelection,
  hasQuizOptions,
  maxChoices,
  quizChoiceIndices,
  type Quiz,
} from "./quiz";
import { assignTaskStage, orderedTaskStages } from "./task-stages";

export type BulkEdits = {
  name?: string;
  namePattern?: string;
  description?: string;
  color?: string;
  kind?: Node["kind"];
  levelId?: string;
  image?: string;
  status?: string;
  metaVisibility?: string;
  metaType?: string;
  quiz?: Partial<Quiz>;
  quizPassMinimum?: number | null;
  properties?: ReadonlyMap<string, string>;
};

export function applyBulkEdits(
  tree: Tree,
  selected: ReadonlySet<string>,
  edits: BulkEdits,
  definitions: PropertyDefinition[],
  authenticatedAdmin = false,
) {
  const meta = isMetaTree(tree);
  const stage =
    edits.status === undefined
      ? undefined
      : orderedTaskStages(tree.taskStages).find((stage) => stage.id === edits.status);
  const populated = new Set(nodeIndex(tree.nodes).byParent.keys());
  const numbering =
    edits.namePattern === undefined
      ? undefined
      : new Map(
          flatten(tree.nodes)
            .filter(({ node }) => selected.has(node.id))
            .map(({ node }, i) => [node.id, i + 1]),
        );
  function patchProperties(
    props: Property[],
    defs: PropertyDefinition[],
    hasChildren: boolean,
  ): Property[] {
    const next = new Map(props.map((prop) => [prop.id, prop]));
    for (const def of defs) {
      const prior = next.get(def.id);
      if (def.type === "heading" && edits.properties?.has(def.id))
        throw Error(messages.propertyCategoryCannotHaveValue);
      const edit =
        def.readOnly || (def.defaultMode === "childrenSum" && hasChildren)
          ? undefined
          : edits.properties?.get(def.id);
      const children = def.children.length
        ? patchProperties(prior?.children ?? [], def.children, hasChildren)
        : [];
      if (edit !== undefined || children.length || prior) {
        next.set(def.id, {
          ...prior,
          id: def.id,
          name: def.name,
          value: edit ?? prior?.value ?? "",
          children,
          ...(edit !== undefined && def.defaultMode === "childrenSum" ? { manualValue: edit } : {}),
        });
      }
    }
    return [...next.values()];
  }

  const nodes = validateNodes(
    tree.nodes.map((node) => {
      if (!selected.has(node.id)) return node;
      const updated = {
        ...node,
        ...(edits.namePattern !== undefined
          ? {
              name: edits.namePattern.replace(/\{(name|n)\}/g, (_, field) =>
                field === "name" ? node.name : String(numbering!.get(node.id)),
              ),
            }
          : edits.name !== undefined
            ? { name: edits.name }
            : {}),
        ...(edits.color !== undefined ? { color: edits.color } : {}),
      };
      if (updated.name.trim() !== node.name) delete updated.temporaryLevel;
      if (edits.kind !== undefined && edits.kind !== node.kind) {
        if (
          (meta && (node.metaSource || /^(?:tree|folder):/.test(node.id))) ||
          (edits.kind === "item" && (node.quizPassMinimum != null || populated.has(node.id))) ||
          (edits.kind === "category" && node.quiz != null)
        )
          throw Error(messages.bulkRepresentationConflict);
        updated.kind = edits.kind;
      }
      if (!meta && edits.levelId !== undefined)
        updated.levelId = edits.levelId === updated.kind ? undefined : edits.levelId;
      if (meta) {
        if (updated.kind === "item") {
          if (edits.metaType !== undefined) updated.metaType = edits.metaType;
          if (
            edits.metaVisibility !== undefined &&
            (edits.metaVisibility !== "public" || authenticatedAdmin)
          )
            updated.metaVisibility = edits.metaVisibility;
        }
        return updated;
      }
      if (edits.description !== undefined) updated.description = edits.description;
      if (edits.image !== undefined) updated.image = edits.image;
      if (stage && updated.kind === "item") Object.assign(updated, assignTaskStage(updated, stage));
      if (edits.quiz && updated.kind === "item") {
        const prior = node.quiz ?? emptyQuiz;
        const quiz = { ...prior, ...edits.quiz };
        if (edits.quiz.correct !== undefined && hasQuizOptions(quiz.kind)) {
          const input = edits.quiz.correct.trim();
          const tokens = input ? input.split(",").map((token) => token.trim()) : [];
          if (tokens.some((token) => !/^[1-9]\d*$/.test(token) || Number(token) > maxChoices))
            throw Error(messages.invalidQuiz);
          quiz.correct = encodeChoiceSelection(tokens.map((token) => Number(token) - 1));
        } else if (edits.quiz.kind && hasQuizOptions(prior.kind) !== hasQuizOptions(quiz.kind))
          quiz.correct = "";
        if (
          (edits.quiz.correct !== undefined ||
            edits.quiz.choices !== undefined ||
            edits.quiz.kind !== undefined) &&
          hasQuizOptions(quiz.kind) &&
          quiz.correct &&
          !quizChoiceIndices(quiz, quiz.correct).length
        )
          throw Error(messages.invalidQuiz);
        updated.quiz = quiz;
      }
      if (edits.quizPassMinimum !== undefined && updated.kind === "category")
        updated.quizPassMinimum = edits.quizPassMinimum ?? undefined;
      if (edits.properties?.size)
        updated.props = patchProperties(
          node.props,
          applicableDefinitions(definitions, [updated]),
          populated.has(node.id),
        );
      return updated;
    }),
  );
  if (!meta) validateRankedTree(nodes, tree.nodeLevels);
  return nodes;
}
