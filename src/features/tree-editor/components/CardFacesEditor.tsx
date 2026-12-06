"use client";
import { messages } from "../../../shared/i18n/translations";
import { useState } from "react";
import { useSavedState } from "../../preferences/settings-store";
import { cardFields, defaultCardFaces } from "../../../domain/trees/card-faces";
import type { CardFaces, CardField } from "../../../domain/trees/card-faces";
import { useNodeEditingState } from "../../../workspace/context";
import ExpressionInput from "../../../shared/ui/ExpressionInput";
export default function CardFacesEditor() {
  const { tree, $tr } = useNodeEditingState();
  const [faces, setFaces] = useSavedState<CardFaces>(
    "tree:" + (tree?.id || "none") + ":cardFaces",
    defaultCardFaces,
  );
  const [expressionField, setExpressionField] = useState({
    front: "name",
    back: "description",
  });
  const fields = cardFields(tree?.propertyDefinitions || []);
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
      <label className="check-label">
        <input
          type="checkbox"
          checked={faces.showBackTitle ?? true}
          onChange={(e) =>
            setFaces((old) => ({ ...old, showBackTitle: e.target.checked }))
          }
        />
        {$tr(messages.alsoShowTheTitleOnTheBack)}
      </label>
      <p className="muted">
        {$tr(
          messages.clickAPropertyToShowOrHide,
        )}
      </p>
      {(["front", "back"] as const).map((face) => {
        const enabled = faces[face].filter((f) => f.key !== "image"),
          active =
            enabled.find((f) => f.key === expressionField[face]) || enabled[0];
        return (
          <fieldset key={face}>
            <legend>
              {$tr(face === "front" ? messages.frontFace : messages.backFace)}
            </legend>
            <div className="check-grid card-face-fields">
              {fields.map((field) => {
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
            {!!enabled.length && (
              <details className="card-face-expressions">
                <summary>{$tr(messages.displayTemplateOptional)}</summary>
                <label>
                  {$tr(messages.property)}
                  <select
                    value={active?.key || ""}
                    onChange={(e) =>
                      setExpressionField((old) => ({
                        ...old,
                        [face]: e.target.value,
                      }))
                    }
                  >
                    {enabled.map((f) => {
                      const label =
                        fields.find((field) => field.key === f.key)?.name ||
                        f.key;
                      return (
                        <option key={f.key} value={f.key}>
                          {f.key.startsWith("p:") ? label : $tr(label)}
                        </option>
                      );
                    })}
                  </select>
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
                    references={fields.map(({ key, name }) => ({
                      key, label: key.startsWith("p:") ? name : $tr(name),
                    }))}
                  />
                )}
                <small>
                  {$tr(
                    messages.leaveTheTemplateEmptyToShowThe,
                  )}
                </small>
              </details>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
