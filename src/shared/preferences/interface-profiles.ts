import { messages as m } from "../i18n/translations";

export const interfaceProfileKey = "account:interfaceProfiles";
export const interfaceModes = ["simple", "advanced"] as const;
export type InterfaceMode = (typeof interfaceModes)[number];
export const interfaceModeLabels = { simple: m.simpleInterface, advanced: m.advancedInterface };
export const interfaceFeatures = {
  favorites: m.favoriteNodes,
  savedViews: m.savedViews,
  cardFaces: m.slideAndGridCardFaces,
  formatting: m.desktopViewFormat,
  translation: m.dataTranslationReview,
  results: m.interfaceResults,
  shortcuts: m.nodeShortcutDisplay,
  schema: m.interfaceSchema,
  transfer: m.importAndExport,
  expressions: m.interfaceExpressionManagement,
  inlineEditing: m.directEntry,
  assistant: m.dataAssistant,
  administration: m.interfaceAdministration,
} as const;
export type InterfaceFeature = keyof typeof interfaceFeatures;
const features = Object.keys(interfaceFeatures) as InterfaceFeature[];
// These tools were already available in both modes. Keep them enabled when
// loading pre-extension profiles, and let users hide them independently.
const addedFeatures: InterfaceFeature[] = ["expressions", "inlineEditing"];
const simpleFeatures: InterfaceFeature[] = ["favorites", "results", "transfer", ...addedFeatures];
export const defaultInterfaceProfiles = {
  schemaVersion: 1 as const,
  active: "advanced" as InterfaceMode,
  shown: { simple: simpleFeatures, advanced: features },
};

export function normalizeInterfaceProfiles(value: unknown): typeof defaultInterfaceProfiles {
  if (!value || typeof value !== "object") return defaultInterfaceProfiles;
  const candidate = value as { schemaVersion?: number; active?: string; shown?: Partial<Record<InterfaceMode, unknown>> };
  const clean = (mode: InterfaceMode) => {
    const values = candidate.shown?.[mode];
    return Array.isArray(values)
      ? features.filter((feature) => values.includes(feature) || (candidate.schemaVersion !== 1 && addedFeatures.includes(feature)))
      : defaultInterfaceProfiles.shown[mode];
  };
  return {
    schemaVersion: 1,
    active: candidate.active === "simple" ? "simple" : "advanced",
    shown: { simple: clean("simple"), advanced: clean("advanced") },
  };
}

export function changeInterfaceFeature(
  value: unknown,
  mode: InterfaceMode,
  feature: InterfaceFeature,
  visible: boolean,
) {
  const prior = normalizeInterfaceProfiles(value);
  return normalizeInterfaceProfiles({
    ...prior,
    shown: {
      ...prior.shown,
      [mode]: visible
        ? [...prior.shown[mode], feature]
        : prior.shown[mode].filter((id) => id !== feature),
    },
  });
}
