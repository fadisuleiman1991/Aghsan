import {normalizeStoredRichExpressions,validRichExpressionIds} from "../../domain/trees/rich-expressions";
import { interfaceProfileKey, normalizeInterfaceProfiles } from "./interface-profiles";
import { managedConfigKey, normalizeManagementConfig } from "./management-config";
import { cleanExamRecord, cleanExamSettings, validExamHistory } from "./quiz-exam-history";
import { maxLogicExpressions, maxLogicExpressionLength, maxLogicNameLength } from "../../domain/filtering/advanced-filter";
import { normalizeLocalizedName } from "../../domain/library/localized-library-name";
import { messages } from "../i18n/translations";
import { displayProfileKey, normalizeDisplayProfile } from "../accounts/display-profile";
// Preferences are isolated by account; they never modify shared tree content or permissions.
export function validPreferenceKey(key: unknown): key is string {
  return (
    typeof key === "string" &&
    key.length <= 180 &&
    /^(account:(locale|library|showArchivedLibrary|folders|export|import|ocrForce|ocrLanguage|motion|displayProfile|appManagement|interfaceProfiles|richExpressions)|tree:[a-zA-Z0-9_-]+:(view|columns|operationsColumns|export|exportColumns|views|propertyPanel|cardFaces|logicExpressions|richExpressions|favorites|quizAnswers|quizExam|taskEffects|outlineFormat|slideFormat|taskBoardLayout|gridColumns|gridFlipOnClick|slideFlipOnClick|gridCardActionsDialogOnly|slideCardActionsDialogOnly|hideNodeShortcuts|value-sort-orders))$/.test(
      key,
    )
  );
}
const validNodeId = (id: unknown): id is string =>
  typeof id === "string" && id.length > 0 && id.length <= 100;

export function validatePreferenceValue(value: unknown, key?: string) {
  if(key?.endsWith(":richExpressions"))value=normalizeStoredRichExpressions(value,key==="account:richExpressions"?"general":"private");
  if(key?.endsWith(":export")&&value&&typeof value==="object"&&Object.hasOwn(value,"expressionIds")&&
      (value as {expressionIds?:unknown}).expressionIds!==undefined&&!validRichExpressionIds((value as {expressionIds?:unknown}).expressionIds))
    throw Error(messages.unableToSavePreferences);
  if(key?.endsWith(":export")&&value&&typeof value==="object"&&Object.hasOwn(value,"wordItemsBeforeCategories")&&
      (value as {wordItemsBeforeCategories?:unknown}).wordItemsBeforeCategories!==undefined&&
      typeof (value as {wordItemsBeforeCategories?:unknown}).wordItemsBeforeCategories!=="boolean")
    throw Error(messages.unableToSavePreferences);

  if (key?.endsWith(":gridColumns") && (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 8))
    throw Error(messages.unableToSavePreferences);
  if (key === "account:showArchivedLibrary" && typeof value !== "boolean")
    throw Error(messages.unableToSavePreferences);
  if (
    (key?.endsWith(":gridFlipOnClick") || key?.endsWith(":slideFlipOnClick") ||
      key?.endsWith(":gridCardActionsDialogOnly") || key?.endsWith(":slideCardActionsDialogOnly")) &&
    typeof value !== "boolean"
  )
    throw Error(messages.unableToSavePreferences);
  if (key?.endsWith(":hideNodeShortcuts") && typeof value !== "boolean" && !["all","without","only","linked"].includes(value as string))
    throw Error(messages.unableToSavePreferences);
  if (key?.endsWith(":value-sort-orders") && (!value || typeof value !== "object" || Array.isArray(value) || !Object.values(value).every(order => Array.isArray(order) && order.every(item => typeof item === "string"))))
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
    const format = value as { density?: string; spacing?: string; guides?: unknown; filteredHierarchy?: unknown; sortWithinTree?: unknown } | undefined;
    if (
      !format ||
      !["compact", "default", "roomy"].includes(format.density ?? "") ||
      !["narrow", "normal", "wide"].includes(format.spacing ?? "") ||
      typeof format.guides !== "boolean" ||
      (format.filteredHierarchy !== undefined && typeof format.filteredHierarchy !== "boolean") ||
      (format.sortWithinTree !== undefined && typeof format.sortWithinTree !== "boolean")
    )
      throw Error(messages.unableToSavePreferences);
    return JSON.stringify({
      density: format.density,
      spacing: format.spacing,
      guides: format.guides,
      ...(format.filteredHierarchy !== undefined ? { filteredHierarchy: format.filteredHierarchy } : {}),
      ...(format.sortWithinTree !== undefined ? { sortWithinTree: format.sortWithinTree } : {}),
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
  if (key?.endsWith(":logicExpressions")) {
    if (!Array.isArray(value) || value.length > maxLogicExpressions || !value.every(item => item && typeof item.name === "string" && item.name.length <= maxLogicNameLength && typeof item.expression === "string" && item.expression.length <= maxLogicExpressionLength))
      throw Error(messages.unableToSavePreferences);
    return JSON.stringify(value.map(({name,expression,localizedName})=>({name,expression,...(localizedName?{localizedName:normalizeLocalizedName(localizedName,name,maxLogicNameLength)}:{})})));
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
