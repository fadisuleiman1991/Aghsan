"use client";
import { createContext, useContext } from "react";
import type { useWorkspaceController } from "./controller";
export type WorkspaceController = ReturnType<typeof useWorkspaceController> & {
  /** Read-only synthetic workspace can offer checkboxes without generic edits. */
  selectionOnly?: boolean;
  layoutHistory?: {
    canSave: boolean;
    canUndo: boolean;
    canRedo: boolean;
    save: () => boolean;
    undo: () => void;
    redo: () => void;
  };
};
export const WorkspaceContext = createContext<WorkspaceController | null>(null);
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw Error("Workspace provider missing");
  // Embedded/system workspaces that use the legacy owner capability retain it.
  return value.canEdit == null ? { ...value, canEdit: value.owned } : value;
}
