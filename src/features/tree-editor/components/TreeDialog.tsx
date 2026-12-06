"use client";
import { useId, useState } from "react";
import { supportsQuizExample } from "../../../domain/trees/quiz-example";
import { messages } from "../../../shared/i18n/translations";
import { useTreeControlsState } from "../../../workspace/context";

export default function TreeDialog() {
  const {
    modal,
    createTree,
    $tr,
    newTree,
    setNewTree,
    types,
    typeName,
    folders,
    busy,
  } = useTreeControlsState();
  const [includeExample, setIncludeExample] = useState(false);
  const exampleDescriptionId = useId();
  const offerExample = supportsQuizExample(newTree.type, types);
  return (
    modal === "tree" && (
      <form onSubmit={(event) => createTree(event, offerExample && includeExample)}>
        <label>
          {$tr(messages.treeName)}
          <input
            required
            maxLength={200}
            value={newTree.name}
            onChange={(e) => setNewTree({ ...newTree, name: e.target.value })}
          />
        </label>
        <label>
          {$tr(messages.type)}
          <select
            value={newTree.type}
            onChange={(e) => {
              setIncludeExample(false);
              setNewTree({ ...newTree, type: e.target.value });
            }}
          >
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.icon} {typeName(t)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {$tr(messages.folder2)}
          <select
            value={newTree.folder}
            onChange={(e) => setNewTree({ ...newTree, folder: e.target.value })}
          >
            <option value="">{$tr(messages.mainLibrary)}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                <bdi>{f.name}</bdi>
              </option>
            ))}
          </select>
        </label>
        {offerExample && <>
          <label className="check-label">
            <input type="checkbox" checked={includeExample}
              aria-describedby={exampleDescriptionId}
              onChange={(event) => setIncludeExample(event.target.checked)} />
            {$tr(messages.quizExampleAdd)}
          </label>
          <p id={exampleDescriptionId} className="muted">{$tr(messages.quizExampleHint)}</p>
        </>}
        <p className="muted">
          {$tr(messages.newTreesArePrivatePublicAccessRequires)}
        </p>
        <button className="button primary full" disabled={busy}>
          {$tr(messages.createTree)}
        </button>
      </form>
    )
  );
}
