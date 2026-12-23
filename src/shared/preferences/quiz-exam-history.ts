export type ExamSettings = { count: number; totalPoints?: number } & (
  | { minimumPercent: number; minimumPoints?: never }
  | { minimumPoints: number; minimumPercent?: never }
);
export type ExamDraft = {
  settings: ExamSettings;
  questionIds: string[];
  index: number;
  answers: [string, string][];
};
export type ExamRecord = {
  id: string;
  completedAt: number;
  settings: ExamSettings;
  score: number;
  possible: number;
  percent: number;
  passed: boolean;
  correct: number;
  incorrect: number;
};
export type ExamHistory = {
  passed: number;
  completed: number;
  settings?: ExamSettings;
  draft?: ExamDraft;
  records?: ExamRecord[];
};

export const emptyExamHistory: ExamHistory = { passed: 0, completed: 0 };

/** Legacy totals remain stored, but only reviewable attempts appear in the UI. */
export function visibleExamTotals(history: ExamHistory) {
  const records = history.records ?? [];
  return { passed: records.filter((record) => record.passed).length, completed: records.length };
}

export function validExamSettings(settings: ExamSettings, available: number) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return false;
  const { count, minimumPoints, minimumPercent, totalPoints } = settings;
  return (
    Number.isSafeInteger(count) &&
    count > 0 &&
    count <= available &&
    (totalPoints === undefined ||
      (Number.isFinite(totalPoints) && totalPoints > 0 && totalPoints <= Number.MAX_SAFE_INTEGER &&
        (minimumPoints === undefined || minimumPoints <= totalPoints))) &&
    (minimumPoints === undefined
      ? typeof minimumPercent === "number" &&
        Number.isFinite(minimumPercent) &&
        minimumPercent >= 0 &&
        minimumPercent <= 100
      : minimumPercent === undefined && Number.isFinite(minimumPoints) && minimumPoints >= 0)
  );
}

export function cleanExamSettings(settings: ExamSettings): ExamSettings {
  const common = {
    count: settings.count,
    ...(settings.totalPoints === undefined ? {} : { totalPoints: settings.totalPoints }),
  };
  return settings.minimumPoints === undefined
    ? { ...common, minimumPercent: settings.minimumPercent }
    : { ...common, minimumPoints: settings.minimumPoints };
}

export function validExamDraft(input: unknown): input is ExamDraft {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const { settings, questionIds, index, answers } = input as ExamDraft;
  if (
    !Array.isArray(questionIds) ||
    !validExamSettings(settings, questionIds.length) ||
    settings.count !== questionIds.length ||
    !Number.isSafeInteger(index) ||
    index < 0 ||
    index >= questionIds.length ||
    !Array.isArray(answers) ||
    answers.length > questionIds.length ||
    !questionIds.every((id) => typeof id === "string" && id.length > 0 && id.length <= 100)
  )
    return false;
  const ids = new Set(questionIds);
  const answered = new Set<string>();
  if (ids.size !== questionIds.length) return false;
  return answers.every((pair) => {
    if (!Array.isArray(pair) || pair.length !== 2) return false;
    const [id, answer] = pair;
    if (!ids.has(id) || answered.has(id) || typeof answer !== "string" || answer.length > 10_000)
      return false;
    answered.add(id);
    return true;
  });
}

export function cleanExamRecord(record: ExamRecord): ExamRecord {
  const { id, completedAt, settings, score, possible, percent, passed, correct, incorrect } =
    record;
  return {
    id,
    completedAt,
    settings: cleanExamSettings(settings),
    score,
    possible,
    percent,
    passed,
    correct,
    incorrect,
  };
}

function validExamRecord(input: unknown): input is ExamRecord {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const { id, completedAt, settings, score, possible, percent, passed, correct, incorrect } =
    input as ExamRecord;
  return (
    typeof id === "string" &&
    /^[a-zA-Z0-9_-]{1,100}$/.test(id) &&
    Number.isSafeInteger(completedAt) &&
    completedAt > 0 &&
    completedAt <= 8_640_000_000_000_000 &&
    validExamSettings(settings, Number.MAX_SAFE_INTEGER) &&
    Number.isFinite(possible) &&
    possible > 0 &&
    Number.isFinite(score) &&
    score >= 0 &&
    score <= possible &&
    percent === (score / possible) * 100 &&
    typeof passed === "boolean" &&
    Number.isSafeInteger(correct) &&
    correct >= 0 &&
    correct <= settings.count &&
    Number.isSafeInteger(incorrect) &&
    incorrect === settings.count - correct
  );
}

function validExamRecords(records: unknown, completed: number, passed: number) {
  if (!Array.isArray(records) || records.length > completed) return false;
  const ids = new Set<string>();
  let recordedPasses = 0;
  for (const record of records) {
    if (!validExamRecord(record) || ids.has(record.id)) return false;
    ids.add(record.id);
    if (record.passed) recordedPasses++;
  }
  return recordedPasses <= passed && records.length - recordedPasses <= completed - passed;
}

export function validExamHistory(input: unknown): input is ExamHistory {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const { passed, completed, settings, draft, records } = input as ExamHistory;
  return (
    Number.isSafeInteger(passed) &&
    passed >= 0 &&
    Number.isSafeInteger(completed) &&
    completed >= passed &&
    (settings === undefined || validExamSettings(settings, Number.MAX_SAFE_INTEGER)) &&
    (draft === undefined || validExamDraft(draft)) &&
    (records === undefined || validExamRecords(records, completed, passed))
  );
}
