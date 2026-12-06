"use client";
import { createContext, useContext } from "react";
import type { useWorkspaceController } from "./controller";
export type WorkspaceController = ReturnType<typeof useWorkspaceController>;
export const WorkspaceContext = createContext<WorkspaceController | null>(null);
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw Error("Workspace provider missing");
  return value;
}
