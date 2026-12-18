"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { messages as m } from "../../../../shared/i18n/translations";
import {
  normalizeRelationTypes,
  validateNodeRelations,
  type RelationType,
} from "../../../../domain/trees/node-relations";
import ActionButton from "../../../../shared/ui/ActionButton";
import LabelTranslations from "../../../../shared/ui/LabelTranslations";
import RequiredMark from "../../../../shared/ui/RequiredMark";
import { useWorkspace } from "../../../../workspace/context";

export default function NodeRelationsDialog() {
  const { $tr, tree, canEdit, busy, commitRelationTypes, closeModal } = useWorkspace();
  const [types, setTypes] = useState<RelationType[]>(() => tree?.relationTypes ?? []);
  const [error, setError] = useState("");
  if (!tree || !canEdit) return null;
  const used = new Set(
    tree.nodes.flatMap((node) => [
      node.relationTypeId,
      ...(node.allowedChildRelationTypeIds ?? []),
      ...(node.allowedParentRelationTypeIds ?? []),
    ]),
  );
  return (
    <form
      className="dialog-form"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          validateNodeRelations(tree.nodes, normalizeRelationTypes(types));
        } catch (error) {
          setError((error as Error).message);
          return;
        }
        if (commitRelationTypes(types)) closeModal();
      }}
    >
      <LabelTranslations
        rows={types.map((type) => ({ ...type, name: type.label }))}
        label={m.relationTypeLabel}
        limit={100}
        disabled={busy}
        onChange={(apply) =>
          setTypes((rows) =>
            rows.map((row) => ({
              ...row,
              localizedName: apply(row.id, row.label, row.localizedName),
            })),
          )
        }
      />
      <p className="action-hint">{$tr(m.relationTypesHelp)}</p>
      {types.map((type, i) => (
        <div key={type.id} className="inline" data-operation-group="">
          <label style={{ flex: "1 1 10rem", minWidth: 0 }}>
            <span>
              {$tr(m.relationTypeLabel)} {i + 1}
              <RequiredMark />
            </span>
            <input
              required
              maxLength={100}
              value={type.label}
              onChange={(event) => {
                const label = event.target.value;
                setError("");
                setTypes((rows) =>
                  rows.map((row) => (row.id === type.id ? { ...row, label } : row)),
                );
              }}
            />
          </label>
          <ActionButton
            type="button"
            className="icon-button"
            disabled={used.has(type.id)}
            aria-label={$tr(m.deleteSelected) + ": " + type.label}
            title={used.has(type.id) ? $tr(m.invalidRelationType) : undefined}
            onClick={() => {
              setError("");
              setTypes((rows) => rows.filter((row) => row.id !== type.id));
            }}
          >
            <Trash2 size={17} />
          </ActionButton>
        </div>
      ))}
      {error && (
        <p className="form-error" role="alert">
          {$tr(error)}
        </p>
      )}
      <div className="inline" data-operation-group="">
        <ActionButton
          type="button"
          disabled={types.length >= 50}
          onClick={() => setTypes((rows) => [...rows, { id: crypto.randomUUID(), label: "" }])}
        >
          <Plus size={17} />
          {$tr(m.addRelationType)}
        </ActionButton>
        <ActionButton type="submit" className="primary" disabled={busy}>
          {$tr(m.apply)}
        </ActionButton>
      </div>
    </form>
  );
}
