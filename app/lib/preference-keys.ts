// Preference records contain presentation only, never tree content or permissions.
export function validPreferenceKey(key: unknown): key is string {
  return (
    typeof key === "string" &&
    key.length <= 180 &&
    /^(account:(locale|library|folders|export|import|ocrForce|ocrLanguage|motion)|tree:[a-zA-Z0-9_-]+:(view|columns|export|exportColumns|views|propertyPanel|cardFaces))$/.test(
      key,
    )
  );
}
export function validatePreferenceValue(value: unknown) {
  const encoded = JSON.stringify(value);
  if (!encoded || new TextEncoder().encode(encoded).byteLength > 1000000) throw Error("تعذّر حفظ التفضيلات.");
  return encoded;
}
