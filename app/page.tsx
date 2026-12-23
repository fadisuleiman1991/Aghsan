"use client";
import { useEffect } from "react";
import { usePreferences } from "../src/features/preferences/preferences";
import { WorkspaceContext } from "../src/workspace/context";
import { useWorkspaceController } from "../src/workspace/controller";
import { AppPrompts } from "../src/shared/ui/AppPrompts";
import { TaskCollaborationLayer } from "../src/features/tree-editor/components/tasks/TaskCollaboration";
import WorkspaceScreen from "../src/workspace/components/WorkspaceScreen";
export default function App() {
  return (
    <AppPrompts>
      <AppWorkspace />
    </AppPrompts>
  );
}
function AppWorkspace() {
  const workspace = useWorkspaceController();
  const { finishWorkspaceStartup } = usePreferences();
  useEffect(() => {
    if (!workspace.loading) finishWorkspaceStartup();
  }, [workspace.loading, finishWorkspaceStartup]);
  return (
    <WorkspaceContext.Provider value={workspace}>
      <TaskCollaborationLayer>
        <WorkspaceScreen />
      </TaskCollaborationLayer>
    </WorkspaceContext.Provider>
  );
}
