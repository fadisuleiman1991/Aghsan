"use client";
import { useState } from "react";
import { baseTypes } from "../../domain/trees/model";
import { usePreferences } from "../preferences/preferences";
import { useSettings } from "../preferences/settings-store";
import { useTreeEditor } from "../tree-editor/hooks/useTreeEditor";
import { useTreePresentation } from "../tree-editor/hooks/useTreePresentation";
import { useViewFormatting } from "../tree-editor/hooks/useViewFormatting";
import { useBranchMovement } from "../tree-editor/movement/useBranchMovement";
import { useNodeForm } from "../tree-editor/node-form/useNodeForm";
import type { WorkspaceController } from "../../workspace/context";
import { useDialogNavigation } from "../../workspace/hooks/useDialogNavigation";
import type { Run } from "../../workspace/contracts";
import { makeTrainingTree, trainingOwner } from "./training-tour";

const demoUser = { id: trainingOwner, email: "", role: "user", must_change: 0, email_verified: 0 };
const noClipboardIds = new Set<string>();

/** Reuses the editor and display hooks without wiring account, storage, sync, or uploads. */
export function useTrainingTree() {
  const { t: $tr } = usePreferences();
  const preferences = useSettings();
  const dialogs = useDialogNavigation();
  const [error, setError] = useState("");
  const [gridColumns, setGridColumns] = useState(0);
  const [autoGridColumns, setAutoGridColumns] = useState<number | undefined>(1);
  const [showProps, setShowProps] = useState(true);
  const [desktopInspectorCollapsed, setDesktopInspectorCollapsed] = useState(true);
  const activeType = baseTypes[0];
  const editor = useTreeEditor(demoUser, setError, undefined, () => makeTrainingTree($tr));
  const presentation = useTreePresentation(editor.tree, baseTypes, trainingOwner);
  const movement = useBranchMovement({ ...editor, ...presentation, setError });
  const formatting = useViewFormatting(editor.tree?.id);
  const run: Run = async (work) => {
    try {
      setError("");
      await work();
      return true;
    } catch (e) {
      setError(String(e));
      return false;
    }
  };
  const form = useNodeForm({
    ...editor,
    ...presentation,
    ...dialogs,
    busy: false,
    activeColor: activeType.color,
    run,
    setError,
    $tr,
  });
  const current = editor.tree?.nodes.find((node) => node.id === presentation.selected) ?? null;
  const workspace = {
    ...editor,
    ...presentation,
    ...formatting,
    ...movement,
    ...dialogs,
    ...form,
    $tr,
    preferences,
    error,
    setError,
    current,
    activeType,
    types: baseTypes,
    user: demoUser,
    busy: false,
    clipboard: null,
    clipboardIds: noClipboardIds,
    gridColumns,
    setGridColumns,
    autoGridColumns,
    setAutoGridColumns,
    showProps,
    setShowProps,
    inspectorSize: 25,
    desktopInspectorCollapsed,
    setDesktopInspectorCollapsed,
    toggleFavoriteForNode: presentation.toggleFavorite,
    toggleBranchForNode: presentation.toggle,
    typeName: (type: { name: string }) => $tr(type.name),
    uploadImage: async () => undefined,
  } satisfies Partial<WorkspaceController>;
  // Only training surfaces consume this deliberately restricted controller. There are no
  // fallback actions pointing at the surrounding account or its workspace.
  return { ...workspace, context: workspace as unknown as WorkspaceController };
}
