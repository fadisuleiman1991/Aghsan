"use client";
import { messages } from "../../../shared/i18n/translations";
import {
  folderDescendants,
  folderPath,
  folderSiblings,
} from "../../../domain/library/library-folders";
import { useLibraryState } from "../../../workspace/context";
export default function FolderDialog() {
  const {
    modal,
    run,
    folderForm,
    folderRequest,
    setFolderExpanded,
    setModal,
    $tr,
    setFolderForm,
    folders,
    busy,
  } = useLibraryState();
  if (modal !== "folder") return null;
  const excluded = folderForm.id
    ? folderDescendants(folders, folderForm.id)
    : new Set<string>();
  const siblings = folderSiblings(folders, folderForm.parent || null).filter(
    (f) => f.id !== folderForm.id,
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await folderRequest({
            action: folderForm.id ? "updateFolder" : "folder",
            id: folderForm.id,
            name: folderForm.name,
            color: folderForm.color,
            parent: folderForm.parent || null,
            position: folderForm.position,
          });
          if (folderForm.parent)
            setFolderExpanded((s) => new Set([...s, folderForm.parent]));
          setModal(null);
        });
      }}
    >
      <label>
        {$tr(messages.folderName)}
        <input
          required
          maxLength={200}
          value={folderForm.name}
          onChange={(e) =>
            setFolderForm({ ...folderForm, name: e.target.value })
          }
        />
      </label>
      <div className="form-grid">
        <label>
          {$tr(messages.folderColor)}
          <input
            type="color"
            value={folderForm.color}
            onChange={(e) =>
              setFolderForm({ ...folderForm, color: e.target.value })
            }
          />
        </label>
      </div>
      <label>
        {$tr(messages.parentFolder)}
        <select
          value={folderForm.parent}
          onChange={(e) =>
            setFolderForm({
              ...folderForm,
              parent: e.target.value,
              position: folderSiblings(folders, e.target.value || null).filter(
                (f) => f.id !== folderForm.id,
              ).length,
            })
          }
        >
          <option value="">{$tr(messages.mainLibrary)}</option>
          {folders
            .filter((f) => !excluded.has(f.id))
            .map((f) => (
              <option key={f.id} value={f.id}>
                {folderPath(folders, f.id)}
              </option>
            ))}
        </select>
      </label>
      <p className="muted">
        {$tr(messages.changingTheParentMovesThisFolderWith)}
      </p>
      <button className="button primary full" disabled={busy}>
        {$tr(folderForm.id ? messages.saveFolder : messages.createFolder)}
      </button>
    </form>
  );
}
