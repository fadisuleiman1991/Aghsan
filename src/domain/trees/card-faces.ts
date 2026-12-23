import { propertyApplies } from "../properties/property-applicability";
import { messages } from "../../shared/i18n/translations";
import type { Node } from "./model";
import type { PropertyDefinition, PropertyType } from "../properties/tree-properties";
import { definitionColumns } from "../properties/tree-properties";
import { translatedTreeText } from "./translated-tree-text";
import { findNodeProperty, localizedPropertyValue } from "../properties/localized-tree-properties";
import { nodeCountColumnLabels } from "./node-count-columns";
import { nodeAuditLabels } from "./node-audit-columns";
import {
  allowedParentRelationsColumn,
  childRelationsColumn,
  parentRelationColumn,
} from "./node-relations";
import { shortcutOriginalColumn } from "./node-shortcuts";

const relationFieldLabels = {
  [parentRelationColumn]: messages.relationToParent,
  [allowedParentRelationsColumn]: messages.allowedParentRelations,
  [childRelationsColumn]: messages.allowedChildRelations,
};
const shortcutFieldLabels = { [shortcutOriginalColumn]: messages.nodeShortcutTarget };
const cardMetadataLabels = { ...nodeAuditLabels, ...relationFieldLabels, ...shortcutFieldLabels, ...nodeCountColumnLabels };
export const isCardMetadataField = (key: string) => Object.hasOwn(cardMetadataLabels, key);
export function cardMetadataFields(available: {
  audit: boolean;
  relations: boolean;
  shortcuts: boolean;
}) {
  return Object.entries({
    ...(available.audit && nodeAuditLabels),
    ...(available.relations && relationFieldLabels),
    ...(available.shortcuts && shortcutFieldLabels),
    ...nodeCountColumnLabels,
  }).map(([key, name]) => ({ key, name }));
}
export type CardField = { key: string; showName: boolean; expression: string; hidden?: boolean };
export type CardSide = "front" | "back";
export const studioGestures = ["tap", "hold", "double"] as const;
export type StudioGesture = typeof studioGestures[number];
export const studioActions = ["flip", "open", "download"] as const;
export type StudioAction = typeof studioActions[number];
export type StudioFace = { enabled: boolean; actions: Record<StudioGesture, StudioAction> };
export const defaultStudioFace: StudioFace = {
  enabled: false, actions: { tap: "flip", hold: "open", double: "download" },
};
export function studioFace(value?: StudioFace): StudioFace {
  const actions = value?.actions;
  const valid = actions && studioGestures.every(gesture => studioActions.includes(actions[gesture])) &&
    new Set(studioGestures.map(gesture => actions[gesture])).size === studioGestures.length;
  return { enabled: value?.enabled === true, actions: valid ? { ...actions } : { ...defaultStudioFace.actions } };
}
export function swapStudioAction(value: StudioFace, gesture: StudioGesture, action: StudioAction): StudioFace {
  const current = studioFace(value);
  const other = studioGestures.find(key => current.actions[key] === action)!;
  return { ...current, actions: { ...current.actions, [other]: current.actions[gesture], [gesture]: action } };
}

/** In the settings, label each operation once and choose its current gesture. */
export function gestureForStudioAction(value: StudioFace, action: StudioAction): StudioGesture {
  const current = studioFace(value);
  return studioGestures.find(gesture => current.actions[gesture] === action)!;
}

export const maxCardTemplateLength = 4000;

export function cardTemplateParts(template: string) {
  const parts: ({ text: string } | { field: string })[] = [];
  let previous = 0;
  for (const match of template.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)) {
    const index = match.index ?? 0;
    if (previous < index) parts.push({ text: template.slice(previous, index) });
    parts.push({ field: match[1].trim() });
    previous = index + match[0].length;
  }
  if (previous < template.length) parts.push({ text: template.slice(previous) });
  return parts;
}

export type CardFaces = {
  front: CardField[];
  back: CardField[];
  showFrontTitle?: boolean;
  showBackTitle?: boolean;
  templates?: Partial<Record<CardSide, string>>;
  studio?: Partial<Record<CardSide, StudioFace>>;
  quizLayout?: "classic";
};
export const defaultCardFaces: CardFaces = {
  showFrontTitle: true,
  showBackTitle: true,
  front: [{ key: "image", showName: false, expression: "" }],
  back: [{ key: "description", showName: false, expression: "" }],
};
const quizCardFaces: CardFaces = {
  ...defaultCardFaces,
  back: [],
  quizLayout: "classic",
};

export function defaultCardFacesForTree(quiz: boolean): CardFaces {
  return quiz ? quizCardFaces : defaultCardFaces;
}

function isDefaultSideOf(faces: CardFaces, side: CardSide, defaults: CardFaces): boolean {
  const titleKey = side === "front" ? "showFrontTitle" : "showBackTitle";
  return (faces[titleKey] !== false) === (defaults[titleKey] !== false) &&
    !faces.studio?.[side]?.enabled && !faces.templates?.[side]?.trim() && faces[side].length === defaults[side].length &&
    faces[side].every((field, index) =>
      field.key === defaults[side][index].key && !field.hidden && !field.showName && !field.expression,
    );
}

export function hasDefaultCardSide(faces: CardFaces, side: CardSide): boolean {
  return isDefaultSideOf(faces, side, defaultCardFaces);
}

/** Exactly the auto-generated quiz layout saved by the two preceding releases. */
export function hasPreviousQuizPreset(faces: CardFaces): boolean {
  if (faces.quizLayout === "classic") return false;
  const previous = { ...quizCardFaces, showFrontTitle: false, showBackTitle: false };
  return isDefaultSideOf(faces, "front", previous) && isDefaultSideOf(faces, "back", previous);
}

export type CardView = "grid" | "slides";
/** The existing top-level preference stays readable by older versions as the grid layout. */
export type CardFacesSettings = CardFaces & { slides?: CardFaces; linkedTo?: CardView };
export function cardFacesForView(settings: CardFacesSettings, mode: CardView): CardFaces {
  return ownCardFaces(settings, linkedCardView(settings) ?? mode);
}

function ownCardFaces(settings: CardFacesSettings, mode: CardView): CardFaces {
  const view = (mode === "slides" ? settings?.slides : undefined) ?? settings;
  const templates: CardFaces["templates"] = {};
  for (const side of ["front", "back"] as const) {
    const value = view?.templates?.[side];
    if (typeof value === "string" && value) templates[side] = value.slice(0, maxCardTemplateLength);
  }
  const studio: CardFaces["studio"] = {};
  for (const side of ["front", "back"] as const) if (view?.studio?.[side]) studio[side] = studioFace(view.studio[side]);
  return {
    ...(Object.keys(studio).length ? { studio } : {}),
    ...(Object.keys(templates).length ? { templates } : {}),
    ...(view?.quizLayout === "classic" ? { quizLayout: "classic" as const } : {}),
    front: Array.isArray(view?.front) ? view.front : defaultCardFaces.front,
    back: Array.isArray(view?.back) ? view.back : defaultCardFaces.back,
    showFrontTitle: view?.showFrontTitle !== false,
    showBackTitle: typeof view?.showBackTitle === "boolean" ? view.showBackTitle : true,
  };
}

export function linkedCardView(settings?: CardFacesSettings): CardView | undefined {
  return settings?.linkedTo === "grid" || settings?.linkedTo === "slides"
    ? settings.linkedTo : undefined;
}

export const otherCardView = (mode: CardView): CardView => mode === "grid" ? "slides" : "grid";

export function setCardViewsLinked(settings: CardFacesSettings, mode: CardView, linked: boolean): CardFacesSettings {
  const source = linkedCardView(settings);
  // A link only changes the current view's source. It must not change either
  // view's own settings, or reverse a link from the source side.
  if (source && (linked || source === mode)) return settings;
  if (!source && !linked) return settings;
  return { ...ownCardFaces(settings, "grid"), slides: ownCardFaces(settings, "slides"),
    ...(linked ? { linkedTo: otherCardView(mode) } : {}) };
}

export function snapshotCardFaces(settings: CardFacesSettings): CardFacesSettings {
  const linkedTo = linkedCardView(settings);
  return { ...ownCardFaces(settings, "grid"), slides: ownCardFaces(settings, "slides"),
    ...(linkedTo ? { linkedTo } : {}) };
}

export function copyCardSide(faces: CardFaces, from: CardSide): CardFaces {
  const to = from === "front" ? "back" : "front";
  const title = from === "front" ? faces.showFrontTitle : faces.showBackTitle;
  return { ...faces, [to]: faces[from].map((field) => ({ ...field })),
    ...(faces.studio ? { studio: { ...faces.studio, [to]: studioFace(faces.studio[from]) } } : {}),
    ...(faces.templates ? { templates: { ...faces.templates, [to]: faces.templates[from] ?? "" } } : {}),
    [to === "front" ? "showFrontTitle" : "showBackTitle"]: title !== false };
}

export function moveCardField(fields: CardField[], source: string, target: string): CardField[] {
  const from = fields.findIndex(({ key }) => key === source);
  const to = fields.findIndex(({ key }) => key === target);
  if (from < 0 || to < 0 || from === to) return fields;
  const next = [...fields];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function updateCardFacesForView(
  settings: CardFacesSettings,
  mode: CardView,
  update: (faces: CardFaces) => CardFaces,
): CardFacesSettings {
  const linkedTo = linkedCardView(settings);
  if (linkedTo && linkedTo !== mode) return settings;
  const grid = ownCardFaces(settings, "grid");
  const slides = ownCardFaces(settings, "slides");
  // Snapshot a legacy shared layout before editing either independent view.
  const next = mode === "grid" ? { ...update(grid), slides } : { ...grid, slides: update(slides) };
  return linkedTo ? { ...next, linkedTo } : next;
}

export const cardFacesPreferenceKey = (treeId?: string) =>
  "tree:" + (treeId || "none") + ":cardFaces";
export function cardFields(definitions: PropertyDefinition[], language?: string) {
  return [
    { key: "name", name: messages.name },
    { key: "description", name: messages.description },
    { key: "image", name: messages.nodeAttachment },
    { key: "color", name: messages.color },
    { key: "kind", name: messages.type },
    ...definitionColumns(definitions, "", language).map((c) => ({
      key: c.key,
      name: c.label,
    })),
  ];
}
export function cardValue(
  node: Node,
  key: string,
  language: string,
  propertyTypes?: ReadonlyMap<string, PropertyType>,
  dataDictionary?: Readonly<Record<string, string>>,
  definitions?: ReadonlyMap<string, PropertyDefinition>,
) {
  if (key === "name" || key === "description")
    return translatedTreeText(node, node[key], language, dataDictionary);
  if (!key.startsWith("p:")) return String((node as any)[key] ?? "");
  const id = key.slice(2);
  if (!propertyApplies(definitions?.get(id), node)) return "";
  const p = findNodeProperty(node.props, id);
  return p
    ? localizedPropertyValue(
        node,
        p,
        language,
        propertyTypes?.get(id),
        dataDictionary,
        definitions?.get(id),
      )
    : "";
}
export function cardExpression(
  source: string,
  node: Node,
  language: string,
  propertyTypes?: ReadonlyMap<string, PropertyType>,
  dataDictionary?: Readonly<Record<string, string>>,
  definitions?: ReadonlyMap<string, PropertyDefinition>,
  resolveMetadata?: (key: string) => string,
  resolveAdditional?: (key: string) => string | undefined,
) {
  return source.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, key: string) =>
    isCardMetadataField(key)
      ? (resolveMetadata?.(key) ?? "")
      : (resolveAdditional?.(key) ?? cardValue(node, key, language, propertyTypes, dataDictionary, definitions)),
  );
}
