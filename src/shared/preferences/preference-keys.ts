import { interfaceProfileKey, normalizeInterfaceProfiles } from "./interface-profiles";
import { managedConfigKey, normalizeManagementConfig } from "./management-config";
import { cleanExamRecord, cleanExamSettings, validExamHistory } from "./quiz-exam-history";
import { messages } from "../i18n/translations";
import { displayProfileKey, normalizeDisplayProfile } from "../accounts/display-profile";
// Preferences are isolated by account; they never modify shared tree content or permissions.
export function validPreferenceKey(key: unknown): key is string {
  return (
    typeof key === "string" &&
    key.length <= 180 &&
    /^(account:(locale|library|showArchivedLibrary|folders|export|import|ocrForce|ocrLanguage|motion|displayProfile|appManagement|interfaceProfiles)|tree:[a-zA-Z0-9_-]+:(view|columns|export|exportColumns|views|propertyPanel|cardFaces|favorites|quizAnswers|quizExam|taskEffects|outlineFormat|slideFormat|taskBoardLayout|gridFlipOnClick|slideFlipOnClick|gridCardActionsDialogOnly|slideCardActionsDialogOnly))$/.test(
      key,
    )
  );
}
const validNodeId = (id: unknown): id is string =>
  typeof id === "string" && id.length > 0 && id.length <= 100;

export function validatePreferenceValue(value: unknown, key?: string) {
  if (key === "account:showArchivedLibrary" && typeof value !== "boolean")
    throw Error(messages.unableToSavePreferences);
  if (
    (key?.endsWith(":gridFlipOnClick") || key?.endsWith(":slideFlipOnClick") ||
      key?.endsWith(":gridCardActionsDialogOnly") || key?.endsWith(":slideCardActionsDialogOnly")) &&
    typeof value !== "boolean"
  )
    throw Error(messages.unableToSavePreferences);
  if (key === interfaceProfileKey) return JSON.stringify(normalizeInterfaceProfiles(value));
  if (key === managedConfigKey) return JSON.stringify(normalizeManagementConfig(value));
  if (key === displayProfileKey) {
    const profile = normalizeDisplayProfile(value);
    if (!profile) throw Error(messages.unableToSavePreferences);
    return JSON.stringify(profile);
  }
  if (
    key?.endsWith(":taskBoardLayout") &&
    value !== "auto" &&
    value !== "columns" &&
    value !== "rows"
  )
    throw Error(messages.unableToSavePreferences);
  if (key?.endsWith(":outlineFormat")) {
    const format = value as { density?: string; spacing?: string; guides?: unknown } | undefined;
    if (
      !format ||
      !["compact", "default", "roomy"].includes(format.density ?? "") ||
      !["narrow", "normal", "wide"].includes(format.spacing ?? "") ||
      typeof format.guides !== "boolean"
    )
      throw Error(messages.unableToSavePreferences);
    return JSON.stringify({
      density: format.density,
      spacing: format.spacing,
      guides: format.guides,
    });
  }
  if (key?.endsWith(":slideFormat")) {
    const format = value as { counter?: unknown; image?: string; transition?: unknown } | undefined;
    if (
      !format ||
      typeof format.counter !== "boolean" ||
      !["contain", "cover"].includes(format.image ?? "") ||
      typeof format.transition !== "boolean"
    )
      throw Error(messages.unableToSavePreferences);
    return JSON.stringify({
      counter: format.counter,
      image: format.image,
      transition: format.transition,
    });
  }
  if (key?.endsWith(":favorites")) {
    if (!Array.isArray(value) || !value.every(validNodeId))
      throw Error(messages.unableToSavePreferences);
  }
  if (key?.endsWith(":quizExam")) {
    if (!validExamHistory(value)) throw Error(messages.unableToSavePreferences);
    const { passed, completed, settings, draft, records } = value;
    const encoded = JSON.stringify({
      passed,
      completed,
      settings: settings && cleanExamSettings(settings),
      records: records?.map(cleanExamRecord),
      draft: draft && {
        settings: cleanExamSettings(draft.settings),
        questionIds: draft.questionIds,
        index: draft.index,
        answers: draft.answers,
      },
    });
    if (new TextEncoder().encode(encoded).byteLength > 1_000_000)
      throw Error(messages.unableToSavePreferences);
    return encoded;
  }
  if (key?.endsWith(":quizAnswers")) {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      !Object.entries(value).every(
        ([id, answer]) => validNodeId(id) && typeof answer === "string" && answer.length <= 10_000,
      )
    )
      throw Error(messages.unableToSavePreferences);
  }
  if (key?.endsWith(":taskEffects")) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw Error(messages.unableToSavePreferences);
    const entries = Object.entries(value);
    if (
      entries.length !== 2 ||
      !entries.every(
        ([effect, on]) =>
          (effect === "strikeDone" || effect === "redBlocked") && typeof on === "boolean",
      )
    )
      throw Error(messages.unableToSavePreferences);
  }
  const encoded = JSON.stringify(value);
  if (!encoded || new TextEncoder().encode(encoded).byteLength > 1000000)
    throw Error(messages.unableToSavePreferences);
  return encoded;
}
