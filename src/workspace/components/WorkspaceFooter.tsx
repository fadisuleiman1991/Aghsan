"use client";
import { messages } from "../../shared/i18n/translations";
import { useWorkspace } from "../context";

export default function WorkspaceFooter() {
  const { owned, $tr, dirty, tree } = useWorkspace();
  if (!tree) return null;
  return (
    <div className="workspace-footer">
      <span>
        {owned
          ? $tr(messages.useSaveToPersistChanges)
          : $tr(messages.youCanSaveAPrivateCopyOf)}
      </span>
      <span>
        {dirty
          ? $tr(messages.youHaveUnsavedChanges)
          : $tr(messages.savedVersion) + tree.version}
      </span>
    </div>
  );
}
