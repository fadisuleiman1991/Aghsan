"use client";
import ColorField from "../../../shared/ui/ColorField";
import FolderPickerField from "./FolderPickerField";
import NameTranslationFields from "./NameTranslationFields";
import { usePreferences } from "../../preferences/preferences";
import { messages } from "../../../shared/i18n/translations";
import RequiredMark from "../../../shared/ui/RequiredMark";
import {
  folderDescendants,
  folderPath,
  folderSiblings,
} from "../../../domain/library/library-folders";
import { useWorkspace } from "../../../workspace/context";
export default function FolderDialog() {
  const {
    modal,
    run,
    folderForm,
    folderRequest,
    setFolderExpanded,
    setModal,
    closeModal,
    setNewTree,
    newFolder,
    returnToParent,
    setError,
    $tr,
    setFolderForm,
    folders,
    busy,
  } = useWorkspace();
  const translations =
    folderForm.nameTranslations ??
    folders.find((folder) => folder.id === folderForm.id)?.localizedName;
  const variants = translations?.source === folderForm.name ? translations.variants : {};
  const { activeLanguage } = usePreferences();
  const fromTree = modal === "folderFromTree";
  const parentPicker = modal === "folderParent";
  if (modal !== "folder" && !fromTree && !parentPicker) return null;
  const excluded = folderForm.id ? folderDescendants(folders, folderForm.id) : new Set<string>();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        run(async () => {
          const result = await folderRequest({
            action: folderForm.id ? "updateFolder" : "folder",
            id: folderForm.id,
            name: folderForm.name,
            nameVariants: translations?.source === folderForm.name ? variants : undefined,
            color: folderForm.color,
            parent: folderForm.parent || null,
            position: folderForm.position,
          });
          if (folderForm.parent) setFolderExpanded((s) => new Set([...s, folderForm.parent]));
          if (fromTree) {
            setNewTree((draft) => ({ ...draft, folder: result.id }));
            closeModal();
          } else if (parentPicker) returnToParent(result.id);
          else setModal(null);
        });
      }}
    >
      <NameTranslationFields
        name={folderForm.name}
        variants={variants}
        disabled={busy}
        onChange={(language, value) =>
          setFolderForm((draft) => {
            const prior = draft.nameTranslations ?? translations;
            return {
              ...draft,
              nameTranslations: {
                source: draft.name,
                variants: {
                  ...(prior?.source === draft.name ? prior.variants : {}),
                  [language]: value,
                },
              },
            };
          })
        }
      >
        <label>
          <span>
            {$tr(messages.folderName)}
            <RequiredMark />
          </span>
          <input
            required
            maxLength={200}
            value={folderForm.name}
            onChange={(e) => setFolderForm({ ...folderForm, name: e.target.value })}
          />
        </label>
        <div className="form-grid">
          <label>
            {$tr(messages.folderColor)}
            <ColorField
              value={folderForm.color}
              onValueChange={(fieldValue) => setFolderForm({ ...folderForm, color: fieldValue })}
            />
          </label>
        </div>
        <FolderPickerField
          label={$tr(messages.parentFolder)}
          createLabel={$tr(messages.createNewFolder)}
          onCreate={folderForm.id ? undefined : () => newFolder(folderForm.parent, true)}
          value={folderForm.parent}
          disabled={busy}
          onValueChange={(fieldValue) => {
            const parent = fieldValue;
            setFolderForm({
              ...folderForm,
              parent,
              position: folderSiblings(folders, parent || null).filter(
                (f) => f.id !== folderForm.id,
              ).length,
            });
          }}
        >
          <option value="">{$tr(messages.mainLibrary)}</option>
          {folders
            .filter((f) => !excluded.has(f.id))
            .map((f) => (
              <option key={f.id} value={f.id}>
                {folderPath(folders, f.id, activeLanguage)}
              </option>
            ))}
        </FolderPickerField>
        {folderForm.id && (
          <p className="action-hint">{$tr(messages.changingTheParentMovesThisFolderWith)}</p>
        )}
        <button className="button primary full" disabled={busy}>
          {$tr(folderForm.id ? messages.saveFolder : messages.createFolder)}
        </button>
        {(fromTree || parentPicker) && (
          <button
            className="button full"
            type="button"
            disabled={busy}
            onClick={() => {
              setError("");
              closeModal();
            }}
          >
            {$tr(messages.backToPreviousForm)}
          </button>
        )}
      </NameTranslationFields>
    </form>
  );
}
