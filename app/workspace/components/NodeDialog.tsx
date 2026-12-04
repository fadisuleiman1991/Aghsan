"use client";
import { normalizeProperties } from "../../lib/tree-properties";
import { useWorkspace } from "../context";
import { PropertyValueFields } from "./properties";

export default function NodeDialog() {
  const {
    modal,
    draft,
    submitNode,
    $tr,
    setDraft,
    tree,
    uploadImage,
    busy,
    definitions,
  } = useWorkspace();
  let values = draft?.props || [],
    defaultError = "";
  if (modal === "node" && draft)
    try {
      values = normalizeProperties([draft], definitions)[0].props;
    } catch (e) {
      defaultError = (e as Error).message;
    }
  return (
    modal === "node" &&
    draft && (
      <form onSubmit={submitNode}>
        <div className="form-grid">
          <label>
            {$tr("الاسم")}
            <input
              required
              maxLength={200}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <label>
            {$tr("التمثيل")}
            <select
              value={draft.kind}
              onChange={(e) =>
                setDraft({ ...draft, kind: e.target.value as any })
              }
            >
              <option
                value="category"
                disabled={
                  tree?.nodes.find((n) => n.id === draft.parentId)?.kind ===
                  "item"
                }
              >
                {$tr("صنف (مجلد)")}
              </option>
              <option value="item">{$tr("عنصر (ورقة)")}</option>
            </select>
          </label>
        </div>
        <div className="form-grid">
          <label>
            {$tr("اللون")}
            <input
              type="color"
              value={draft.color}
              onChange={(e) => setDraft({ ...draft, color: e.target.value })}
            />
          </label>
          <label>
            {$tr("الصورة")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) =>
                e.target.files?.[0] && uploadImage(e.target.files[0])
              }
            />
          </label>
        </div>
        {draft.image && (
          <div className="draft-image">
            <img src={draft.image} alt={$tr("صورة العقدة")} />
            <button
              type="button"
              className="text-button danger"
              onClick={() => setDraft({ ...draft, image: "" })}
            >
              {$tr("إزالة الصورة")}
            </button>
          </div>
        )}
        <label>
          {$tr("الوصف")}
          <textarea
            rows={3}
            maxLength={20000}
            value={draft.description}
            onChange={(e) =>
              setDraft({ ...draft, description: e.target.value })
            }
          />
        </label>
        <h3>{$tr("الخصائص الخاصة")}</h3>
        <p className="muted">
          {$tr("تعريف الخصائص من إعدادات الشجرة؛ أدخل هنا قيم هذه العقدة فقط.")}
        </p>
        <PropertyValueFields
          definitions={definitions}
          value={values}
          onChange={(props) => setDraft({ ...draft, props })}
        />
        {defaultError && (
          <p role="alert" className="form-error">
            {$tr(defaultError)}
          </p>
        )}
        <button
          className="button primary full"
          disabled={busy || !!defaultError}
        >
          {$tr("اعتماد العقدة")}
        </button>
      </form>
    )
  );
}
