import type { LogicFilter, LogicFilterError } from "../../domain/filtering/advanced-filter";
import { messages } from "../../shared/i18n/translations";

const errorMessages: Record<LogicFilterError["code"], string> = {
  syntax: messages.logicFilterSyntax,
  name: messages.logicFilterBadName,
  duplicate: messages.logicFilterDuplicate,
  reference: messages.logicFilterReference,
  boolean: messages.logicFilterBoolean,
  number: messages.logicFilterNumber,
  limit: messages.logicFilterLimit,
};
export function logicErrorText(
  error: LogicFilterError,
  rule: LogicFilter,
  translate: (message: string) => string,
) {
  const title =
    error.row === null
      ? translate(messages.quizOutcome)
      : rule.expressions?.[error.row]?.name?.trim() ||
        translate(messages.logicFilterExpression) + " " + (error.row + 1);
  return (
    title +
    ": " +
    translate(errorMessages[error.code]) +
    (error.reference ? " (" + error.reference + ")" : "")
  );
}
