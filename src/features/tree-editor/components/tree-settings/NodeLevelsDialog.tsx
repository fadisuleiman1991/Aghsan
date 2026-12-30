"use client";
import { useState, useId } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { messages as m } from "../../../../shared/i18n/translations";
import { defaultNodeLevels, levelIdFor, nodeLevelNameConflict, type NodeLevel } from "../../../../domain/trees/node-levels";
import { canonicalListName, newDuplicateListName } from "../../../../domain/trees/unique-list-name";
import { definitionEntries } from "../../../../domain/properties/tree-properties";
import FieldActionRow from "../../../../shared/ui/FieldActionRow";
import ActionButton from "../../../../shared/ui/ActionButton";
import LabelTranslations from "../../../../shared/ui/LabelTranslations";
import RequiredMark from "../../../../shared/ui/RequiredMark";
import { useWorkspace } from "../../../../workspace/context";

export default function NodeLevelsDialog() {
  const fieldId = useId();
  const { $tr, tree, canEdit, busy, commitNodeLevels, closeModal } = useWorkspace();
  const baseName = (id: string) =>
    id === "category" ? $tr(m.categoryFolder) : id === "item" ? $tr(m.itemLeaf) : "";
  const [levels, setLevels] = useState<NodeLevel[]>(() =>
    (tree?.nodeLevels ?? defaultNodeLevels).map((level) => ({
      ...level,
      label: level.label ?? baseName(level.id),
    })),
  );
  const used = new Set(tree?.nodes.map(levelIdFor));
  const propertyLevels = new Set(
    definitionEntries(tree?.propertyDefinitions ?? []).flatMap(
      ({ definition }) => definition.levelIds ?? [],
    ),
  );
  const levelsForSave=(rows:NodeLevel[])=>rows.map(level=>({
    ...level,label:level.label===baseName(level.id)&&level.localizedName?.source!==level.label?undefined:level.label,
  }));
  const previousLevels=tree?.nodeLevels??defaultNodeLevels;
  const visibleNames=(rows:readonly NodeLevel[])=>rows.map(level=>({id:level.id,name:level.label??baseName(level.id)}));
  const nameConflict=nodeLevelNameConflict(levelsForSave(levels),previousLevels)
    ?? newDuplicateListName(visibleNames(levels),visibleNames(previousLevels));
  function reordered(index: number, offset: number) {
    const target = index + offset;
    if (target < 0 || target >= levels.length) return;
    const next = [...levels];
    [next[index], next[target]] = [next[target], next[index]];
    if (
      next.findIndex((level) => level.id === "category") <
      next.findIndex((level) => level.id === "item")
    )
      return next;
  }
  if (!tree || !canEdit) return null;
  return (
    <form
      className="dialog-form"
      onSubmit={(event) => {
        event.preventDefault();
        if(nameConflict)return;
        if(commitNodeLevels(levelsForSave(levels)))
          closeModal();
      }}
    >
      <LabelTranslations
        rows={levels.map((level) => ({ ...level, name: level.label ?? "" }))}
        label={m.nodeLevelName}
        limit={100}
        disabled={busy}
        validateUpdates={apply=>nodeLevelNameConflict(levelsForSave(levels.map(row=>({...row,localizedName:apply(row.id,row.label??"",row.localizedName)}))),tree.nodeLevels??defaultNodeLevels)?m.duplicateNamedEntry:undefined}
        onChange={(apply) =>
          setLevels((rows) =>
            rows.map((row) => ({
              ...row,
              localizedName: apply(row.id, row.label ?? "", row.localizedName),
            })),
          )
        }
      />
      {levels.map((level, index) => {
        const earlier = reordered(index, -1),
          later = reordered(index, 1);
        const locked =
          level.id === "category" ||
          level.id === "item" ||
          used.has(level.id) ||
          propertyLevels.has(level.id);
        const invalid=!!nameConflict&&[level.label??"",...Object.values(level.localizedName?.variants??{})].some(name=>canonicalListName(name)===canonicalListName(nameConflict));
        return (
          <FieldActionRow key={level.id} id={fieldId + level.id} label={<>{$tr(m.nodeLevelName)} {index + 1}<RequiredMark /></>}>
              <input
                id={fieldId + level.id}
                required
                maxLength={100}
                value={level.label ?? ""}
                aria-invalid={invalid||undefined}
                aria-describedby={invalid?fieldId+"-duplicate":undefined}
                onChange={(event) => {
                  const label = event.target.value;
                  setLevels((previous) =>
                    previous.map((entry) => (entry.id === level.id ? { ...entry, label } : entry)),
                  );
                }}
              />

            <ActionButton
              type="button"
              className="icon-button"
              disabled={!earlier}
              onClick={() => earlier && setLevels(earlier)}
              aria-label={$tr(m.systemLayoutEarlier, level.label ?? "")}
            >
              <ArrowUp size={17} />
            </ActionButton>
            <ActionButton
              type="button"
              className="icon-button"
              disabled={!later}
              onClick={() => later && setLevels(later)}
              aria-label={$tr(m.systemLayoutLater, level.label ?? "")}
            >
              <ArrowDown size={17} />
            </ActionButton>
            <ActionButton
              type="button"
              className="icon-button"
              disabled={locked}
              onClick={() => setLevels(levels.filter((row) => row.id !== level.id))}
              aria-label={$tr(m.deleteNodeLevel) + ": " + (level.label ?? "")}
            >
              <Trash2 size={17} />
            </ActionButton>
          </FieldActionRow>
        );
      })}
      {nameConflict&&<p id={fieldId+"-duplicate"} className="form-error compact-field-error" role="alert">{$tr(m.duplicateNamedEntry)}</p>}
      <div className="inline" data-operation-group="">
        <ActionButton
          type="button"
          disabled={levels.length >= 50}
          onClick={() => setLevels([...levels, { id: crypto.randomUUID(), label: "" }])}
        >
          <Plus size={17} />
          {$tr(m.addNodeLevel)}
        </ActionButton>
        <ActionButton type="submit" className="primary" disabled={busy||!!nameConflict}>
          {$tr(m.apply)}
        </ActionButton>
      </div>
    </form>
  );
}
