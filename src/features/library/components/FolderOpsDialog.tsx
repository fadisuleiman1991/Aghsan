"use client";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import { Archive, ArchiveRestore, FolderPlus, Pencil, Trash2 } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import BranchMovement from "../../tree-editor/components/node-actions/BranchMovement";
export default function FolderOpsDialog() {
  const { confirmAction } = useAppPrompts();
  const {
    modal,
    $tr,
    folderForm,
    folders,
    run,
    folderRequest,
    setModal,
    openChildModal,
    setFolderForm,
    newFolder,
    busy,
  } = useWorkspace();
  const folder = folders.find((f) => f.id === folderForm.id);
  if (modal !== "folderOps" || !folder) return null;
  function edit() {
    setFolderForm({
      id: folder!.id,
      name: folder!.name,
      parent: folder!.parent || "",
      color: folder!.color,
      position: folder!.sort_order,
    });
    openChildModal("folder");
  }
  return (
    <div className="operation-menu embedded">
      <h3 className="folder-menu-name">
        <span className="folder-color-dot" style={{ background: folder.color }} />
        <bdi>{folder.name}</bdi>
      </h3>
      <BranchMovement id={"folder:"+folder.id} library labeled/>
      <ActionButton disabled={busy} onClick={() => newFolder(folder.id)}>
        <FolderPlus />
        {$tr(messages.addSubfolder)}
      </ActionButton>
      <ActionButton disabled={busy} onClick={edit}>
        <Pencil />
        {$tr(messages.editNameAndColor)}
      </ActionButton>
      <ActionButton
        disabled={busy}
        onClick={() =>
          run(async () => {
            await folderRequest({
              action: "archiveLibraryItem",
              kind: "folder",
              id: folder.id,
              archived: folder.archived !== 1,
            });
            setModal(null);
          })
        }
      >
        {folder.archived === 1 ? <ArchiveRestore /> : <Archive />}
        {$tr(folder.archived === 1 ? messages.libraryUnarchiveItem : messages.libraryArchiveItem)}
      </ActionButton>
      <ActionButton
        disabled={busy}
        className="danger"
        onClick={async () => {
          if (
            await confirmAction($tr(messages.deleteTheFolderAndMoveItsContents), true, {
              submitLabel: $tr(messages.deleteFolderKeepContents),
            })
          )
            run(async () => {
              await folderRequest({ action: "deleteFolder", id: folder.id });
              setModal(null);
            });
        }}
      >
        <Trash2 />
        {$tr(messages.deleteFolderKeepContents)}
      </ActionButton>
    </div>
  );
}
