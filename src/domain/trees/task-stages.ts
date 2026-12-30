import {
  libraryName,
  normalizeLocalizedName,
  type LocalizedLibraryName,
} from "../library/localized-library-name";
import { newDuplicateLocalizedListName } from "./unique-list-name";
import { dictionary, messages } from "../../shared/i18n/translations";
import { isTaskStatus, taskLabels, taskStatus, type TaskStatus } from "./tasks";

export const maxExtraTaskStages = 12;
export const maxTaskStageName = 70;
export type ExtraTaskStage = { id: string; name: string };
export type TaskStages = {
  order?: string[];
  labels: Partial<Record<TaskStatus, string>>;
  localizedNames?: Record<string, LocalizedLibraryName>;
  before: ExtraTaskStage[];
  after: ExtraTaskStage[];
};
export type TaskStage = {
  id: string;
  name?: string;
  localizedName?: LocalizedLibraryName;
  status: TaskStatus;
};
export type TaskStageNode = { status?: TaskStatus; done?: boolean; taskStageId?: string };
export const emptyTaskStages: TaskStages = { labels: {}, before: [], after: [] };
export const isExtraTaskStageId = (id: unknown): id is string =>
  typeof id === "string" && /^stage-[a-f0-9-]{36}$/.test(id);

export function taskStageNameConflict(config: TaskStages | undefined, previous?: TaskStages) {
  const rows=(value:TaskStages|undefined)=>orderedTaskStages(value).map(stage=>{
    if(stage.name?.trim() || !isTaskStatus(stage.id))return {id:stage.id,name:stage.name??"",localizedName:stage.localizedName};
    const name=taskLabels[stage.status];
    return {id:stage.id,name,localizedName:{source:name,variants:dictionary[name]}};
  });
  return newDuplicateLocalizedListName(rows(config),rows(previous));
}
export function validateTaskStages(input: unknown, previous?: TaskStages | true): TaskStages | undefined {
  if (input == null) return undefined;
  const bad = () => {
    throw Error(messages.invalidTaskStages);
  };
  if (typeof input !== "object" || Array.isArray(input)) return bad();
  const raw = input as Partial<TaskStages>;
  if (
    !raw.labels ||
    typeof raw.labels !== "object" ||
    Array.isArray(raw.labels) ||
    !Array.isArray(raw.before) ||
    !Array.isArray(raw.after) ||
    raw.before.length + raw.after.length > maxExtraTaskStages
  )
    return bad();
  const labels: TaskStages["labels"] = {};
  for (const [status, value] of Object.entries(raw.labels)) {
    if (!isTaskStatus(status) || typeof value !== "string" || value.length > maxTaskStageName)
      return bad();
    if (value.trim()) labels[status] = value.trim();
  }
  const ids = new Set<string>();
  const extra = (rows: ExtraTaskStage[]) =>
    rows.map((row) => {
      if (
        !row ||
        !isExtraTaskStageId(row.id) ||
        ids.has(row.id) ||
        typeof row.name !== "string" ||
        !row.name.trim() ||
        row.name.length > maxTaskStageName
      )
        return bad();
      ids.add(row.id);
      return { id: row.id, name: row.name.trim() };
    });
  const before = extra(raw.before),
    after = extra(raw.after);
  const config: TaskStages = { labels, before, after };
  const expected = new Set(["todo", "inProgress", "done", "blocked", ...ids]);
  if (raw.order !== undefined) {
    if (
      !Array.isArray(raw.order) ||
      raw.order.length !== expected.size ||
      new Set(raw.order).size !== expected.size ||
      raw.order.some((id) => !expected.has(id))
    )
      return bad();
    Object.assign(config, taskStageBuckets({ ...config, order: raw.order }));
  }
  const names = Object.fromEntries(
    orderedTaskStages(config).flatMap((stage) => {
      if (!stage.name || !raw.localizedNames || !Object.hasOwn(raw.localizedNames, stage.id))
        return [];
      const local = normalizeLocalizedName(
        raw.localizedNames[stage.id],
        stage.name,
        maxTaskStageName,
      );
      return local ? [[stage.id, local]] : [];
    }),
  );
  if (Object.keys(names).length) config.localizedNames = names;
  if(previous!==true && taskStageNameConflict(config,previous))
    throw Error(messages.duplicateNamedEntry);
  return before.length || after.length || Object.keys(labels).length ? config : undefined;
}

export function readTaskStages(raw: string | null | undefined): TaskStages | undefined {
  if (!raw) return undefined;
  try {
    return validateTaskStages(JSON.parse(raw),true);
  } catch {
    return undefined;
  }
}

// Older saves may contain an order that moved basic stages. Restore their
// fixed positions without losing custom-stage names, IDs, or relative order.
function taskStageBuckets(config: TaskStages): Pick<TaskStages, "before" | "after"> {
  if (!config.order) return { before: config.before, after: config.after };
  const extras = new Map([...config.before, ...config.after].map((stage) => [stage.id, stage]));
  const before: ExtraTaskStage[] = [],
    after: ExtraTaskStage[] = [];
  let bucket = before;
  for (const id of config.order) {
    if (id === "inProgress") bucket = after;
    const stage = extras.get(id);
    if (stage) {
      bucket.push(stage);
      extras.delete(id);
    }
  }
  for (const stage of extras.values())
    (config.before.some((initial) => initial.id === stage.id) ? before : after).push(stage);
  return { before, after };
}

export function orderedTaskStages(config: TaskStages | undefined): TaskStage[] {
  const builtIn = (status: TaskStatus): TaskStage => ({
    id: status,
    status,
    name: config?.labels[status],
  });
  const extra = (rows: ExtraTaskStage[]): TaskStage[] =>
    rows.map((row) => ({ ...row, status: "inProgress" }));
  const { before, after } = taskStageBuckets(config ?? emptyTaskStages);
  return [
    builtIn("todo"),
    ...extra(before),
    builtIn("inProgress"),
    ...extra(after),
    builtIn("done"),
    builtIn("blocked"),
  ].map((stage) => {
    const localizedName = config?.localizedNames?.[stage.id];
    return localizedName ? { ...stage, localizedName } : stage;
  });
}

export function insertTaskStage(config: TaskStages, stage: ExtraTaskStage): TaskStages {
  const { before, after } = taskStageBuckets(config);
  if (before.length + after.length >= maxExtraTaskStages) return config;
  return { ...config, order: undefined, before, after: [...after, stage] };
}

export function deleteTaskStage(config: TaskStages, id: string): TaskStages {
  if (!isExtraTaskStageId(id)) return config;
  const { before, after } = taskStageBuckets(config);
  return {
    ...config,
    order: undefined,
    before: before.filter((stage) => stage.id !== id),
    after: after.filter((stage) => stage.id !== id),
  };
}

export function canReorderTaskStage(from: string, to: string) {
  return isExtraTaskStageId(from) && (to === "inProgress" || isExtraTaskStageId(to)) && from !== to;
}

export function reorderTaskStage(config: TaskStages, from: string, to: string): TaskStages {
  if (!canReorderTaskStage(from, to)) return config;
  const order = orderedTaskStages(config).map((stage) => stage.id);
  const a = order.indexOf(from),
    b = order.indexOf(to);
  if (a < 0 || b < 0) return config;
  order.splice(a, 1);
  order.splice(b, 0, from);
  return { ...config, order: undefined, ...taskStageBuckets({ ...config, order }) };
}

export function restoreRemovedTaskStages<T extends TaskStageNode & { kind: string }>(
  nodes: T[],
  previous: TaskStages | undefined,
  next: TaskStages | undefined,
): T[] {
  const retained = new Set(orderedTaskStages(next).map((stage) => stage.id));
  const removed = new Set(
    orderedTaskStages(previous)
      .filter((stage) => !retained.has(stage.id))
      .map((stage) => stage.id),
  );
  if (!removed.size) return nodes;
  const inProgress: TaskStage = { id: "inProgress", status: "inProgress" };
  return nodes.map((node) =>
    node.kind === "item" && node.taskStageId && removed.has(node.taskStageId)
      ? assignTaskStage(node, inProgress)
      : node,
  );
}

export const taskStageTitle = (
  stage: TaskStage,
  translate: (key: string) => string,
  language = "",
) =>
  stage.name
    ? libraryName({ name: stage.name, localizedName: stage.localizedName }, language)
    : translate(taskLabels[stage.status]);

export function currentTaskStage(node: TaskStageNode, stages: readonly TaskStage[]): TaskStage {
  const status = taskStatus(node);
  return (
    (status === "inProgress" && node.taskStageId
      ? stages.find((stage) => stage.id === node.taskStageId && stage.status === status)
      : undefined) ?? stages.find((stage) => stage.id === status)!
  );
}

export function assignTaskStage<T extends TaskStageNode>(node: T, stage: TaskStage): T {
  return {
    ...node,
    status: stage.status,
    done: stage.status === "done",
    taskStageId: isExtraTaskStageId(stage.id) ? stage.id : undefined,
  };
}

export function groupTaskStages<T extends TaskStageNode & { kind: string }>(
  nodes: readonly T[],
  stages: readonly TaskStage[],
  limit = nodes.length,
) {
  const columns = stages.map((stage) => ({ stage, nodes: [] as T[], total: 0 }));
  const byId = new Map(columns.map((column) => [column.stage.id, column]));
  let visible = 0;
  for (const node of nodes) {
    if (node.kind !== "item" || ("shortcutTo" in node && node.shortcutTo)) continue;
    const column = byId.get(currentTaskStage(node, stages).id)!;
    column.total++;
    if (visible++ < limit) column.nodes.push(node);
  }
  return columns;
}

export function moveTasksToStage<T extends TaskStageNode & { id: string; kind: string }>(
  nodes: readonly T[],
  ids: ReadonlySet<string>,
  stage: TaskStage,
  stages: readonly TaskStage[],
): T[] {
  return nodes.map((node) =>
    node.kind === "item" &&
    !("shortcutTo" in node && node.shortcutTo) &&
    ids.has(node.id) &&
    currentTaskStage(node, stages).id !== stage.id
      ? assignTaskStage(node, stage)
      : node,
  );
}
