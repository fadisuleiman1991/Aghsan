import {withPropertyValues} from "../properties/multiple-property-values";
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
import { normalizeRichText, type RichText } from "./rich-text";

export type BulkEdits = {
  name?: string;
  namePattern?: string;
  description?: string;
  descriptionRichText?: RichText;
  color?: string;
  kind?: Node["kind"];
  levelId?: string;
  image?: string;
  status?: string;
  metaVisibility?: string;
  metaType?: string;
  quiz?: Partial<Quiz>;
  quizPassMinimum?: number | null;
  properties?: ReadonlyMap<string, string|string[]>;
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
        if(Array.isArray(edit)&&!def.multiple)throw Error(messages.invalidMultiplePropertyValues);
        const property:Property={...prior,id:def.id,name:def.name,value:typeof edit==="string"?edit:prior?.value??"",children,
          ...(typeof edit==="string"&&def.defaultMode==="childrenSum"?{manualValue:edit}:{})};
        next.set(def.id,def.multiple&&edit!==undefined?withPropertyValues(property,Array.isArray(edit)?edit:edit?[edit]:[]):property);
      }
    }
    return [...next.values()];
  }

  const nodes = validateNodes(
    tree.nodes.map((node) => {
      if (!selected.has(node.id)) return node;
      if (meta && node.id.startsWith("shared:")) throw Error(messages.collabSharedLibraryRow);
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
          // Library trees must remain leaves; ordinary item nodes may have
          // item children. Validate every parent/child edge only after all
          // selected representations have been patched by this map.
          (edits.kind === "item" && (node.quizPassMinimum != null || (meta && populated.has(node.id)))) ||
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
      }
      if (edits.description !== undefined) {
        updated.description = edits.description;
        // An enabled description field replaces text and formatting together.
        // An omitted field leaves both unchanged, even for mixed selections.
        updated.descriptionRichText = normalizeRichText(edits.descriptionRichText, edits.description);
      }
      if (edits.image !== undefined) updated.image = edits.image;
      if (!meta && stage && updated.kind === "item") Object.assign(updated, assignTaskStage(updated, stage));
      if (!meta && edits.quiz && updated.kind === "item") {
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
      if (!meta && edits.quizPassMinimum !== undefined && updated.kind === "category")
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
