"use client";
import { messages } from "../../../shared/i18n/translations";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { baseTypes, selectableTreeTypes } from "../../../domain/trees/model";
import { api } from "../../../infrastructure/browser/workspace-api";
import { useWorkspace } from "../../../workspace/context";

export default function TypesDialog() {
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
  return (
    modal === "types" && (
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
              await api("/api/workspace", { action: "type", ...typeForm });
              await workspace();
              setTypeForm({ ...typeForm, name: "" });
              setNotice(messages.typeAdded);
            });
          }}
        >
          <h3>{$tr(messages.newType)}</h3>
          <label>
            <span>{$tr(messages.name)}<RequiredMark /></span>
            <input
              required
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
              <input
                type="color"
                value={typeForm.color}
                onChange={(e) =>
                  setTypeForm({ ...typeForm, color: e.target.value })
                }
              />
            </label>
          </div>
          <label>
            {$tr(messages.baseBehavior)}
            <select
              value={typeForm.semantics}
              onChange={(e) =>
                setTypeForm({ ...typeForm, semantics: e.target.value })
              }
            >
              {selectableTreeTypes(baseTypes).map((t) => (
                <option value={t.semantics} key={t.id}>
                  <bdi>{$tr(t.name)}</bdi>
                </option>
              ))}
            </select>
          </label>
          <button className="button primary full" disabled={busy}>
            {$tr(messages.addType)}
          </button>
        </form>
      </>
    )
  );
}
