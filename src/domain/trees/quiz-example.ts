import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import type { Node } from "./model";
import { emptyQuiz, encodeChoiceSelection } from "./quiz";

type TreeType = { id: string; semantics?: string };
type Translate = (message: string, ...values: (string | number)[]) => string;
type ExampleQuestion = {
  prompt: string;
  explanation: string;
} & ({ answer: string } | { choices: readonly string[]; correct: readonly number[] });

const groups: readonly { label: string; questions: readonly ExampleQuestion[] }[] = [
  {
    label: messages.quizExampleMath,
    questions: [
      { prompt: messages.quizExampleSum, answer: "12", explanation: "7 + 5 = 12" },
      { prompt: messages.quizExampleProduct, answer: "24", explanation: "4 × 6 = 24" },
      { prompt: messages.quizExampleDivision, answer: "6", explanation: "18 ÷ 3 = 6" },
      { prompt: messages.quizExampleHalf, answer: "7", explanation: "14 ÷ 2 = 7" },
      { prompt: messages.quizExampleEven, choices: ["2", "3", "5", "8"], correct: [0, 3], explanation: messages.quizExampleEvenWhy },
    ],
  },
  {
    label: messages.quizExampleMeasure,
    questions: [
      { prompt: messages.quizExampleTriangle, choices: ["2", "3", "4", "5"], correct: [1], explanation: messages.quizExampleTriangleWhy },
      { prompt: messages.quizExampleSquare, answer: "4", explanation: messages.quizExampleSquareWhy },
      { prompt: messages.quizExampleMeter, choices: ["10", "50", "100", "1000"], correct: [2], explanation: messages.quizExampleMeterWhy },
      { prompt: messages.quizExampleHour, answer: "60", explanation: messages.quizExampleHourWhy },
      { prompt: messages.quizExampleKilo, choices: ["10", "100", "500", "1000"], correct: [3], explanation: messages.quizExampleKiloWhy },
    ],
  },
];

export function supportsQuizExample(type: string, types: readonly TreeType[]): boolean {
  const match = types.find((candidate) => candidate.id === type);
  return !!match && (match.semantics ?? match.id) === "quiz";
}

export function initialQuizNodes(
  includeExample: boolean, type: string, types: readonly TreeType[], t: Translate,
): Node[] {
  if (!includeExample || !supportsQuizExample(type, types)) return [];
  let questionNumber = 0;
  return groups.flatMap(({ label, questions }, groupIndex): Node[] => {
    const category: Node = {
      id: crypto.randomUUID(), parentId: null, kind: "category", name: t(label),
      color: dataColors.properties, image: "", description: "", props: [],
      order: groupIndex, quizPassMinimum: 3,
    };
    return [category, ...questions.map((question, index): Node => ({
      id: crypto.randomUUID(), parentId: category.id, kind: "item",
      name: t(messages.quizExampleQuestionName, ++questionNumber),
      color: dataColors.node, image: "", description: "", props: [], order: index,
      quiz: {
        ...emptyQuiz, choices: "choices" in question ? [...question.choices] : ["", ""],
        kind: "choices" in question ? (question.correct.length === 1 ? "singleChoice" : "choice") : "value",
        correct: "choices" in question ? encodeChoiceSelection(question.correct) : question.answer,
        prompt: t(question.prompt), correctExplanation: t(question.explanation),
      },
    }))];
  });
}
