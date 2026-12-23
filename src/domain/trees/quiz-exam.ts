import {
  validExamSettings,
  type ExamDraft,
  type ExamHistory,
  type ExamRecord,
  type ExamSettings,
} from "../../shared/preferences/quiz-exam-history";
import type { Node } from "./model";
import { configuredQuiz, meetsQuizPassMinimum, scoreNodeAnswer, type Quiz } from "./quiz";

export type ExamQuestion = { node: Node; quiz: Quiz };
export type ExamResult = Pick<
  ExamRecord,
  "score" | "possible" | "percent" | "passed" | "correct" | "incorrect"
>;

export function examPool(nodes: readonly Node[]): ExamQuestion[] {
  return nodes.flatMap((node) => {
    const quiz = !node.shortcutTo && configuredQuiz(node);
    return quiz ? [{ node, quiz }] : [];
  });
}

function totalPoints(questions: readonly ExamQuestion[]) {
  return questions.reduce((total, { quiz }) => total + quiz.points, 0);
}

export function examPossible(
  questions: readonly ExamQuestion[],
  settings?: Pick<ExamSettings, "totalPoints">,
): number {
  return settings?.totalPoints ?? (totalPoints(questions) || questions.length);
}

function topWeightedQuestions(pool: readonly ExamQuestion[], count: number) {
  return [...pool].sort((a, b) => b.quiz.points - a.quiz.points).slice(0, count);
}

export function maxExamPoints(pool: readonly ExamQuestion[], count: number): number {
  if (!Number.isSafeInteger(count) || count < 1 || count > pool.length) return 0;
  // Zero-weight batches must not earn fallback points when the bank uses weights.
  return totalPoints(topWeightedQuestions(pool, count)) || count;
}

export function restoreExamQuestions(pool: readonly ExamQuestion[], draft: ExamDraft) {
  const byId = new Map(pool.map((question) => [question.node.id, question]));
  const ordered = draft.questionIds.map((id) => byId.get(id));
  if (!ordered.every((question): question is ExamQuestion => question !== undefined)) return;
  if (
    draft.settings.minimumPoints !== undefined &&
    examPossible(ordered, draft.settings) < draft.settings.minimumPoints
  )
    return;
  return ordered;
}

/** Partial Fisher–Yates samples without replacement, even when the pool is large. */
export function sampleExam(
  pool: readonly ExamQuestion[],
  settings: ExamSettings,
  random: () => number = Math.random,
): ExamQuestion[] {
  if (!validExamSettings(settings, pool.length)) return [];
  if (
    settings.minimumPoints !== undefined &&
    settings.minimumPoints > (settings.totalPoints ?? maxExamPoints(pool, settings.count))
  )
    return [];
  const questions = [...pool];
  for (let i = 0; i < settings.count; i++) {
    const j = i + Math.floor(random() * (questions.length - i));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  const selected = questions.slice(0, settings.count);
  if (
    settings.minimumPoints === undefined ||
    settings.totalPoints !== undefined ||
    !totalPoints(pool) ||
    totalPoints(selected) >= settings.minimumPoints
  )
    return selected;
  // Retain random order within equal weights, making any drawn exam passable.
  return topWeightedQuestions(questions, settings.count);
}

export function gradeExam(
  questions: readonly ExamQuestion[],
  answers: ReadonlyMap<string, string>,
  settings: ExamSettings,
  dictionaries?: readonly Readonly<Record<string, string>>[],
): ExamResult | undefined {
  if (questions.length !== settings.count || !validExamSettings(settings, questions.length)) return;
  let points = 0;
  let possiblePoints = 0;
  let correctCount = 0;
  for (const { node, quiz } of questions) {
    const correct = scoreNodeAnswer(node, quiz, answers.get(node.id), dictionaries);
    if (correct === undefined) return;
    if (correct) {
      points += quiz.points;
      correctCount++;
    }
    possiblePoints += quiz.points;
  }
  const rawScore = possiblePoints > 0 ? points : correctCount;
  const rawPossible = possiblePoints > 0 ? possiblePoints : questions.length;
  const possible = settings.totalPoints ?? rawPossible;
  const score = settings.totalPoints === undefined ? rawScore : (rawScore / rawPossible) * possible;
  const percent = (score / possible) * 100;
  return {
    score,
    possible,
    percent,
    correct: correctCount,
    incorrect: questions.length - correctCount,
    passed:
      settings.minimumPoints === undefined
        ? meetsQuizPassMinimum(percent, settings.minimumPercent)
        : meetsQuizPassMinimum(score, settings.minimumPoints),
  };
}

export function recordCompletedExam(
  history: ExamHistory,
  settings: ExamSettings,
  result: ExamResult,
  metadata?: Pick<ExamRecord, "id" | "completedAt">,
): ExamHistory {
  if (
    history.completed === Number.MAX_SAFE_INTEGER ||
    (metadata && history.records?.some((record) => record.id === metadata.id))
  )
    return history;
  return {
    completed: history.completed + 1,
    passed: history.passed + (result.passed ? 1 : 0),
    settings,
    ...(metadata
      ? { records: [...(history.records ?? []), { ...metadata, ...result, settings }] }
      : history.records
        ? { records: history.records }
        : {}),
  };
}

export function removeExamRecord(history: ExamHistory, id: string): ExamHistory {
  const record = history.records?.find((entry) => entry.id === id);
  if (!record) return history;
  return {
    ...history,
    completed: history.completed - 1,
    passed: history.passed - (record.passed ? 1 : 0),
    records: history.records?.filter((entry) => entry.id !== id),
  };
}
