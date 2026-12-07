"use client";
import { GitBranch, LogOut, X } from "lucide-react";
import { messages } from "../../shared/i18n/translations";
import ActionButton from "../../shared/ui/ActionButton";
import { useWorkspace } from "../context";

export default function WorkspaceActionConfirmation() {
  const {
    $tr, modal, user, busy, protect, closeModal, setModal, logout, openMetaTree,
  } = useWorkspace();
  if (!user || (modal !== "confirmLogout" && modal !== "confirmMetaTree")) return null;

  const exiting = modal === "confirmLogout";
  const Icon = exiting ? LogOut : GitBranch;
  function proceed() {
    if (busy) return;
    if (!exiting && !protect()) return;
    setModal(null);
    if (exiting) logout();
    else openMetaTree();
  }

  return (
    <>
      <p>{$tr(exiting ? messages.confirmWorkspaceLogout : messages.confirmOpenMetaTree)}</p>
      <div className="operation-menu embedded">
        <ActionButton disabled={busy} onClick={closeModal}>
          <X aria-hidden="true" />
          {$tr(messages.cancel)}
        </ActionButton>
        <ActionButton disabled={busy} onClick={proceed}>
          <Icon aria-hidden="true" />
          {$tr(exiting ? messages.logOut : messages.openAdvancedManagementTree)}
        </ActionButton>
      </div>
    </>
  );
}
