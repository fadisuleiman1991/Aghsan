"use client";
import { useMemo, useState } from "react";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { messages } from "../../../shared/i18n/translations";
import CountLabel from "../../../shared/ui/CountLabel";
import ImportDestination from "./ImportDestination";
import ImportOptions from "./ImportOptions";
import DataTranslationEditor from "../../../shared/ui/DataTranslationEditor";
import { inferDefinitions } from "../../../domain/properties/tree-properties";
import type { NameVariants } from "../../../domain/library/localized-library-name";
import { importTranslationFields, importTranslationKey, applyImportTranslations, readImportTranslation } from "../import-translations";
import { flatten } from "../../../domain/trees/model";
import { useWorkspace } from "../../../workspace/context";

export default function ImportPreviewDialog() {
  const { modal, importFlow } = useWorkspace();
  const { importNodes, importSource } = importFlow;
  return modal === "importPreview" && (importNodes || importSource) ? <ImportPreviewContent /> : null;
}

function ImportPreviewContent() {
  const [entries, setEntries] = useState<Record<string, NameVariants>>({});
  const { tree, $tr, busy, importFlow } = useWorkspace();
  const {
    importTarget, importParent, importSource, importImageCount, importNeedsPreview,
    refreshPreview, importNodes, importDefinitions, importName, setImportName, confirmImport,
  } = importFlow;
  const definitions = useMemo(() => importDefinitions ?? inferDefinitions(importNodes || []), [importDefinitions, importNodes]);
  const nodesById = useMemo(() => new Map(importNodes?.map((node) => [node.id, node])), [importNodes]);
  const fields = useMemo(() => importTranslationFields(importNodes || [], definitions,
    importTarget !== "current" ? importName : "", $tr), [importNodes, definitions, importTarget, importName, $tr]);
  function save() {
    return confirmImport(importNodes && Object.keys(entries).length
      ? applyImportTranslations(nodesById, definitions, fields, entries) : undefined);
  }
  return (
    <DataTranslationEditor fields={fields} disabled={busy || importNeedsPreview || !importNodes?.length}
      initiallyOpen={importFlow.importTranslationsOpen}
      read={(field, language) => entries[importTranslationKey(field)]?.[language] ??
        readImportTranslation(field, language, nodesById, definitions)}
      apply={(edits) => setEntries((prior) => {
        const next = { ...prior };
        for (const { field, code, value } of edits) {
          const key = importTranslationKey(field);
          next[key] = { ...next[key], [code]: value.trim() };
        }
        return next;
      })}>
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
            <span>{$tr(messages.treeName)}<RequiredMark /></span>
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
        onClick={save}
      >
        {importTarget === "current"
          ? $tr(messages.insertIntoTree)
          : $tr(messages.createTreeFromData)}
      </button>
    </DataTranslationEditor>
  );
}
