"use client";
import { WorkspaceContext } from "../src/workspace/context";
import { useWorkspaceController } from "../src/workspace/controller";
import WorkspaceScreen from "../src/workspace/components/WorkspaceScreen";
export default function App() {
  const workspace = useWorkspaceController();
  return (
    <WorkspaceContext.Provider value={workspace}>
      <WorkspaceScreen />
    </WorkspaceContext.Provider>
  );
}
