"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { messages as m } from "../../../../shared/i18n/translations";
import { defaultNodeLevels, levelIdFor, type NodeLevel } from "../../../../domain/trees/node-levels";
import { definitionColumns } from "../../../../domain/properties/tree-properties";
import ActionButton from "../../../../shared/ui/ActionButton";
import LabelTranslations from "../../../../shared/ui/LabelTranslations";
import RequiredMark from "../../../../shared/ui/RequiredMark";
import { useWorkspace } from "../../../../workspace/context";

export default function NodeLevelsDialog() {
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
    definitionColumns(tree?.propertyDefinitions ?? []).flatMap(
      ({ definition }) => definition.levelIds ?? [],
    ),
  );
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
        if (
          commitNodeLevels(
            levels.map((level) => ({
              ...level,
              label:
                level.label === baseName(level.id) && level.localizedName?.source !== level.label
                  ? undefined
                  : level.label,
            })),
          )
        )
          closeModal();
      }}
    >
      <LabelTranslations
        rows={levels.map((level) => ({ ...level, name: level.label ?? "" }))}
        label={m.nodeLevelName}
        limit={100}
        disabled={busy}
        onChange={(apply) =>
          setLevels((rows) =>
            rows.map((row) => ({
              ...row,
              localizedName: apply(row.id, row.label ?? "", row.localizedName),
            })),
          )
        }
      />
      <p className="action-hint">{$tr(m.nodeLevelsHelp)}</p>
      {levels.map((level, index) => {
        const earlier = reordered(index, -1),
          later = reordered(index, 1);
        const locked =
          level.id === "category" ||
          level.id === "item" ||
          used.has(level.id) ||
          propertyLevels.has(level.id);
        return (
          <div key={level.id} className="inline" data-operation-group="">
            <label style={{ flex: "1 1 10rem", minWidth: 0 }}>
              <span>
                {$tr(m.nodeLevelName)} {index + 1}
                <RequiredMark />
              </span>
              <input
                required
                maxLength={100}
                value={level.label ?? ""}
                onChange={(event) => {
                  const label = event.target.value;
                  setLevels((previous) =>
                    previous.map((entry) => (entry.id === level.id ? { ...entry, label } : entry)),
                  );
                }}
              />
            </label>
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
          </div>
        );
      })}
      <div className="inline" data-operation-group="">
        <ActionButton
          type="button"
          disabled={levels.length >= 50}
          onClick={() => setLevels([...levels, { id: crypto.randomUUID(), label: "" }])}
        >
          <Plus size={17} />
          {$tr(m.addNodeLevel)}
        </ActionButton>
        <ActionButton type="submit" className="primary" disabled={busy}>
          {$tr(m.apply)}
        </ActionButton>
      </div>
    </form>
  );
}
