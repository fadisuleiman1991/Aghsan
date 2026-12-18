"use client";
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
  return (
    <WorkspaceContext.Provider value={workspace}>
      <TaskCollaborationLayer>
        <WorkspaceScreen />
      </TaskCollaborationLayer>
    </WorkspaceContext.Provider>
  );
}
