"use client";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import type { ReactNode } from "react";
import {
  quizKinds,
  maxAnswerLength,
  maxQuizPassMinimum,
  type Quiz,
} from "../../../../domain/trees/quiz";
import { quizKindLabel } from "../../../../domain/trees/quiz-columns";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";

type Field = (key: string, label: string, render: (label: string) => ReactNode) => ReactNode;

export default function BulkQuizFields({
  field,
  values,
  set,
  items,
  categories,
}: {
  field: Field;
  values: Partial<Record<string, string>>;
  set: (key: string, value: string) => void;
  items: boolean;
  categories: boolean;
}) {
  const { $tr } = useWorkspace();
  function text(key: string, label: string, size: number, multiline = true) {
    return field(key, label, (name) => {
      const common = {
        "aria-label": name,
        maxLength: size,
        value: values[key] ?? "",
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
          set(key, event.target.value),
      };
      return multiline ? <textarea {...common} rows={2} /> : <input {...common} />;
    });
  }
  return (
    <>
      {items && (
        <>
          {field("points", messages.quizPoints, (label) => (
            <input
              aria-label={label}
              required
              type="number"
              step="any"
              min={0}
              max={100000}
              value={values.points ?? ""}
              onChange={(e) => set("points", e.target.value)}
            />
          ))}
          {field("quizKind", messages.quizKind, (label) => (
            <FieldMenu
              aria-label={label}
              value={values.quizKind ?? "value"}
              onValueChange={(fieldValue) => set("quizKind", fieldValue)}
            >
              {quizKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {quizKindLabel(kind as Quiz["kind"], $tr)}
                </option>
              ))}
            </FieldMenu>
          ))}
          {text("prompt", messages.quizPrompt, 4000)}
          {text("choices", messages.bulkChoicesPerLine, 15300)}
          {text("correct", messages.bulkCorrectAnswer, maxAnswerLength, false)}
          {text("correctExplanation", messages.quizCorrectExplanation, 4000)}
          {text("wrongExplanation", messages.quizWrongExplanation, 4000)}
        </>
      )}
      {categories &&
        field("passMinimum", messages.quizPassMinimum, (label) => (
          <input
            aria-label={label}
            type="number"
            min={0}
            max={maxQuizPassMinimum}
            step="any"
            value={values.passMinimum ?? ""}
            onChange={(e) => set("passMinimum", e.target.value)}
          />
        ))}
    </>
  );
}
