"use client";
import { WorkspaceContext } from "./workspace/context";
import { useWorkspaceController } from "./workspace/controller";
import WorkspaceScreen from "./workspace/components/WorkspaceScreen";
export default function App() {
  const workspace = useWorkspaceController();
  return (
    <WorkspaceContext.Provider value={workspace}>
      <WorkspaceScreen />
    </WorkspaceContext.Provider>
  );
}
