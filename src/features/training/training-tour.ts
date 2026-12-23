import { baseTypes, type Node, type Tree } from "../../domain/trees/model";
import { messages } from "../../shared/i18n/translations";
import type { Translate } from "../../workspace/contracts";

export const trainingOwner = "aghsan-training";
export const trainingTreeId = "aghsan-training-tree";
export const movedNodeId = "training-camera";
export const targetFolderId = "training-packing";
export const closedBranchId = "training-trail";
export const tourGroups = [
  { title: messages.trainingGroupLibrary, steps: ["library", "types", "workspace", "expand"] },
  {
    title: messages.trainingGroupEditing,
    steps: ["selection", "add", "edit", "move", "history", "branches"],
  },
  {
    title: messages.trainingGroupDisplay,
    steps: ["views", "table", "grid", "slides", "search", "favorite", "saved", "format"],
  },
  { title: messages.trainingGroupSpecial, steps: ["tasks", "quiz", "media", "translations"] },
  { title: messages.trainingGroupData, steps: ["import", "export", "sharing"] },
  {
    title: messages.trainingGroupAccount,
    steps: ["account", "preferences", "advanced", "system", "privacy"],
  },
] as const;
export type Lesson = (typeof tourGroups)[number]["steps"][number];
export type TourStep = "intro" | Lesson | "done";
export const tourSteps: readonly TourStep[] = [
  "intro",
  ...tourGroups.flatMap((group) => [...group.steps]),
  "done",
];
export const requiredViews = ["table", "grid", "slides"] as const;

export function tourPosition(step: TourStep) {
  const groupIndex = tourGroups.findIndex((group) =>
    (group.steps as readonly TourStep[]).includes(step),
  );
  const group = tourGroups[groupIndex];
  const steps: readonly TourStep[] = group?.steps ?? [];
  return { group, groupIndex, stepIndex: steps.indexOf(step) };
}

export function previousGroupStep(step: TourStep): TourStep {
  const { groupIndex } = tourPosition(step);
  return step === "done"
    ? tourGroups.at(-1)!.steps[0]
    : groupIndex > 0
      ? tourGroups[groupIndex - 1].steps[0]
      : "intro";
}

export function nextGroupStep(step: TourStep): TourStep {
  const { groupIndex } = tourPosition(step);
  if (step === "done") return "done";
  return tourGroups[groupIndex + 1]?.steps[0] ?? "done";
}

export function previousStep(step: TourStep): TourStep {
  return tourSteps[Math.max(tourSteps.indexOf(step) - 1, 0)];
}

export function lessonCopy(t: Translate, step: TourStep): readonly [string, string] {
  const pairs: Record<TourStep, readonly [string, string]> = {
    intro: [messages.trainingIntroTitle, messages.trainingIntro],
    library: [messages.trainingLibraryTitle, messages.trainingLibraryHint],
    types: [messages.trainingTypesTitle, messages.trainingTypesHint],
    workspace: [messages.trainingWorkspaceTitle, messages.trainingWorkspaceHint],
    expand: [messages.trainingExpand, messages.trainingExpandHint],
    selection: [messages.trainingSelectionTitle, messages.trainingSelectionHint],
    add: [messages.trainingAdd, messages.trainingAddHint],
    edit: [messages.trainingEditTitle, messages.trainingEditHint],
    move: [messages.trainingMove, messages.trainingMoveHint],
    history: [messages.trainingHistoryTitle, messages.trainingHistoryHint],
    branches: [messages.trainingBranchesTitle, messages.trainingBranchesHint],
    views: [messages.trainingViews, messages.trainingViewsHint],
    table: [messages.trainingTableTitle, messages.trainingTableHint],
    grid: [messages.trainingGridTitle, messages.trainingGridHint],
    slides: [messages.trainingSlidesTitle, messages.trainingSlidesHint],
    search: [messages.trainingSearch, messages.trainingSearchHint],
    favorite: [messages.trainingFavoriteTitle, messages.trainingFavoriteHint],
    saved: [messages.trainingSavedTitle, messages.trainingSavedHint],
    format: [messages.trainingFormatTitle, messages.trainingFormatHint],
    tasks: [messages.trainingTasksTitle, messages.trainingTasksHint],
    quiz: [messages.trainingQuizTitle, messages.trainingQuizHint],
    media: [messages.trainingMediaTitle, messages.trainingMediaHint],
    translations: [messages.trainingTranslationsTitle, messages.trainingTranslationsHint],
    import: [messages.trainingImportTitle, messages.trainingImportHint],
    export: [messages.trainingExportTitle, messages.trainingExportHint],
    sharing: [messages.trainingSharingTitle, messages.trainingSharingHint],
    account: [messages.accountSettings, messages.trainingAccountHint],
    preferences: [messages.trainingPreferencesTitle, messages.trainingPreferencesHint],
    advanced: [messages.trainingAdvancedTitle, messages.trainingAdvancedHint],
    system: [messages.advancedManagementTrees, messages.trainingSystemHint],
    privacy: [messages.trainingPrivacyTitle, messages.trainingPrivacyHint],
    done: [messages.trainingDone, messages.trainingDoneHint],
  };
  const hints: Partial<Record<TourStep, string[]>> = {
    expand: [t(messages.trainingTrail)],
    add: [t(messages.applyNode)],
    edit: [t(messages.editNode), t(messages.applyNode)],
    move: [t(messages.trainingCamera), t(messages.trainingPacking)],
    search: [t(messages.trainingWater)],
  };
  return [t(pairs[step][0]), t(pairs[step][1], ...(hints[step] ?? []))];
}

export function makeTrainingTree(t: Translate): Tree {
  const node = (
    id: string,
    parentId: string | null,
    kind: Node["kind"],
    name: string,
    order: number,
  ): Node => ({
    id,
    parentId,
    kind,
    name: t(name),
    order,
    color: baseTypes[0].color,
    image: "",
    description: kind === "item" ? t(messages.trainingDemoNote) : "",
    props: [],
  });
  return {
    id: trainingTreeId,
    name: t(messages.trainingDemoTitle),
    type: "content",
    owner: trainingOwner,
    folder: null,
    visibility: "private",
    pending: 0,
    version: 0,
    updated: 0,
    propertyDefinitions: [],
    nodes: [
      node("training-plan", null, "category", messages.trainingPlan, 0),
      node(targetFolderId, null, "category", messages.trainingPacking, 1),
      node(movedNodeId, null, "item", messages.trainingCamera, 2),
      node("training-breakfast", "training-plan", "item", messages.trainingBreakfast, 0),
      node(closedBranchId, "training-plan", "category", messages.trainingTrail, 1),
      node("training-map", closedBranchId, "item", messages.trainingMap, 0),
      node("training-water", targetFolderId, "item", messages.trainingWater, 0),
    ],
  };
}

export function nextStep(step: TourStep): TourStep {
  return tourSteps[Math.min(tourSteps.indexOf(step) + 1, tourSteps.length - 1)];
}
