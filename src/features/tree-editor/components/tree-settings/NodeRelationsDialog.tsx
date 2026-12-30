"use client";
import { useState, useId } from "react";
import { Plus, Trash2 } from "lucide-react";
import { messages as m } from "../../../../shared/i18n/translations";
import {
  normalizeRelationTypes,
  relationTypeNameConflict,
  validateNodeRelations,
  type RelationType,
} from "../../../../domain/trees/node-relations";
import {canonicalListName} from "../../../../domain/trees/unique-list-name";
import FieldActionRow from "../../../../shared/ui/FieldActionRow";
import ActionButton from "../../../../shared/ui/ActionButton";
import LabelTranslations from "../../../../shared/ui/LabelTranslations";
import RequiredMark from "../../../../shared/ui/RequiredMark";
import { useWorkspace } from "../../../../workspace/context";

export default function NodeRelationsDialog() {
  const fieldId = useId();
  const { $tr, tree, canEdit, busy, commitRelationTypes, closeModal } = useWorkspace();
  const [types, setTypes] = useState<RelationType[]>(() => tree?.relationTypes ?? []);
  const [error, setError] = useState("");
  if (!tree || !canEdit) return null;
  const nameConflict=relationTypeNameConflict(types,tree.relationTypes??[]);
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
        if(nameConflict)return;
        try {
          validateNodeRelations(tree.nodes, normalizeRelationTypes(types,tree.relationTypes));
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
        validateUpdates={apply=>relationTypeNameConflict(types.map(row=>({...row,localizedName:apply(row.id,row.label,row.localizedName)})),tree.relationTypes??[])?m.duplicateRelationType:undefined}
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
      {types.map((type, i) => {
        const invalid=!!nameConflict&&[type.label,...Object.values(type.localizedName?.variants??{})].some(name=>canonicalListName(name)===canonicalListName(nameConflict));
        return <FieldActionRow key={type.id} id={fieldId + type.id} label={<>{$tr(m.relationTypeLabel)} {i + 1}<RequiredMark /></>}>
            <input
                id={fieldId + type.id}
              required
              maxLength={100}
              value={type.label}
              aria-invalid={invalid||undefined}
              aria-describedby={invalid?fieldId+"-duplicate":undefined}
              onChange={(event) => {
                const label = event.target.value;
                setError("");
                setTypes((rows) =>
                  rows.map((row) => (row.id === type.id ? { ...row, label } : row)),
                );
              }}
            />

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
          </FieldActionRow>;
      })}
      {nameConflict&&<p id={fieldId+"-duplicate"} role="alert" className="form-error compact-field-error">{$tr(m.duplicateRelationType)}</p>}
      {error && !nameConflict && (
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
        <ActionButton type="submit" className="primary" disabled={busy||!!nameConflict}>
          {$tr(m.apply)}
        </ActionButton>
      </div>
    </form>
  );
}
