"use client";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import Dialog from "../../../shared/ui/Dialog";
import { ListChecks } from "lucide-react";
import { useRef, useState } from "react";
import { validateNodes } from "../../../domain/trees/model";
import { useBranchEditingState } from "../../../workspace/context";

export default function BulkActions() {
  const { multiIds, tree, commit, $tr, activeType, user, types } = useBranchEditingState();
  const dialog = useRef<HTMLDialogElement>(null);
  const [color, setColor] = useState("#4f8e71");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("private");
  const [type, setType] = useState("content");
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
        title={$tr(messages.editSelected) + ` (${multiIds.size})`}
        aria-label={$tr(messages.editSelected) + ` (${multiIds.size})`}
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
        title={$tr(messages.editSelected) + ` (${multiIds.size})`}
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
                        ...(fields.includes("done") && !isMetaTree(tree) && activeType?.semantics === "tasks" ? { done, status: done ? "done" as const : "todo" as const } : {}),
                        ...(isMetaTree(tree) && n.kind === "item" && fields.includes("visibility") ? {metaVisibility:visibility} : {}),
                        ...(isMetaTree(tree) && n.kind === "item" && fields.includes("type") ? {metaType:type} : {}),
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
            {$tr(messages.enableFieldsToApplyToAllSelected)}
          </p>
          <div className="bulk-field">
            <label className="bulk-field-title">
              <input
                type="checkbox"
                checked={fields.includes("color")}
                onChange={() => toggleField("color")}
              />
              {$tr(messages.color)}
            </label>
            <input
              aria-label={$tr(messages.color)}
              type="color"
              disabled={!fields.includes("color")}
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </div>
          {!isMetaTree(tree) && <div className="bulk-field">
            <label className="bulk-field-title">
              <input
                type="checkbox"
                checked={fields.includes("description")}
                onChange={() => toggleField("description")}
              />
              {$tr(messages.description)}
            </label>
            <textarea
              aria-label={$tr(messages.description)}
              maxLength={20000}
              disabled={!fields.includes("description")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>}
          {!isMetaTree(tree) && activeType?.semantics === "tasks" && <div className="bulk-field">
            <label className="bulk-field-title">
              <input
                type="checkbox"
                checked={fields.includes("done")}
                onChange={() => toggleField("done")}
              />
              {$tr(messages.completionStatus)}
            </label>
            <select
              aria-label={$tr(messages.completionStatus)}
              disabled={!fields.includes("done")}
              value={String(done)}
              onChange={(e) => setDone(e.target.value === "true")}
            >
              <option value="false">{$tr(messages.incomplete)}</option>
              <option value="true">{$tr(messages.complete2)}</option>
            </select>
          </div>}
          {isMetaTree(tree) && <>
            <div className="bulk-field"><label className="bulk-field-title"><input type="checkbox" checked={fields.includes("visibility")} onChange={() => toggleField("visibility")} />{$tr(messages.visibility)}</label>
              <select aria-label={$tr(messages.visibility)} disabled={!fields.includes("visibility")} value={visibility} onChange={e=>setVisibility(e.target.value)}>
                <option value="private">{$tr(messages.private)}</option><option value={user?.role === "admin" ? "public" : "requestPublic"}>{$tr(user?.role === "admin" ? messages.public : messages.requestPublication)}</option>
              </select></div>
            <div className="bulk-field"><label className="bulk-field-title"><input type="checkbox" checked={fields.includes("type")} onChange={() => toggleField("type")} />{$tr(messages.type)}</label>
              <select aria-label={$tr(messages.type)} disabled={!fields.includes("type")} value={type} onChange={e=>setType(e.target.value)}>{(types || []).map(t=><option key={t.id} value={t.id}>{$tr(t.name)}</option>)}</select></div>
          </>}
          {error && <p role="alert">{error}</p>}
          <div className="inline">
            <button className="button accent" disabled={!fields.length}>
              {$tr(messages.apply)}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => dialog.current?.close()}
            >
              {$tr(messages.cancel)}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
