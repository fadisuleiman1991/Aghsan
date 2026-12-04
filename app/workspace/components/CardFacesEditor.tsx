"use client";
import { useState } from "react";
import { useSavedState } from "../../settings-store";
import { cardFields, defaultCardFaces } from "../../lib/card-faces";
import type { CardFaces, CardField } from "../../lib/card-faces";
import { useWorkspace } from "../context";
export default function CardFacesEditor() {
  const { tree, $tr } = useWorkspace();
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
        {$tr("إظهار العنوان على الوجه الخلفي أيضًا")}
      </label>
      <p className="muted">
        {$tr(
          "اضغط اسم الخاصية لإظهارها أو إخفائها. المربع داخلها يُظهر اسم الخاصية بجانب قيمتها.",
        )}
      </p>
      {(["front", "back"] as const).map((face) => {
        const enabled = faces[face].filter((f) => f.key !== "image"),
          active =
            enabled.find((f) => f.key === expressionField[face]) || enabled[0];
        return (
          <fieldset key={face}>
            <legend>
              {$tr(face === "front" ? "الوجه الأمامي" : "الوجه الخلفي")}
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
                        aria-label={$tr("إظهار اسم الخاصية") + ": " + name}
                        title={$tr("إظهار اسم الخاصية")}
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
                <summary>{$tr("تعبير العرض (اختياري)")}</summary>
                <label>
                  {$tr("الخاصية")}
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
                  <label>
                    {$tr("تعبير العرض")}
                    <textarea
                      rows={3}
                      data-field-key={active.key}
                      maxLength={4000}
                      value={active.expression}
                      placeholder={"{{" + active.key + "}}"}
                      onChange={(e) =>
                        update(face, active.key, { expression: e.target.value })
                      }
                    />
                  </label>
                )}
                <small>
                  {$tr(
                    "اترك التعبير فارغًا لعرض قيمة الخاصية. يمكنك كتابة نص ومراجع في عدة أسطر.",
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
