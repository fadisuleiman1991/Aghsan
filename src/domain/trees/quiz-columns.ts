import { messages } from "../../shared/i18n/translations";
import type { Node } from "./model";
import { hasQuizOptions, quizChoiceIndices, type QuizKind, type QuizScore } from "./quiz";

export const quizColumnLabels = {
  quizPrompt: messages.quizPrompt,
  quizPoints: messages.quizPoints,
  quizGrade: messages.quizGrade,
  quizPassMinimum: messages.quizPassMinimum,
  quizKind: messages.quizKind,
  quizOptions: messages.quizOptions,
  quizYourAnswer: messages.quizYourAnswer,
  quizCorrect: messages.quizCorrect,
  quizCorrectExplanation: messages.quizCorrectExplanation,
  quizWrongExplanation: messages.quizWrongExplanation,
} as const;
export type QuizColumn = keyof typeof quizColumnLabels;
export const quizColumns = Object.keys(quizColumnLabels) as QuizColumn[];
export function isQuizColumn(key: string): key is QuizColumn {
  return Object.hasOwn(quizColumnLabels, key);
}

export const quizAnswerColumns: ReadonlySet<string> = new Set([
  "quizOptions",
  "quizYourAnswer",
  "quizCorrect",
  "quizCorrectExplanation",
  "quizWrongExplanation",
] satisfies QuizColumn[]);

type Translate = (message: string) => string;

export function quizKindLabel(kind: QuizKind, t: Translate) {
  return t(
    kind === "singleChoice"
      ? messages.quizSingleChoice
      : kind === "choice"
        ? messages.quizChoice
        : messages.quizValue,
  );
}
/** Preserve individual option boundaries for views that display them as a list. */
export function quizOptionValues(node: Node, displayText: Translate = (source) => source): string[] {
  const quiz = node.kind === "item" ? node.quiz : undefined;
  return quiz && hasQuizOptions(quiz.kind)
    ? quiz.choices.filter((choice) => choice.trim()).map(displayText)
    : [];
}
export function quizColumnValue(
  node: Node,
  key: QuizColumn,
  score: QuizScore | undefined,
  answer: string | undefined,
  t: Translate,
  minimum?: number,
  displayText: Translate = (source) => source,
): string {
  const quiz = node.kind === "item" ? node.quiz : undefined;
  if (key === "quizPoints")
    return quiz ? String(quiz.points) : score?.questions ? String(score.possible) : "";
  if (key === "quizPassMinimum")
    return node.kind === "category" ? String(minimum ?? node.quizPassMinimum ?? "") : "";
  if (key === "quizGrade") return score?.questions ? String(score.score) : "";
  if (!quiz) return "";
  const displayAnswer = (value: string | undefined, correct = false) =>
    hasQuizOptions(quiz.kind)
      ? quizChoiceIndices(quiz, value)
          .map((index) => displayText(quiz.choices[index]))
          .join(" · ")
      : correct
        ? displayText(value ?? "")
        : (value ?? "");
  switch (key) {
    case "quizKind":
      return quizKindLabel(quiz.kind, t);
    case "quizPrompt":
      return displayText(quiz.prompt);
    case "quizOptions":
      return quizOptionValues(node, displayText).join(" · ");
    case "quizCorrect":
      return displayAnswer(quiz.correct, true);
    case "quizYourAnswer":
      return displayAnswer(answer);
    case "quizCorrectExplanation":
      return displayText(quiz.correctExplanation);
    case "quizWrongExplanation":
      return displayText(quiz.wrongExplanation);
  }
}
