"use client";
import Dialog from "./ui/Dialog";
import { ListChecks } from "lucide-react";
import { useRef, useState } from "react";
import { validateNodes } from "../../lib/model";
import { useWorkspace } from "../context";

export default function BulkActions() {
  const { multiIds, tree, commit, $tr } = useWorkspace();
  const dialog = useRef<HTMLDialogElement>(null);
  const [color, setColor] = useState("#4f8e71");
  const [description, setDescription] = useState("");
  const [done, setDone] = useState(false);
  const [fields, setFields] = useState<string[]>([]);
  const [error, setError] = useState("");
  function toggleField(name: string) {
    setFields((old) =>
      old.includes(name) ? old.filter((x) => x !== name) : [...old, name],
    );
  }
  return (
    <>
      <button
        className="icon-button bulk-edit-button"
        title={$tr("تعديل المحدد") + ` (${multiIds.size})`}
        aria-label={$tr("تعديل المحدد") + ` (${multiIds.size})`}
        disabled={!multiIds.size}
        onClick={() => {
          setFields([]);
          setError("");
          dialog.current?.showModal();
        }}
      >
        <ListChecks size={18} />
      </button>
      <Dialog
        ref={dialog}
        className="bulk-dialog bulk-edit-dialog"
        onCancel={() => setError("")}
        title={$tr("تعديل المحدد") + ` (${multiIds.size})`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!tree || !fields.length) return;
            try {
              const next = validateNodes(
                tree.nodes.map((n) =>
                  multiIds.has(n.id)
                    ? {
                        ...n,
                        ...(fields.includes("color") ? { color } : {}),
                        ...(fields.includes("description")
                          ? { description }
                          : {}),
                        ...(fields.includes("done") ? { done } : {}),
                      }
                    : n,
                ),
              );
              if (commit(next)) dialog.current?.close();
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <p>
            {$tr("فعّل الحقول التي تريد تطبيقها على جميع العناصر المحددة.")}
          </p>
          <div className="bulk-field">
            <label className="bulk-field-title">
              <input
                type="checkbox"
                checked={fields.includes("color")}
                onChange={() => toggleField("color")}
              />
              {$tr("اللون")}
            </label>
            <input
              aria-label={$tr("اللون")}
              type="color"
              disabled={!fields.includes("color")}
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </div>
          <div className="bulk-field">
            <label className="bulk-field-title">
              <input
                type="checkbox"
                checked={fields.includes("description")}
                onChange={() => toggleField("description")}
              />
              {$tr("الوصف")}
            </label>
            <textarea
              aria-label={$tr("الوصف")}
              maxLength={20000}
              disabled={!fields.includes("description")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="bulk-field">
            <label className="bulk-field-title">
              <input
                type="checkbox"
                checked={fields.includes("done")}
                onChange={() => toggleField("done")}
              />
              {$tr("حالة الإنجاز")}
            </label>
            <select
              aria-label={$tr("حالة الإنجاز")}
              disabled={!fields.includes("done")}
              value={String(done)}
              onChange={(e) => setDone(e.target.value === "true")}
            >
              <option value="false">{$tr("غير منجز")}</option>
              <option value="true">{$tr("منجز")}</option>
            </select>
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="inline">
            <button className="button accent" disabled={!fields.length}>
              {$tr("تطبيق")}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => dialog.current?.close()}
            >
              {$tr("إلغاء")}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
