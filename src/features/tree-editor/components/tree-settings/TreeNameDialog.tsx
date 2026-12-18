"use client";
import { useState } from "react";
import { useWorkspace } from "../../../../workspace/context";
import { messages } from "../../../../shared/i18n/translations";
import NameField from "../../../../shared/ui/NameField";
import NameTranslationFields from "../../../library/components/NameTranslationFields";
import type { LocalizedLibraryName } from "../../../../domain/library/localized-library-name";

export default function TreeNameDialog() {
  const { tree, trees, owned, busy, $tr, setTree, setDirty, setModal } = useWorkspace();
  const [name, setName] = useState(tree?.name ?? "");
  const [translation, setTranslation] = useState<LocalizedLibraryName | undefined>(
    () => tree?.localizedName ?? trees.find((entry) => entry.id === tree?.id)?.localizedName,
  );
  if (!tree || !owned) return null;
  const variants = translation?.source === name.trim() ? translation.variants : {};
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim() || busy) return;
        setTree({ ...tree, name: name.trim(), localizedName: { source: name.trim(), variants } });
        setDirty(true);
        setModal(null);
      }}
    >
      <NameTranslationFields
        name={name}
        variants={variants}
        disabled={busy}
        onChange={(language, value) =>
          setTranslation((prior) => ({
            source: name.trim(),
            variants: {
              ...(prior?.source === name.trim() ? prior.variants : {}),
              [language]: value,
            },
          }))
        }
      >
        <NameField
          label={$tr(messages.treeName)}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <button className="button primary full" disabled={busy}>
          {$tr(messages.saveChanges)}
        </button>
      </NameTranslationFields>
    </form>
  );
}
