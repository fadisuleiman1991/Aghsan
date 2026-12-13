"use client";
import { shortcutOriginalColumn } from "../../../domain/trees/node-shortcuts";
import { usePreferences } from "../../preferences/preferences";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { messages } from "../../../shared/i18n/translations";
import { useState } from "react";
import { useSavedState } from "../../preferences/settings-store";
import { cardFacesPreferenceKey, cardFields, defaultCardFaces } from "../../../domain/trees/card-faces";
import type { CardFaces, CardField } from "../../../domain/trees/card-faces";
import { useWorkspace } from "../../../workspace/context";
import ExpressionInput from "../../../shared/ui/ExpressionInput";
export const cardFaceKeyboardGroups = ["card-front", "card-back"] as const;

export default function CardFacesEditor() {
  const { tree, $tr, builtInCardFields } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const [faces, setFaces] = useSavedState<CardFaces>(
    cardFacesPreferenceKey(tree?.id),
    defaultCardFaces,
  );
  const [expressionField, setExpressionField] = useState({
    front: "name",
    back: "description",
  });
  const fields = cardFields(tree?.propertyDefinitions || [], activeLanguage);
  const metadata = builtInCardFields ?? [];
  const allFields = [...fields, ...metadata];
  function update(
    face: "front" | "back",
    key: string,
    patch: Partial<CardField>,
  ) {
    setFaces((old) => ({
      ...old,
      [face]: old[face].map((f) => (f.key === key ? { ...f, ...patch } : f)),
    }));
  }
  return (
    <div className="card-faces-editor">
      {(["front", "back"] as const).map((face) => {
        const enabled = faces[face].filter((f) => f.key !== "image" && f.key !== shortcutOriginalColumn &&
          allFields.some(field => field.key === f.key)),
          active =
            enabled.find((f) => f.key === expressionField[face]) || enabled[0];
        const fieldChoices = (items: typeof fields) => (
          <div className="check-grid card-face-fields">
            {items.map((field) => {
              const current = faces[face].find((f) => f.key === field.key),
                name = field.key.startsWith("p:")
                  ? field.name
                  : $tr(field.name);
              return (
                <div
                  className={"card-field-chip" + (current ? " active" : "")}
                  key={field.key}
                >
                  <button
                    type="button"
                    className="card-field-toggle"
                    aria-pressed={!!current}
                    onClick={() =>
                      setFaces((old) => ({
                        ...old,
                        [face]: current
                          ? old[face].filter((f) => f.key !== field.key)
                          : [
                              ...old[face],
                              {
                                key: field.key,
                                showName: false,
                                expression: "",
                              },
                            ],
                      }))
                    }
                  >
                    {name}
                  </button>
                  {field.key !== "image" && (
                    <input
                      type="checkbox"
                      aria-label={$tr(messages.showPropertyName) + ": " + name}
                      title={$tr(messages.showPropertyName)}
                      disabled={!current}
                      checked={!!current?.showName}
                      onChange={(e) =>
                        update(face, field.key, {
                          showName: e.target.checked,
                        })
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>
        );
        return (
          <fieldset key={face} data-focus-group={cardFaceKeyboardGroups[face === "front" ? 0 : 1]}>
            <legend>
              {$tr(face === "front" ? messages.frontFace : messages.backFace)}
            </legend>
            {face === "back" && (
              <label className="check-label">
                <input type="checkbox" checked={faces.showBackTitle ?? true}
                  onChange={e => setFaces(old => ({ ...old, showBackTitle: e.target.checked }))} />
                {$tr(messages.alsoShowTheTitleOnTheBack)}
              </label>
            )}
            {fieldChoices(fields)}
            {metadata.length > 0 && <details className="card-face-metadata">
              <summary>{$tr(messages.cardBuiltInMetadata)}</summary>
              {fieldChoices(metadata)}
            </details>}
            {!!enabled.length && (
              <details className="card-face-expressions">
                <summary>{$tr(messages.displayTemplateOptional)}</summary>
                <label>
                  {$tr(messages.property)}
                  <FieldMenu
                    value={active?.key || ""}
                    onValueChange={fieldValue => setExpressionField((old) => ({
                        ...old,
                        [face]: fieldValue,
                      }))}
                  >
                    {enabled.map((f) => {
                      const label =
                        allFields.find((field) => field.key === f.key)?.name ||
                        f.key;
                      return (
                        <option key={f.key} value={f.key}>
                          {f.key.startsWith("p:") ? label : $tr(label)}
                        </option>
                      );
                    })}
                  </FieldMenu>
                </label>
                {active && (
                  <ExpressionInput
                    key={active.key}
                    label={$tr(messages.displayTemplate)}
                    rows={3}
                    fieldKey={active.key}
                    maxLength={4000}
                    value={active.expression}
                    placeholder={"{{" + active.key + "}}"}
                    onChange={(expression) => update(face, active.key, { expression })}
                    references={allFields.map(({ key, name }) => ({
                      key, label: key.startsWith("p:") ? name : $tr(name),
                    }))}
                  />
                )}
              </details>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
