"use client";
import { useState } from "react";
import { messages } from "../../../shared/i18n/translations";
import CountLabel from "../../../shared/ui/CountLabel";
import ImportDestination from "./ImportDestination";
import ImportOptions from "./ImportOptions";
import TreeTranslationOption from "../../tree-editor/components/TreeTranslationOption";
import { flatten } from "../../../domain/trees/model";
import { useImportState } from "../../../workspace/context";

export default function ImportPreviewDialog() {
  const { modal, importFlow } = useImportState();
  const { importNodes, importSource } = importFlow;
  return modal === "importPreview" && (importNodes || importSource) ? <ImportPreviewContent /> : null;
}

function ImportPreviewContent() {
  const [automaticTranslation, setAutomaticTranslation] = useState(false);
  const { tree, $tr, busy, importFlow } = useImportState();
  const {
    importTarget, importParent, importSource, importImageCount, importNeedsPreview,
    refreshPreview, importNodes, importName, setImportName, confirmImport,
  } = importFlow;
  return (
    <div>
      <ImportDestination />
      <ImportOptions />
      {!!importSource && (
        <button
          className="button full"
          disabled={busy}
          onClick={refreshPreview}
        >
          {$tr(messages.updatePreview)}
        </button>
      )}
      {importNeedsPreview && (
        <p role="status">{$tr(messages.updateThePreviewBeforeCreatingTheTree)}</p>
      )}
      {!!importImageCount && (
        <p>
          {importImageCount} {$tr(messages.embeddedImageSWillBeUploadedOn)}
        </p>
      )}
      {importTarget !== "current" && (
        <>
          <label>
            {$tr(messages.treeName)}
            <input
              value={importName}
              onChange={(e) => setImportName(e.target.value)}
              required
            />
          </label>
        </>
      )}
      <p>
        <CountLabel count={importNodes?.length || 0} label={$tr(messages.nodes)} />
      </p>
      <div className="import-preview">
        {flatten(importNodes || [])
          .slice(0, 200)
          .map(({ node, depth }) => (
            <div
              key={node.id}
              style={{ paddingInlineStart: Math.min(depth, 20) * 16 }}
            >
              {node.kind === "category" ? "▣" : "•"} <bdi>{node.name}</bdi>
            </div>
          ))}
        {(importNodes?.length || 0) > 200 && (
          <small>
            {$tr(messages.previewShowsTheFirst200NodesThe)}
          </small>
        )}
      </div>
      <TreeTranslationOption checked={automaticTranslation} onChange={setAutomaticTranslation} disabled={busy} />
      <button
        type="button"
        className="button primary full"
        disabled={
          busy ||
          (importTarget !== "current" && !importName.trim()) ||
          (importTarget === "current" &&
            !!importParent &&
            tree?.nodes.find((n) => n.id === importParent)?.kind === "item" &&
            !!importNodes?.some(
              (n) => !n.parentId && n.kind === "category",
            )) ||
          importNeedsPreview ||
          !importNodes?.length
        }
        onClick={() => confirmImport(automaticTranslation)}
      >
        {importTarget === "current"
          ? $tr(messages.insertIntoTree)
          : $tr(messages.createTreeFromData)}
      </button>
    </div>
  );
}
