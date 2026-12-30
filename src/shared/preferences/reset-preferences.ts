import { defaultCardFaces, normalizeSharedCardExpressions, removeSharedCardExpression, type CardFacesSettings } from "../../domain/trees/card-faces";

/** This catalog is the shared allowlist for the confirmation, server and device.
 * An unrecognized preference (including account and community data) is never reset. */
export const preferenceResetGroups = [
  { id: "interface", items: ["locale", "interface", "device"] },
  { id: "library", items: ["library", "import", "export"] },
  { id: "presentation", items: ["navigation", "columns", "cardLayout", "filters", "format"] },
  { id: "saved", items: ["views", "expressions", "favorites"] },
  { id: "quiz", items: ["answers", "exams"] },
] as const;
export type PreferenceResetItem = typeof preferenceResetGroups[number]["items"][number];
export const preferenceResetItems = preferenceResetGroups.flatMap(group => [...group.items]) as PreferenceResetItem[];
const treeOnly = new Set<PreferenceResetItem>(["navigation", "columns", "cardLayout", "filters", "format", "views", "expressions", "favorites", "answers", "exams", "export"]);
export function parsePreferenceReset(value: unknown, treeId?: string): PreferenceResetItem[] | null {
  if (!Array.isArray(value) || !value.length || value.some(item =>
    !preferenceResetItems.includes(item) || (treeId && !treeOnly.has(item)))) return null;
  return [...new Set(value)];
}
export const treePreferenceResetItems = preferenceResetItems.filter(item => treeOnly.has(item));
const accountItems: Record<string, PreferenceResetItem> = {
  locale: "locale", motion: "interface", appManagement: "interface", interfaceProfiles: "interface",
  library: "library", showArchivedLibrary: "library", folders: "library",
  import: "import", ocrForce: "import", ocrLanguage: "import", export: "export", richExpressions:"expressions",
};
const treeItems: Record<string, PreferenceResetItem> = {
  view: "navigation", propertyPanel: "navigation", hideNodeShortcuts: "navigation", "value-sort-orders": "filters", columns: "columns", operationsColumns: "columns",
  export: "export", exportColumns: "export", views: "views", logicExpressions: "expressions", richExpressions:"expressions",
  favorites: "favorites", quizAnswers: "answers", quizExam: "exams",
  outlineFormat: "format", slideFormat: "format", taskBoardLayout: "format", taskEffects: "format",
  gridColumns: "format", gridFlipOnClick: "cardLayout", slideFlipOnClick: "cardLayout",
  gridCardActionsDialogOnly: "cardLayout", slideCardActionsDialogOnly: "cardLayout",
};
function stripCardExpressions(value: CardFacesSettings) {
  let result = normalizeSharedCardExpressions(value);
  for (const expression of result.expressionLibrary ?? []) result = removeSharedCardExpression(result, expression.id);
  // Saved layouts can contain field references but no library records.
  const strip = (face: CardFacesSettings) => ({
    ...face, front: (face.front ?? []).filter(f => !f.key.startsWith("card-expr:")),
    back: (face.back ?? []).filter(f => !f.key.startsWith("card-expr:")),
    expressionLibrary: [], expressionRestore: {},
  });
  return { ...strip(result), ...(result.slides ? { slides: strip(result.slides) } : {}) };
}
export function preferenceAfterReset(key: string, value: any, selection: ReadonlySet<PreferenceResetItem>, treeId?: string): any {
  const match = /^tree:([a-zA-Z0-9_-]+):([a-zA-Z-]+)$/.exec(key);
  if (treeId && (!match || match[1] !== treeId)) return value;
  const suffix = match?.[2];
  const item = suffix ? treeItems[suffix] : key.startsWith("account:") ? accountItems[key.slice(8)] : undefined;
  if (item && selection.has(item)) return undefined;
  if((suffix==="export"||key==="account:export")&&selection.has("expressions")&&value&&typeof value==="object"&&Object.hasOwn(value,"expressionIds")){
    const {expressionIds:_removed,...rest}=value;return rest;
  }
  if (suffix === "cardFaces" && value && typeof value === "object") {
    const layout = selection.has("cardLayout"), expressions = selection.has("expressions");
    if (layout && expressions) return undefined;
    if (layout) {
      const library = normalizeSharedCardExpressions(value).expressionLibrary ?? [];
      return library.length ? { ...structuredClone(defaultCardFaces), expressionLibrary: library } : undefined;
    }
    if (expressions) return stripCardExpressions(value);
  }
  if (suffix === "views" && selection.has("expressions") && Array.isArray(value)) {
    return value.map(view => view?.formats?.cardFaces ? {
      ...view, formats: { ...view.formats, cardFaces: stripCardExpressions(view.formats.cardFaces) },
    } : view);
  }
  return value;
}
export function applyPreferenceReset(values: Record<string, any>, selection: readonly PreferenceResetItem[], treeId?: string) {
  const selected = new Set(selection);
  return Object.fromEntries(Object.entries(values).flatMap(([key, value]) => {
    const next = preferenceAfterReset(key, value, selected, treeId);
    return next === undefined ? [] : [[key, next]];
  }));
}
