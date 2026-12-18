import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import type { Node } from "./model";
import { exampleTranslations, type ExampleTranslate } from "./example-translations";
import { emptyQuiz, encodeChoiceSelection } from "./quiz";

type TreeType = { id: string; semantics?: string };
type ExampleQuestion = {
  prompt: string;
  promptValue?: string;
  explanation: string;
} & ({ answer: string } | { choices: readonly string[]; correct: readonly number[] });

const arithmeticQuestion = (expression: string, answer: string): ExampleQuestion => ({
  prompt: messages.quizExampleCalculate,
  promptValue: expression,
  answer,
  explanation: expression + " = " + answer,
});

const groups: readonly { label: string; questions: readonly ExampleQuestion[] }[] = [
  {
    label: messages.quizExampleMath,
    questions: [
      { prompt: messages.quizExampleSum, answer: "12", explanation: "7 + 5 = 12" },
      { prompt: messages.quizExampleProduct, answer: "24", explanation: "4 × 6 = 24" },
      { prompt: messages.quizExampleDivision, answer: "6", explanation: "18 ÷ 3 = 6" },
      { prompt: messages.quizExampleHalf, answer: "7", explanation: "14 ÷ 2 = 7" },
      {
        prompt: messages.quizExampleEven,
        choices: ["2", "3", "5", "8"],
        correct: [0, 3],
        explanation: messages.quizExampleEvenWhy,
      },
      arithmeticQuestion("19 − 8", "11"),
      arithmeticQuestion("3 × 9", "27"),
      arithmeticQuestion("40 ÷ 5", "8"),
      arithmeticQuestion("15 + 18", "33"),
    ],
  },
  {
    label: messages.quizExampleMeasure,
    questions: [
      {
        prompt: messages.quizExampleTriangle,
        choices: ["2", "3", "4", "5"],
        correct: [1],
        explanation: messages.quizExampleTriangleWhy,
      },
      {
        prompt: messages.quizExampleSquare,
        answer: "4",
        explanation: messages.quizExampleSquareWhy,
      },
      {
        prompt: messages.quizExampleMeter,
        choices: ["10", "50", "100", "1000"],
        correct: [2],
        explanation: messages.quizExampleMeterWhy,
      },
      { prompt: messages.quizExampleHour, answer: "60", explanation: messages.quizExampleHourWhy },
      {
        prompt: messages.quizExampleKilo,
        choices: ["10", "100", "500", "1000"],
        correct: [3],
        explanation: messages.quizExampleKiloWhy,
      },
      { prompt: messages.quizExampleDay, answer: "24", explanation: "1 × 24 = 24" },
      { prompt: messages.quizExampleWeek, answer: "7", explanation: "1 × 7 = 7" },
      {
        prompt: messages.quizExampleCentimeter,
        choices: ["1", "10", "100", "1000"],
        correct: [1],
        explanation: messages.quizExampleCentimeterWhy,
      },
      {
        prompt: messages.quizExampleTenMultiples,
        choices: ["15", "20", "25", "40"],
        correct: [1, 3],
        explanation: "20 = 2 × 10; 40 = 4 × 10",
      },
    ],
  },
];

export function supportsQuizExample(type: string, types: readonly TreeType[]): boolean {
  const match = types.find((candidate) => candidate.id === type);
  return !!match && (match.semantics ?? match.id) === "quiz";
}

export function initialQuizNodes(
  includeExample: boolean,
  type: string,
  types: readonly TreeType[],
  t: ExampleTranslate,
): Node[] {
  if (!includeExample || !supportsQuizExample(type, types)) return [];
  let questionNumber = 0;
  return groups.flatMap(({ label, questions }, groupIndex): Node[] => {
    const groupCopy = exampleTranslations(t);
    const category: Node = {
      id: crypto.randomUUID(),
      parentId: null,
      kind: "category",
      name: groupCopy.text(label),
      color: dataColors.properties,
      image: "",
      description: "",
      props: [],
      order: groupIndex,
      quizPassMinimum: 3,
      dataTranslations: groupCopy.rows(),
    };
    return [
      category,
      ...questions.map((question, index): Node => {
        const copy = exampleTranslations(t);
        const options = "choices" in question;
        return {
          id: crypto.randomUUID(),
          parentId: category.id,
          kind: "item",
          name: copy.text(messages.quizExampleQuestionName, ++questionNumber),
          color: dataColors.node,
          image: "",
          description: "",
          props: [],
          order: index,
          quiz: {
            ...emptyQuiz,
            choices: options ? question.choices.map((choice) => copy.text(choice)) : ["", ""],
            kind: options ? (question.correct.length === 1 ? "singleChoice" : "choice") : "value",
            correct: options ? encodeChoiceSelection(question.correct) : copy.text(question.answer),
            prompt: question.promptValue
              ? copy.text(question.prompt, question.promptValue)
              : copy.text(question.prompt),
            correctExplanation: copy.text(question.explanation),
          },
          dataTranslations: copy.rows(),
        };
      }),
    ];
  });
}
