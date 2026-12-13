"use client";
import ColorField from "../../../shared/ui/ColorField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { useState } from "react";
import NameTranslationFields from "../../library/components/NameTranslationFields";
import type { LocalizedLibraryName } from "../../../domain/library/localized-library-name";
import { messages } from "../../../shared/i18n/translations";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { baseTypes, selectableTreeTypes } from "../../../domain/trees/model";
import { api } from "../../../infrastructure/browser/workspace-api";
import { useWorkspace } from "../../../workspace/context";

export default function TypesDialog({ desktop = false }: { desktop?: boolean }) {
  const {
    modal,
    types,
    typeName,
    $tr,
    run,
    typeForm,
    workspace,
    setTypeForm,
    setNotice,
    busy,
  } = useWorkspace();
  const [translations, setTranslations] = useState<LocalizedLibraryName>();
  const variants = translations?.source === typeForm.name ? translations.variants : undefined;
  if (modal !== "types") return null;
  const content = (
    <>
      <div className="type-list">
        {selectableTreeTypes(types).map((t) => (
          <div key={t.id}>
            <span style={{ color: t.color }}>{t.icon}</span>
            <strong>{typeName(t)}</strong>
            <small>
              {$tr(
                baseTypes.find((b) => b.semantics === t.semantics)?.name ||
                  "",
              )}
            </small>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api("/api/workspace", { action: "type", ...typeForm, nameVariants: desktop ? variants : undefined });
            await workspace();
            setTypeForm({ ...typeForm, name: "" });
            setTranslations(undefined);
            setNotice(messages.typeAdded);
          });
        }}
      >
        <h3>{$tr(messages.newType)}</h3>
        <label>
          <span>{$tr(messages.name)}<RequiredMark /></span>
          <input
            required
            maxLength={desktop ? 100 : undefined}
            value={typeForm.name}
            onChange={(e) =>
              setTypeForm({ ...typeForm, name: e.target.value })
            }
          />
        </label>
        <div className="form-grid">
          <label>
            {$tr(messages.icon)}
            <input
              maxLength={6}
              value={typeForm.icon}
              onChange={(e) =>
                setTypeForm({ ...typeForm, icon: e.target.value })
              }
            />
          </label>
          <label>
            {$tr(messages.color)}
            <ColorField
              value={typeForm.color}
              onValueChange={fieldValue => setTypeForm({ ...typeForm, color: fieldValue })}
            />
          </label>
        </div>
        <label>
          {$tr(messages.baseBehavior)}
          <FieldMenu
            value={typeForm.semantics}
            onValueChange={fieldValue => setTypeForm({ ...typeForm, semantics: fieldValue })}
          >
            {selectableTreeTypes(baseTypes).map((t) => (
              <option value={t.semantics} key={t.id}>
                <bdi>{$tr(t.name)}</bdi>
              </option>
            ))}
          </FieldMenu>
        </label>
        <button className="button primary full" disabled={busy}>
          {$tr(messages.addType)}
        </button>
      </form>
    </>
  );
  return desktop ? (
    <NameTranslationFields name={typeForm.name} variants={variants ?? {}} disabled={busy || !typeForm.name.trim()}
      onChange={(code, value) => setTranslations(prior => ({
        source: typeForm.name, variants: { ...(prior?.source === typeForm.name ? prior.variants : {}), [code]: value },
      }))}>
      {content}
    </NameTranslationFields>
  ) : content;
}
