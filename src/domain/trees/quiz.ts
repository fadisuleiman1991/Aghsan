import { messages } from "../../shared/i18n/translations";
import { supportedLanguages } from "../../shared/i18n/locales";
import { translatedTreeText } from "./translated-tree-text";
import type { Node } from "./model";

export const quizKinds = ["value", "singleChoice", "choice"] as const;
export type QuizKind = (typeof quizKinds)[number];
export const hasQuizOptions = (kind: QuizKind) => kind !== "value";

export type Quiz = {
  points: number;
  kind: QuizKind;
  prompt: string;
  choices: string[];
  correct: string;
  correctExplanation: string;
  wrongExplanation: string;
};

export const emptyQuiz: Quiz = {
  points: 1,
  kind: "value",
  prompt: "",
  choices: ["", ""],
  correct: "",
  correctExplanation: "",
  wrongExplanation: "",
};
export const maxChoices = 30;
export const maxAnswerLength = 500;

/** Choice selections keep the legacy singleton form; multiple choices are zero-based CSV. */
export function encodeChoiceSelection(indices: Iterable<number>): string {
  return [...new Set(indices)]
    .filter((index) => Number.isInteger(index) && index >= 0 && index < maxChoices)
    .sort((a, b) => a - b)
    .join(",");
}

/** Reject the entire selection if an entry cannot refer to an available choice. */
export function choiceSelectionIndices(
  selection: string | undefined,
  choices?: readonly string[],
): number[] {
  if (!selection || selection.length > maxAnswerLength) return [];
  const tokens = selection.split(",");
  if (tokens.length > maxChoices) return [];
  const result = new Set<number>();
  for (const token of tokens) {
    const value = token.trim();
    if (!/^\d+$/.test(value)) return [];
    const index = Number(value);
    if (!Number.isInteger(index) || index >= maxChoices || (choices && !choices[index]?.trim()))
      return [];
    result.add(index);
  }
  return [...result].sort((a, b) => a - b);
}

export function normalizeQuiz(input: unknown): Quiz {
  const q = input as Quiz;
  const validText = (value: unknown, max: number) =>
    typeof value === "string" && value.length <= max;
  if (
    !q ||
    !Number.isFinite(q.points) ||
    q.points < 0 ||
    q.points > 100000 ||
    !quizKinds.includes(q.kind) ||
    !validText(q.prompt, 4000) ||
    !validText(q.correct, maxAnswerLength) ||
    !validText(q.correctExplanation, 4000) ||
    !validText(q.wrongExplanation, 4000) ||
    !Array.isArray(q.choices) ||
    q.choices.length > maxChoices ||
    !q.choices.every((choice) => validText(choice, maxAnswerLength))
  ) {
    throw Error(messages.invalidQuiz);
  }
  const correct = q.correct.trim();
  const indices = hasQuizOptions(q.kind) ? choiceSelectionIndices(correct) : [];
  if (q.kind === "singleChoice" && correct && indices.length !== 1)
    throw Error(messages.invalidQuiz);
  return {
    points: q.points,
    kind: q.kind,
    prompt: q.prompt.trim(),
    choices: q.choices.map((choice) => choice.trim()),
    correct: hasQuizOptions(q.kind) ? encodeChoiceSelection(indices) || correct : correct,
    correctExplanation: q.correctExplanation,
    wrongExplanation: q.wrongExplanation,
  };
}

export function configuredQuiz(node: Node): Quiz | undefined {
  const q = node.kind === "item" ? node.quiz : undefined;
  if (!q?.prompt || !q.correct) return;
  if (
    hasQuizOptions(q.kind) &&
    (!quizChoiceIndices(q, q.correct).length ||
      q.choices.filter((choice) => choice.trim()).length < 2)
  )
    return;
  return q;
}

function comparableValue(value: string) {
  const text = value.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
  const digits = text
    .replace(/[٠-٩۰-۹]/g, (char) =>
      String(char.charCodeAt(0) - (char.charCodeAt(0) >= 0x6f0 ? 0x6f0 : 0x660)),
    )
    .replace(/[٫,]/g, ".");
  return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(digits) && Number.isFinite(Number(digits))
    ? Number(digits)
    : text;
}

export function quizChoiceIndices(q: Quiz, selection: string | undefined): number[] {
  const values = choiceSelectionIndices(selection, q.choices);
  return q.kind === "singleChoice" && values.length !== 1 ? [] : values;
}

export function scoreAnswer(q: Quiz, answer?: string): boolean | undefined {
  if (!answer?.trim()) return;
  if (hasQuizOptions(q.kind)) {
    const selected = quizChoiceIndices(q, answer);
    const correct = quizChoiceIndices(q, q.correct);
    if (!selected.length || !correct.length) return;
    return selected.length === correct.length && selected.every((index, i) => index === correct[i]);
  }
  return comparableValue(answer) === comparableValue(q.correct);
}

export function scoreNodeAnswer(
  node: Node,
  q: Quiz,
  answer?: string,
  answerDictionaries?: readonly Readonly<Record<string, string>>[],
): boolean | undefined {
  const canonical = scoreAnswer(q, answer);
  if (canonical !== false || q.kind !== "value" || answer === undefined) return canonical;
  const entered = comparableValue(answer);
  if (
    answerDictionaries?.some(
      (dict) => comparableValue(translatedTreeText(node, q.correct, "", dict)) === entered,
    )
  )
    return true;
  return supportedLanguages.some(
    (language) => comparableValue(translatedTreeText(node, q.correct, language)) === entered,
  );
}

export const maxQuizPassMinimum = 1_000_000_000;
export function normalizeQuizPassMinimum(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > maxQuizPassMinimum
  )
    throw Error(messages.quizInvalidMinimum);
  return value;
}

export function meetsQuizPassMinimum(score: number, minimum: number): boolean {
  // Equivalent decimal sums can differ by one rounding step in binary.
  return (
    score >= minimum ||
    minimum - score <= Math.max(Math.abs(minimum), Math.abs(score)) * Number.EPSILON * 8
  );
}

export type QuizScore = { score: number; possible: number; answered: number; questions: number };
const emptyScore = (): QuizScore => ({ score: 0, possible: 0, answered: 0, questions: 0 });
const add = (target: QuizScore, value: QuizScore) => {
  target.score += value.score;
  target.possible += value.possible;
  target.answered += value.answered;
  target.questions += value.questions;
};

/** Aggregate by tree topology, never by the order in which rows are rendered. */
export function quizResults(
  nodes: readonly Node[],
  answers: Record<string, string>,
  answerDictionaries?: readonly Readonly<Record<string, string>>[],
) {
  const scores = new Map<string, QuizScore>();
  const pending = new Map<string, number>();
  const inheritedMinimums = new Map<string, number>();
  const minimums = new Map<string, number>();
  let totalMinimum: number | undefined;
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const total = emptyScore();
  for (const n of nodes) {
    const q = configuredQuiz(n);
    const grade = q
      ? scoreNodeAnswer(
          n,
          q,
          Object.hasOwn(answers, n.id) ? answers[n.id] : undefined,
          answerDictionaries,
        )
      : undefined;
    const points = q?.points ?? 0;
    scores.set(n.id, {
      score: grade ? points : 0,
      possible: points,
      answered: grade !== undefined ? 1 : 0,
      questions: q ? 1 : 0,
    });
    if (n.parentId) pending.set(n.parentId, (pending.get(n.parentId) ?? 0) + 1);
  }
  const ready = nodes.filter((n) => !pending.get(n.id));
  for (let i = 0; i < ready.length; i++) {
    const n = ready[i],
      score = scores.get(n.id)!;
    const parent = n.parentId ? byId.get(n.parentId) : undefined;
    const minimum =
      n.kind === "category"
        ? (n.quizPassMinimum ?? inheritedMinimums.get(n.id))
        : inheritedMinimums.get(n.id);
    if (n.kind === "category" && minimum !== undefined) minimums.set(n.id, minimum);
    if (!parent) {
      add(total, score);
      if (minimum !== undefined) totalMinimum = (totalMinimum ?? 0) + minimum;
      continue;
    }
    // A configured category covers its entire subtree; do not count nested
    // passing scores again toward the overall minimum.
    if (minimum !== undefined)
      inheritedMinimums.set(parent.id, (inheritedMinimums.get(parent.id) ?? 0) + minimum);
    add(scores.get(parent.id)!, score);
    const count = (pending.get(parent.id) ?? 1) - 1;
    pending.set(parent.id, count);
    if (!count) ready.push(parent);
  }
  return { scores, total, minimums, totalMinimum };
}
