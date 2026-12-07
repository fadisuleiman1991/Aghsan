import { messages } from "../../shared/i18n/translations";
import { displayProfileKey, normalizeDisplayProfile } from "../accounts/display-profile";
// Preferences are isolated by account; they never modify shared tree content or permissions.
export function validPreferenceKey(key: unknown): key is string {
  return (
    typeof key === "string" &&
    key.length <= 180 &&
    /^(account:(locale|library|folders|export|import|ocrForce|ocrLanguage|motion|displayProfile)|tree:[a-zA-Z0-9_-]+:(view|columns|export|exportColumns|views|propertyPanel|cardFaces|favorites|quizAnswers|taskEffects))$/.test(
      key,
    )
  );
}
const validNodeId = (id: unknown): id is string =>
  typeof id === "string" && id.length > 0 && id.length <= 100;

export function validatePreferenceValue(value: unknown, key?: string) {
  if (key === displayProfileKey) {
    const profile = normalizeDisplayProfile(value);
    if (!profile) throw Error(messages.unableToSavePreferences);
    return JSON.stringify(profile);
  }
  if (key?.endsWith(":favorites")) {
    if (!Array.isArray(value) || !value.every(validNodeId))
      throw Error(messages.unableToSavePreferences);
  }
  if (key?.endsWith(":quizAnswers")) {
    if (!value || typeof value !== "object" || Array.isArray(value) ||
        !Object.entries(value).every(([id, answer]) => validNodeId(id) && typeof answer === "string" && answer.length <= 10_000))
      throw Error(messages.unableToSavePreferences);
  }
  if (key?.endsWith(":taskEffects")) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw Error(messages.unableToSavePreferences);
    const entries = Object.entries(value);
    if (entries.length !== 2 ||
        !entries.every(([effect, on]) => (effect === "strikeDone" || effect === "redBlocked") && typeof on === "boolean"))
      throw Error(messages.unableToSavePreferences);
  }
  const encoded = JSON.stringify(value);
  if (!encoded || new TextEncoder().encode(encoded).byteLength > 1000000) throw Error(messages.unableToSavePreferences);
  return encoded;
}
