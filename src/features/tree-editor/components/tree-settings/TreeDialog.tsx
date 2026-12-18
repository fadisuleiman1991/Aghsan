"use client";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { selectableTreeTypes } from "../../../../domain/trees/model";
import { useId, useState } from "react";
import FolderPickerField from "../../../library/components/FolderPickerField";
import { libraryName } from "../../../../domain/library/localized-library-name";
import { usePreferences } from "../../../preferences/preferences";
import NameTranslationFields from "../../../library/components/NameTranslationFields";
import type { NameVariants } from "../../../../domain/library/localized-library-name";
import RequiredMark from "../../../../shared/ui/RequiredMark";
import { treeExampleCopy } from "../../../../domain/trees/tree-example";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";

export default function TreeDialog() {
  const { modal, createTree, $tr, newTree, setNewTree, types, typeName, folders, newFolder, busy } =
    useWorkspace();
  const exampleDescriptionId = useId();
  const [includeExample, setIncludeExample] = useState(false);
  const [translations, setTranslations] = useState<{ source: string; variants: NameVariants }>();
  const variants = translations?.source === newTree.name ? translations.variants : {};
  const { activeLanguage } = usePreferences();
  const folderName = (folder: (typeof folders)[number]) => libraryName(folder, activeLanguage);
  const example = treeExampleCopy(newTree.type, types);
  if (modal !== "tree") return null;
  return (
    <form
      onSubmit={(event) => {
        if (busy) event.preventDefault();
        else createTree(event, !!example && includeExample, variants);
      }}
    >
      <NameTranslationFields
        name={newTree.name}
        variants={variants}
        disabled={busy}
        onChange={(language, value) =>
          setTranslations((prior) => ({
            source: newTree.name,
            variants: {
              ...(prior?.source === newTree.name ? prior.variants : {}),
              [language]: value,
            },
          }))
        }
      >
        <label>
          <span>
            {$tr(messages.treeName)}
            <RequiredMark />
          </span>
          <input
            required
            maxLength={200}
            value={newTree.name}
            onChange={(e) => setNewTree({ ...newTree, name: e.target.value })}
          />
        </label>
        <label>
          {$tr(messages.type)}
          <FieldMenu
            value={newTree.type}
            onValueChange={(fieldValue) => setNewTree({ ...newTree, type: fieldValue })}
          >
            {selectableTreeTypes(types).map((t) => (
              <option key={t.id} value={t.id}>
                {t.icon} {typeName(t)}
              </option>
            ))}
          </FieldMenu>
        </label>
        <FolderPickerField
          label={$tr(messages.folder2)}
          createLabel={$tr(messages.createNewFolder)}
          onCreate={() => newFolder(newTree.folder, true)}
          disabled={busy}
          value={newTree.folder}
          onValueChange={(fieldValue) => setNewTree({ ...newTree, folder: fieldValue })}
        >
          <option value="">{$tr(messages.mainLibrary)}</option>
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folderName(folder)}
            </option>
          ))}
        </FolderPickerField>
        {example && (
          <>
            <label className="check-label">
              <input
                type="checkbox"
                checked={includeExample}
                aria-describedby={exampleDescriptionId}
                onChange={(event) => setIncludeExample(event.target.checked)}
              />
              {$tr(example.label)}
            </label>
            <span id={exampleDescriptionId} hidden>
              {$tr(example.hint)}
            </span>
          </>
        )}
      </NameTranslationFields>
      <button className="button primary full" disabled={busy}>
        {$tr(messages.createTree)}
      </button>
    </form>
  );
}
