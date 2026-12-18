const dayTripSceneNames = [
  "train",
  "arrival",
  "old-town",
  "river",
  "museum",
  "lunch",
  "garden",
  "lookout",
  "return",
] as const;
type DayTripScene = (typeof dayTripSceneNames)[number];

export function dayTripImage(scene: DayTripScene) {
  return `/examples/day-trip-v1/${scene}.webp`;
}

// Only these bundled public illustrations may bypass the upload reference format.
// Never accept arbitrary static file names, URLs, or user-supplied image bytes here.
const exampleImages = new Set<string>(dayTripSceneNames.map(dayTripImage));

export function isValidNodeMediaReference(value: string) {
  return /^\/api\/media\?id=[a-f0-9-]{36}$/.test(value) || exampleImages.has(value);
}
