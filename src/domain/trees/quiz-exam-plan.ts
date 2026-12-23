import {
  cleanExamSettings,
  validExamSettings,
  type ExamSettings,
} from "../../shared/preferences/quiz-exam-history";
import { messages } from "../../shared/i18n/translations";
import { flatten, type Node } from "./model";
import { examPossible, sampleExam, type ExamQuestion } from "./quiz-exam";

export type ExamPlan = ExamSettings;

export function normalizeExamPlan(input: unknown): ExamPlan | undefined {
  if (input == null) return undefined;
  const settings = input as ExamPlan;
  if (!validExamSettings(settings, 100_000)) throw Error(messages.quizExamPlanInvalid);
  // 3.5.30 stored manual quotas. Keep its count and passing mark, not the quotas.
  return cleanExamSettings(settings);
}

type Branch = { own: ExamQuestion[]; children: Branch[]; available: number };
type Bucket = { count: number; pool: ExamQuestion[] };

function examBranches(nodes: readonly Node[], pool: readonly ExamQuestion[]) {
  const root: Branch = { own: [], children: [], available: 0 };
  const ordered = [root];
  const nearest = new Map<string, Branch>();
  const byQuestion = new Map(pool.map((question) => [question.node.id, question]));
  for (const { node } of flatten(nodes as Node[])) {
    const parent = nearest.get(node.parentId ?? "") ?? root;
    let branch = parent;
    if (node.kind === "category" && !node.shortcutTo) {
      branch = { own: [], children: [], available: 0 };
      parent.children.push(branch);
      ordered.push(branch);
    }
    nearest.set(node.id, branch);
    const question = byQuestion.get(node.id);
    if (question) branch.own.push(question);
  }
  for (let i = ordered.length - 1; i >= 0; i--) {
    const branch = ordered[i];
    branch.available = branch.children.reduce((sum, child) => sum + child.available, branch.own.length);
  }
  return root;
}

/** Largest remainders give whole-question allocations that add up at every level. */
function proportionalBuckets(root: Branch, count: number): Bucket[] {
  const stack = [{ branch: root, count }];
  const buckets: Bucket[] = [];
  while (stack.length) {
    const { branch, count } = stack.pop()!;
    const slots = [
      { child: undefined, size: branch.own.length },
      ...branch.children.map((child) => ({ child, size: child.available })),
    ].flatMap(({ child, size }) => {
      if (!size) return [];
      const quota = count * size;
      return [{ child, count: Math.floor(quota / branch.available), rest: quota % branch.available }];
    });
    let missing = count - slots.reduce((sum, slot) => sum + slot.count, 0);
    for (const slot of slots.sort((a, b) => b.rest - a.rest)) {
      if (missing > 0) {
        slot.count++;
        missing--;
      }
      if (!slot.count) continue;
      if (slot.child) stack.push({ branch: slot.child, count: slot.count });
      else buckets.push({ count: slot.count, pool: branch.own });
    }
  }
  return buckets;
}

function allocate(nodes: readonly Node[], pool: readonly ExamQuestion[], plan: ExamPlan) {
  if (!validExamSettings(plan, pool.length)) return;
  const root = examBranches(nodes, pool);
  if (root.available < plan.count) return;
  return proportionalBuckets(root, plan.count);
}

function maximum(groups: Bucket[]) {
  return groups.flatMap(({ count, pool }) =>
    pool.slice().sort((a, b) => b.quiz.points - a.quiz.points).slice(0, count));
}

export function analyzeExamPlan(nodes: readonly Node[], pool: readonly ExamQuestion[], plan: ExamPlan) {
  const groups = allocate(nodes, pool, plan);
  if (!groups) return { valid: false, maxPoints: 0 };
  const maxPoints = plan.totalPoints ?? examPossible(maximum(groups));
  return { valid: plan.minimumPoints === undefined || plan.minimumPoints <= maxPoints, maxPoints };
}

export function drawPlannedExam(
  nodes: readonly Node[],
  pool: readonly ExamQuestion[],
  plan: ExamPlan,
  random: () => number = Math.random,
): ExamQuestion[] {
  const groups = allocate(nodes, pool, plan);
  if (!groups) return [];
  let drawn = groups.flatMap(({ count, pool }) =>
    sampleExam(pool, { count, minimumPercent: 0 }, random));
  if (plan.minimumPoints !== undefined && examPossible(drawn, plan) < plan.minimumPoints) {
    // Keep proportional quotas even when a higher-weight sample is needed.
    drawn = maximum(groups);
    if (examPossible(drawn, plan) < plan.minimumPoints) return [];
  }
  return sampleExam(drawn, { count: drawn.length, minimumPercent: 0 }, random);
}
