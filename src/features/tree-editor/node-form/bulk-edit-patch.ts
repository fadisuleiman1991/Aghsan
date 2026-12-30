import type { BulkEdits } from "../../../domain/trees/bulk-edits";
import type { Node } from "../../../domain/trees/model";
import type { RichText } from "../../../domain/trees/rich-text";
import type { Quiz } from "../../../domain/trees/quiz";
import type { TaskStatus } from "../../../domain/trees/tasks";

export type BulkEditValues = Partial<Record<string, string>>;

interface BulkEditContext {
  values: BulkEditValues;
  descriptionRichText?: RichText;
  renamePattern: boolean;
  properties: ReadonlyMap<string, string|string[]>;
  isQuiz: boolean;
  meta: boolean;
  selectedItems: boolean;
  selectedCategories: boolean;
}

export function buildBulkEditPatch({
  values,
  descriptionRichText,
  renamePattern,
  properties,
  isQuiz,
  meta,
  selectedItems,
  selectedCategories,
}: BulkEditContext): BulkEdits {
  const quiz: Partial<Quiz> = {};
  if (isQuiz && !meta && selectedItems) {
    if (values.quizKind !== undefined) quiz.kind = values.quizKind as Quiz["kind"];
    if (values.points !== undefined) quiz.points = Number(values.points);
    if (values.choices !== undefined)
      quiz.choices = values.choices
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
    for (const key of ["prompt", "correct", "correctExplanation", "wrongExplanation"] as const)
      if (values[key] !== undefined) quiz[key] = values[key];
  }
  return {
    name: !renamePattern ? values.name : undefined,
    namePattern: renamePattern ? values.name : undefined,
    color: values.color,
    description: values.description,
    ...(values.description !== undefined ? {descriptionRichText} : {}),
    kind: values.kind as Node["kind"] | undefined,
    status: values.status as TaskStatus | undefined,
    metaVisibility: values.visibility,
    metaType: values.type,
    ...(Object.keys(quiz).length ? { quiz } : {}),
    ...(isQuiz && selectedCategories && values.passMinimum !== undefined
      ? { quizPassMinimum: values.passMinimum === "" ? null : Number(values.passMinimum) }
      : {}),
    properties,
  };
}
