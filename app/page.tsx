"use client";
import { WorkspaceProviders } from "../src/workspace/context";
import { useWorkspaceController } from "../src/workspace/controller";
import WorkspaceScreen from "../src/workspace/components/WorkspaceScreen";
export default function App() {
  const workspace = useWorkspaceController();
  return (
    <WorkspaceProviders value={workspace}>
      <WorkspaceScreen />
    </WorkspaceProviders>
  );
}
