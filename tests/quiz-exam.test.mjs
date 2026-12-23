import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import React from "react";
import { create, act } from "react-test-renderer";
import { test } from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(s, c, next) {
    if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
      for (const ext of [".tsx", ".ts"]) {
        const u = new URL(s + ext, c.parentURL);
        if (existsSync(fileURLToPath(u))) return { url: u.href, shortCircuit: true };
      }
    }
    return next(s, c);
  },
  load(url, c, next) {
    if (url.startsWith("file:") && /\.tsx?$/.test(url) && !url.includes("node_modules")) {
      const fileName = fileURLToPath(url);
      return {
        format: "module",
        source: ts.transpileModule(readFileSync(fileName, "utf8"), {
          fileName,
          compilerOptions: { target: 99, module: 99, jsx: 4 },
        }).outputText,
        shortCircuit: true,
      };
    }
    return next(url, c);
  },
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { WorkspaceContext } = await import("../src/workspace/context.tsx");
const { default: TreeProgress } =
  await import("../src/features/tree-editor/components/toolbar/TreeProgress.tsx");
const { NodeTypeProvider } =
  await import("../src/features/tree-editor/components/fields/NodeTypeProvider.tsx");
const { Preferences } = await import("../src/features/preferences/preferences.tsx");
const { useSettings } = await import("../src/features/preferences/settings-store.tsx");
const { baseTypes } = await import("../src/domain/trees/model.ts");
const { emptyQuiz } = await import("../src/domain/trees/quiz.ts");
const { examPool, gradeExam, sampleExam } = await import("../src/domain/trees/quiz-exam.ts");
const { translateText } = await import("../src/shared/i18n/i18n.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");
const { validPreferenceKey, validatePreferenceValue } =
  await import("../src/shared/preferences/preference-keys.ts");

const question = (id, quiz, other = {}) => ({
  id,
  parentId: null,
  kind: "item",
  name: id,
  order: 0,
  props: [],
  description: "",
  image: "",
  quiz: { ...emptyQuiz, ...quiz },
  ...other,
});
const a = question(
  "a",
  {
    prompt: "Select all that apply.",
    kind: "choice",
    correct: "0,2",
    choices: ["Alpha", "Beta", "Gamma"],
    points: 2,
    correctExplanation: "Do not reveal this.",
  },
  { image: "/fixtures/question.png" },
);
const b = question(
  "b",
  { prompt: "Enter the number.", correct: "3.50", points: 3 },
  { image: "/api/media?id=quiz-video" },
);
const bad = [
  question("no-key", { prompt: "Skipped" }),
  question("bad-choice", { prompt: "Skipped", kind: "choice", choices: ["A", "B"], correct: "3" }),
  question("shortcut", { ...b.quiz }, { shortcutTo: "b" }),
  question("category", { ...b.quiz }, { kind: "category" }),
];
const nodes = [a, b, ...bad];
const key = "tree:exam-tree:quizExam";
const practiceKey = "tree:exam-tree:quizAnswers";
const tree = { id: "exam-tree", type: "quiz", nodes };
const mode = baseTypes.find((type) => type.id === "quiz");
const asText = (node) => (typeof node === "string" ? node : node.children.map(asText).join(" "));
const settings = { count: 2, minimumPercent: 60 };

test("sample excludes ungradable nodes and shortcuts and never repeats an exam question", () => {
  const pool = examPool(nodes);
  assert.deepEqual(
    pool.map(({ node }) => node.id),
    ["a", "b"],
  );
  assert.deepEqual(
    sampleExam(pool, settings, () => 0.9).map(({ node }) => node.id),
    ["b", "a"],
  );
  for (const invalid of [
    { count: 3, minimumPercent: 1 },
    { count: 1.5, minimumPercent: 1 },
    { count: 1, minimumPercent: NaN },
    { count: 1, minimumPercent: 101 },
  ])
    assert.deepEqual(sampleExam(pool, invalid), []);
});

test("grade requires valid answers to every question and compares unrounded weighted percentage", () => {
  const q = examPool(nodes);
  assert.equal(gradeExam(q, new Map([["b", "٣٫٥٠"]]), settings), undefined);
  assert.equal(
    gradeExam(
      q,
      new Map([
        ["a", "99"],
        ["b", "٣٫٥٠"],
      ]),
      settings,
    ),
    undefined,
  );
  const complete = new Map([
    ["a", "1"],
    ["b", "٣٫٥٠"],
  ]);
  assert.deepEqual(gradeExam(q, complete, settings), {
    score: 3,
    correct: 1,
    incorrect: 1,
    possible: 5,
    percent: 60,
    passed: true,
  });
  assert.equal(gradeExam(q, complete, { ...settings, minimumPercent: 60.000001 }).passed, false);
  assert.deepEqual(
    gradeExam(
      q,
      new Map([
        ["a", "2,0"],
        ["b", "3.5"],
      ]),
      settings,
    ),
    { score: 5, possible: 5, percent: 100, passed: true, correct: 2, incorrect: 0 },
  );
  const unweighted = q.map(({ node, quiz }) => ({ node, quiz: { ...quiz, points: 0 } }));
  assert.deepEqual(gradeExam(unweighted, complete, { ...settings, minimumPercent: 50 }), {
    score: 1,
    correct: 1,
    incorrect: 1,
    possible: 2,
    percent: 50,
    passed: true,
  });
});

test("the tree preference accepts only consistent history and discards unneeded payload", () => {
  assert.equal(validPreferenceKey(key), true);
  assert.equal(validPreferenceKey("account:quizExam"), false);
  assert.deepEqual(
    JSON.parse(
      validatePreferenceValue(
        {
          passed: 1,
          completed: 2,
          answers: ["private answer"],
          settings,
        },
        key,
      ),
    ),
    { passed: 1, completed: 2, settings },
  );
  for (const invalid of [
    { passed: 2, completed: 1 },
    { passed: -1, completed: 2 },
    { passed: 0.1, completed: 2 },
    { passed: 0, completed: 1, settings: { count: 1, minimumPercent: 101 } },
  ])
    assert.throws(() => validatePreferenceValue(invalid, key));
});

test("point limits use absolute score and choose a passable draw", () => {
  const pool = examPool(nodes);
  const one = { count: 1, minimumPoints: 3 };
  assert.deepEqual(
    sampleExam(pool, one, () => 0).map(({ node }) => node.id),
    ["b"],
  );
  assert.deepEqual(sampleExam(pool, { ...one, minimumPoints: 4 }), []);
  const answers = new Map([
    ["a", "1"],
    ["b", "3.5"],
  ]);
  assert.equal(gradeExam(pool, answers, { count: 2, minimumPoints: 3 }).passed, true);
  assert.equal(gradeExam(pool, answers, { count: 2, minimumPoints: 4 }).passed, false);
  const draft = { settings: one, questionIds: ["b"], index: 0, answers: [["b", "3.5"]] };
  assert.deepEqual(
    JSON.parse(validatePreferenceValue({ passed: 0, completed: 0, draft }, key)).draft,
    draft,
  );
  assert.throws(() =>
    validatePreferenceValue(
      {
        passed: 0,
        completed: 0,
        draft: { ...draft, answers: [["another", "1"]] },
      },
      key,
    ),
  );
});

function App({ user, language, fullscreen }) {
  const { load } = useSettings();
  React.useEffect(() => {
    void load(user?.id ?? null);
  }, [load, user]);
  return React.createElement(
    WorkspaceContext.Provider,
    {
      value: {
        tree,
        activeType: mode,
        user,
        owned: false,
        modal: null,
        $tr: (text) => translateText(text, language),
      },
    },
    React.createElement(
      NodeTypeProvider,
      null,
      React.createElement(TreeProgress, fullscreen ? { onClose() {} } : {}),
    ),
  );
}

function view(language, user = null, fullscreen = false) {
  return React.createElement(
    Preferences,
    { initialLanguage: language },
    React.createElement(App, { user, language, fullscreen }),
  );
}

test("workspace Results and fullscreen exam: incomplete attempts are ignored; pass/fail each counted once", async () => {
  const originalDocument = globalThis.document;
  globalThis.document = { documentElement: { dataset: {} } };
  const originalFetch = globalThis.fetch,
    originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const storage = new Map([
    ["aghsan-settings:guest", JSON.stringify({ [practiceKey]: { a: "1" } })],
  ]);
  const storageKey = "aghsan-settings:guest";
  Object.defineProperty(globalThis, "localStorage", {
    writable: true,
    configurable: true,
    value: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
    },
  });
  let activeOwner = null;
  let accountStore = {};
  globalThis.fetch = async (url, opts) => {
    if (url === "/api/media?id=quiz-video")
      return new Response(null, { headers: { "content-type": "video/mp4" } });
    if (url !== "/api/preferences") return new Response("{}", { status: 404 });
    if (opts?.method === "POST") {
      const row = JSON.parse(opts.body);
      assert.equal(row.owner, activeOwner);
      accountStore[row.key] = JSON.parse(validatePreferenceValue(row.value, row.key));
      return new Response("{}");
    }
    return new Response(JSON.stringify({ owner: activeOwner, values: accountStore }));
  };
  const saved = () => JSON.parse(storage.get(storageKey));
  let renderer;
  const media = () =>
    renderer.root
      .findAll(
        (node) =>
          ((node.type === "img" || node.type === "video") &&
            node.props.className?.includes("quiz-exam")) ||
          (node.type === "video" && node.props.src === b.image),
      )
      .map((node) => node.props.src);
  const btn = (label) =>
    renderer.root.findAllByType("button").find((b) => asText(b).trim() === label);
  const text = () => asText(renderer.root).replace(/\s+/g, " ");
  const click = async (name) => {
    assert.ok(btn(name), name + " missing");
    await act(async () => btn(name).props.onClick({ preventDefault() {} }));
  };
  const setup = async () => {
    await act(async () => renderer.root.findByType("form").props.onSubmit({ preventDefault() {} }));
  };
  async function answer(correct) {
    const field = renderer.root.findAllByType("input").find((input) => input.props.type === "text");
    if (field) {
      await act(async () => field.props.onChange({ target: { value: correct ? "٣٫٥٠" : "0" } }));
    } else {
      const boxes = renderer.root
        .findAllByType("input")
        .filter((input) => input.props.type === "checkbox");
      assert.equal(boxes.length, 3);
      if (correct) {
        await act(async () => boxes[0].props.onChange({ target: { checked: true } }));
        await act(async () => boxes[2].props.onChange({ target: { checked: true } }));
      } else {
        await act(async () => boxes[1].props.onChange({ target: { checked: true } }));
      }
    }
  }
  try {
    await act(async () => {
      renderer = create(view("en"));
    });
    assert.ok(renderer.root.findByProps({ "aria-label": "Statistics" }));
    await act(async () => renderer.root.findByProps({ "aria-label": "Exam" }).props.onClick());
    await setup();
    assert.equal(renderer.root.findByType("footer").props.className, "dialog-footer");
    assert.equal(btn("Previous question").props.disabled, true);
    assert.equal(text().includes("Do not reveal this."), false);
    assert.equal(renderer.root.findAll((n) => !!n.props["data-answer-outcome"]).length, 0);
    const firstMedia = media();
    assert.equal(firstMedia.length, 1);
    await click("Next question");
    assert.equal(media().length, 1);
    assert.notDeepEqual(media(), firstMedia);
    await answer(true);
    assert.equal(btn("Finish exam"), undefined);
    await act(async () =>
      renderer.root.findByProps({ className: "icon-button dialog-close" }).props.onClick(),
    );
    assert.equal(saved()[key].completed, 0);
    const paused = saved()[key].draft;
    assert.equal(paused.index, 1);
    assert.equal(paused.answers.length, 1);
    await act(async () => renderer.unmount());
    await act(async () => {
      renderer = create(view("en"));
    });
    await act(async () =>
      renderer.root.findByProps({ "aria-label": "Statistics" }).props.onClick(),
    );
    await click("Exam");
    await click("Resume exam");
    assert.equal(btn("Finish exam"), undefined);
    assert.equal(btn("First unanswered").props.disabled, false);
    await click("First unanswered");
    assert.equal(btn("First unanswered"), undefined);
    assert.deepEqual(media(), firstMedia);
    await answer(true);
    assert.equal(btn("Finish exam").props.disabled, false, "finish appears even on first question");
    await click("Next question");
    assert.equal(
      btn("Finish exam").props.disabled,
      false,
      "finish remains visible after navigation",
    );
    const finish = btn("Finish exam").props.onClick;
    await act(async () => {
      finish();
      finish();
    });
    assert.equal(saved()[key].passed, 1);
    assert.equal(saved()[key].completed, 1);
    assert.equal(saved()[key].draft, undefined);
    assert.match(text(), /Passed/);
    await click("New exam");
    await act(async () =>
      renderer.root.findByType("select").props.onChange({ target: { value: "points" } }),
    );
    const pointInput = () => renderer.root
      .findAllByType("input")
      .find((input) => input.props.step === "any" && input.props["data-exam-total-points"] === undefined);
    assert.equal(pointInput().props.max, 5);
    await act(async () => renderer.root.findByProps({ "data-exam-total-points": "" })
      .props.onChange({ currentTarget: { value: "20" } }));
    assert.equal(pointInput().props.max, 20);
    await act(async () => pointInput().props.onChange({ target: { value: "4" } }));
    await setup();
    await answer(false);
    await click("Next question");
    await answer(false);
    await click("Finish exam");
    assert.match(text(), /Failed/);
    assert.equal(saved()[key].completed, 2);
    assert.equal(saved()[key].passed, 1);
    assert.deepEqual(saved()[key].settings, { count: 2, minimumPoints: 4, totalPoints: 20 });
    assert.equal(saved()[key].records.length, 2);
    assert.match(text(), /Correct answers 0/);
    assert.match(text(), /Incorrect answers 2/);
    await click("Statistics");
    assert.match(text(), /Exam history/);
    const failed = renderer.root
      .findAllByType("details")
      .find((item) => asText(item).includes("Failed"));
    assert.ok(failed);
    const remove = failed
      .findAllByType("button")
      .find((button) => asText(button).trim() === "Delete exam");
    await act(async () => remove.props.onClick());
    const confirm = failed
      .findAllByType("button")
      .find((button) => asText(button).trim() === "Delete exam");
    await act(async () => confirm.props.onClick());
    assert.equal(saved()[key].completed, 1);
    assert.equal(saved()[key].passed, 1);
    assert.equal(saved()[key].records.length, 1);
    assert.deepEqual(saved()[practiceKey], { a: "1" });
    const withLegacy = saved();
    withLegacy[key].completed += 4;
    withLegacy[key].passed += 3;
    storage.set(storageKey, JSON.stringify(withLegacy));
    await act(async () => renderer.unmount());
    storage.delete("aghsan-language");
    await act(async () => {
      renderer = create(view("de", null, true));
    });
    await click("Prüfung");
    assert.doesNotMatch(text(), /Bestandene \/ abgeschlossene Prüfungen/, "setup contains only configuration");
    await setup();
    await answer(true);
    assert.equal(btn(translateText(messages.quizExamFirstUnanswered, "de")), undefined);
    assert.equal(saved()[key].completed, 5, "old aggregate counts are not erased");
    activeOwner = "account-b";
    await act(async () => renderer.update(view("de", { id: "account-b" }, true)));
    assert.doesNotMatch(text(), /Bestandene \/ abgeschlossene Prüfungen/);
    assert.ok(btn("Prüfung starten"), "a different account cannot continue the guest attempt");
  } finally {
    if (renderer) await act(async () => renderer.unmount());
    globalThis.fetch = originalFetch;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else delete globalThis.localStorage;
  }
});

test("new attempts apportion questions proportionally at every category level", async () => {
  const { analyzeExamPlan, drawPlannedExam, normalizeExamPlan } =
    await import("../src/domain/trees/quiz-exam-plan.ts");
  const category = (id, parentId) => question(id, {}, { kind: "category", parentId });
  const items = (parentId, count) => Array.from({ length: count }, (_, i) =>
    ({ ...b, id: parentId + "-" + i, parentId }));
  const bank = [
    category("A", null), category("A1", "A"), category("A2", "A"), category("B", null),
    ...items("A1", 4), ...items("A2", 2), ...items("B", 3),
    { ...a, id: "ignored", parentId: "B", shortcutTo: "A1-1" },
  ];
  const pool = examPool(bank);
  const plan = normalizeExamPlan({ count: 6, minimumPoints: 10, totalPoints: 20, quotas: { A: 0 } });
  assert.deepEqual(plan, { count: 6, minimumPoints: 10, totalPoints: 20 });
  assert.deepEqual(analyzeExamPlan(bank, pool, plan), { valid: true, maxPoints: 20 });
  for (const random of [() => 0, () => .999, Math.random]) {
    const drawn = drawPlannedExam(bank, pool, plan, random);
    const tally = drawn.map(({ node }) => node.parentId).sort();
    assert.deepEqual(tally, ["A1", "A1", "A1", "A2", "B", "B"]);
    assert.equal(new Set(drawn.map(({ node }) => node.id)).size, 6);
  }
  assert.deepEqual(drawPlannedExam(bank, pool, { ...plan, minimumPoints: 21 }), []);
});

test("configured total rescales question weights and survives resume and history cleanup", async () => {
  const { examPossible, restoreExamQuestions, recordCompletedExam } =
    await import("../src/domain/trees/quiz-exam.ts");
  const { cleanExamSettings } = await import("../src/shared/preferences/quiz-exam-history.ts");
  const pool = examPool([a,b]);
  const answers = new Map([["a", "0,2"], ["b", "0"]]);
  const settings = { count: 2, minimumPoints: 8, totalPoints: 20 };
  const expected = { score: 8, possible: 20, percent: 40, correct: 1, incorrect: 1, passed: true };
  assert.deepEqual(gradeExam(pool, answers, settings), expected);
  assert.equal(examPossible(pool, settings), 20);
  assert.equal(examPossible(pool), 5);
  assert.deepEqual(cleanExamSettings(settings), settings);
  const draft = { settings, index: 1, answers: [...answers], questionIds: ["a","b"] };
  assert.deepEqual(restoreExamQuestions(pool, draft), pool);
  const previous = { passed: 0, completed: 0 };
  const done = recordCompletedExam(previous, settings, expected, { id: "scaled", completedAt: 123 });
  const stored = JSON.parse(validatePreferenceValue(done, "tree:exam-tree:quizExam"));
  assert.deepEqual(stored.records[0].settings, settings);
  const zeroWeights = pool.map((q) => ({ ...q, quiz: { ...q.quiz, points: 0 } }));
  assert.equal(gradeExam(zeroWeights, answers, settings).score, 10);
});
