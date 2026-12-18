import { messages } from "../../shared/i18n/translations";
import type { Node } from "./model";

export const taskStates = ["todo", "inProgress", "done", "blocked"] as const;
export type TaskStatus = (typeof taskStates)[number];
export const taskLabels = {
  todo: messages.taskTodo,
  inProgress: messages.taskInProgress,
  done: messages.taskDone,
  blocked: messages.taskBlocked,
} satisfies Record<TaskStatus, string>;
export const defaultTaskEffects = { strikeDone: true, redBlocked: true };

export const isTaskStatus = (status: unknown): status is TaskStatus =>
  taskStates.some((state) => state === status);
export const taskStatus = (node: Pick<Node, "status" | "done">) =>
  node.status ?? (node.done ? "done" : "todo");

export const taskAssigneeColumn = "taskAssignee";
export const isAssignableTask = (node: Node) => node.kind === "item" && !node.shortcutTo;
