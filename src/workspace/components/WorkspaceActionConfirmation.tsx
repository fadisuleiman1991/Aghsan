"use client";
import { messages } from "../../shared/i18n/translations";
import ConfirmationContent from "../../shared/ui/ConfirmationContent";
import { useWorkspace } from "../context";

export default function WorkspaceActionConfirmation() {
  const { $tr, modal, user, busy, protect, closeModal, setModal, logout, openMetaTree } =
    useWorkspace();
  if (!user || (modal !== "confirmLogout" && modal !== "confirmMetaTree")) return null;

  const exiting = modal === "confirmLogout";
  function proceed() {
    if (busy) return;
    if (!exiting && !protect()) return;
    setModal(null);
    if (exiting) logout();
    else openMetaTree();
  }

  return (
    <ConfirmationContent
      question={$tr(exiting ? messages.confirmWorkspaceLogout : messages.confirmOpenMetaTree)}
      confirmLabel={$tr(exiting ? messages.logOut : messages.openAdvancedManagementTree)}
      cancelLabel={$tr(messages.cancel)}
      busy={busy}
      onConfirm={proceed}
      onCancel={closeModal}
    />
  );
}
