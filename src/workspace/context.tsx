"use client";
import type { ReactNode } from "react";
import type { WorkspaceState } from "./state/define-feature";
import {
  Accounts,
  Administration,
  Assistant,
  Backups,
  Drafts,
  Export,
  Import,
  Library,
  Preferences,
} from "./state/workflows";
import { NodeCards, TreePresentation } from "./state/tree-presentation";
import { BranchEditing, NodeEditing, TreeControls } from "./state/tree-editing";
import { WorkspaceShell } from "./state/workspace-shell";

export {
  useAccountsState,
  useAdministrationState,
  useAssistantState,
  useBackupsState,
  useDraftsState,
  useExportState,
  useImportState,
  useLibraryState,
  usePreferencesState,
} from "./state/workflows";
export {
  useNodeCardsState,
  useTreePresentationState,
} from "./state/tree-presentation";
export {
  useBranchEditingState,
  useNodeEditingState,
  useTreeControlsState,
} from "./state/tree-editing";
export { useWorkspaceShellState } from "./state/workspace-shell";

const features = [
  Accounts,
  Administration,
  Assistant,
  Backups,
  BranchEditing,
  Drafts,
  Export,
  Import,
  Library,
  NodeCards,
  NodeEditing,
  Preferences,
  TreeControls,
  TreePresentation,
  WorkspaceShell,
];

export function WorkspaceProviders({
  value,
  children,
}: {
  value: WorkspaceState;
  children: ReactNode;
}) {
  return features.reduceRight<ReactNode>(
    (body, feature) => feature.provide(value, body),
    children,
  );
}
