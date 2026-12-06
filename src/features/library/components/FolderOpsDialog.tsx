"use client";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import { FolderPlus, Pencil, Trash2 } from "lucide-react";
import { useLibraryState } from "../../../workspace/context";
export default function FolderOpsDialog() {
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
  } = useLibraryState();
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
        <span
          className="folder-color-dot"
          style={{ background: folder.color }}
        />
        <bdi>{folder.name}</bdi>
      </h3>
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
        className="danger"
        onClick={() => {
          if (
            confirm(
              $tr(
                messages.deleteTheFolderAndMoveItsContents,
              ),
            )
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
