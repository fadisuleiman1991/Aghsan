"use client";
import { baseTypes } from "../../lib/model";
import { api } from "../api";
import { useWorkspace } from "../context";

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
          {types.map((t) => (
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
              setNotice($tr("تمت إضافة النوع."));
            });
          }}
        >
          <h3>{$tr("نوع جديد")}</h3>
          <label>
            {$tr("الاسم")}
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
              {$tr("الأيقونة")}
              <input
                maxLength={6}
                value={typeForm.icon}
                onChange={(e) =>
                  setTypeForm({ ...typeForm, icon: e.target.value })
                }
              />
            </label>
            <label>
              {$tr("اللون")}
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
            {$tr("السلوك الأساسي")}
            <select
              value={typeForm.semantics}
              onChange={(e) =>
                setTypeForm({ ...typeForm, semantics: e.target.value })
              }
            >
              {baseTypes.map((t) => (
                <option value={t.semantics} key={t.id}>
                  <bdi>{t.name}</bdi>
                </option>
              ))}
            </select>
          </label>
          <button className="button primary full" disabled={busy}>
            {$tr("إضافة النوع")}
          </button>
        </form>
      </>
    )
  );
}
