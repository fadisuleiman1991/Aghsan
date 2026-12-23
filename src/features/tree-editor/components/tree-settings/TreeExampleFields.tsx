"use client";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import {
  exampleLimits,
  normalizeExampleOptions,
  type ExampleValueType,
  type TreeExampleOptions,
} from "../../../../domain/trees/configurable-tree-example";
import { messages as m } from "../../../../shared/i18n/translations";

type ExampleDraft = {
  [K in keyof TreeExampleOptions]: K extends "valueType" ? ExampleValueType : number | "";
};
type CountField = Exclude<keyof TreeExampleOptions, "valueType">;

export default function TreeExampleFields({
  draft,
  disabled,
  setDraft,
  t,
}: {
  draft: ExampleDraft;
  disabled: boolean;
  setDraft: (draft: ExampleDraft) => void;
  t: (message: string) => string;
}) {
  const nodes = Number(draft.nodes) || 1;
  const depth = Number(draft.depth) || 1;
  const fields: { key: CountField; label: string; min: number; max: number }[] = [
    { key: "nodes", label: m.sampleNodeCount, min: 1, max: exampleLimits.nodes },
    { key: "depth", label: m.sampleDepth, min: 1, max: Math.min(exampleLimits.depth, nodes) },
    { key: "properties", label: m.samplePropertyCount, min: 0, max: exampleLimits.properties },
    { key: "relations", label: m.sampleRelationCount, min: 0, max: depth > 1 ? nodes - 1 : 0 },
    { key: "shortcuts", label: m.sampleShortcutCount, min: 0, max: Math.max(0, nodes - depth) },
  ];
  function updateCount(field: CountField, value: string) {
    if (!value) {
      setDraft({ ...draft, [field]: "" });
      return;
    }
    const next = { ...draft, [field]: Number(value) };
    if (field !== "nodes" && field !== "depth") {
      setDraft(next);
      return;
    }
    // Shrinking the tree lowers the legal depth and link/shortcut counts.
    const normalized = normalizeExampleOptions({
      ...next,
      nodes: Number(next.nodes),
      depth: Number(next.depth),
      properties: Number(next.properties),
      relations: Number(next.relations),
      shortcuts: Number(next.shortcuts),
    });
    setDraft({
      ...next,
      ...(field === "nodes" && next.depth !== "" ? { depth: normalized.depth } : {}),
      ...(next.relations !== "" ? { relations: normalized.relations } : {}),
      ...(next.shortcuts !== "" ? { shortcuts: normalized.shortcuts } : {}),
    });
  }
  return (
    <div className="form-grid">
      {fields.map(({ key, label, min, max }) => (
        <label key={key}>
          <span>{t(label)}</span>
          <input
            type="number"
            step={1}
            required
            disabled={disabled}
            min={min}
            max={max}
            name={key}
            value={draft[key]}
            onChange={(event) => updateCount(key, event.target.value)}
          />
        </label>
      ))}
      <label>
        <span>{t(m.sampleValueType)}</span>
        <FieldMenu
          value={draft.valueType}
          disabled={disabled}
          onValueChange={(value) => {
            if (value === "mixed" || value === "text" || value === "number")
              setDraft({ ...draft, valueType: value });
          }}
        >
          <option value="mixed">{t(m.sampleValueMixed)}</option>
          <option value="text">{t(m.sampleValueText)}</option>
          <option value="number">{t(m.sampleValueNumber)}</option>
        </FieldMenu>
      </label>
    </div>
  );
}

export type { ExampleDraft };
