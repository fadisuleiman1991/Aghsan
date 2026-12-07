"use client";

import RequiredMark from "../../../shared/ui/RequiredMark";
import DataTranslationEditor from "../../../shared/ui/DataTranslationEditor";
import { findTranslation, nodeTranslationFields, updateNodeTranslation } from "../../../domain/trees/manual-data-translations";
import { findNodeProperty } from "../../../domain/properties/localized-tree-properties";
import NodeTypeFields from "./NodeTypeFields";
import { messages } from "../../../shared/i18n/translations";
import { children, descendants } from "../../../domain/trees/model";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { normalizeProperties } from "../../../domain/properties/tree-properties";
import { useWorkspace } from "../../../workspace/context";
import { PropertyValueFields } from "./properties";
import MediaPreview from "./MediaPreview";

export default function NodeDialog() {
  const {
    modal,
    draft,
    submitNode,
    $tr,
    setDraft,
    tree,
    uploadImage,
    busy,
    definitions,
    types,
    user,
  } = useWorkspace();
  const childNodes = tree && draft ? children(tree.nodes, draft.id) : [];
  let values = draft?.props || [],
    defaultError = "";
  if (modal === "node" && draft)
    try {
      values = normalizeProperties([draft], definitions, childNodes)[0].props;
    } catch (e) {
      defaultError = (e as Error).message;
    }
  return (
    modal === "node" &&
    draft && (
      <form onSubmit={submitNode}>
        <DataTranslationEditor disabled={busy}
          fields={nodeTranslationFields({ ...draft, props: values }, definitions).filter((field, i, all) =>
            all.findIndex((other) => other.source.trim() === field.source.trim()) === i)}
          read={(field, code) => findTranslation(draft.dataTranslations, field.source, code) ||
            (field.key.startsWith("property.") ? findNodeProperty(values, field.key.slice(9))?.translations?.[code] || "" : "")}
          apply={(edits) => setDraft((prior) => prior && edits.reduce((node, { field, code, value }) =>
            updateNodeTranslation(node, field.source, code, value,
              field.key.startsWith("property.") ? field.key.slice(9) : undefined), prior))}>
        <div className="form-grid">
          <label>
            <span>{$tr(messages.name)}<RequiredMark /></span>
            <input
              required
              maxLength={200}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <label>
            {$tr(messages.representation)}
            <select
              disabled={isMetaTree(tree) && (draft.id.startsWith("folder:") || draft.id.startsWith("tree:") || !!draft.metaSource)}
              value={draft.kind}
              onChange={(e) =>
                setDraft({ ...draft, kind: e.target.value as any })
              }
            >
              <option
                value="category"
                disabled={
                  tree?.nodes.find((n) => n.id === draft.parentId)?.kind ===
                  "item"
                }
              >
                {$tr(isMetaTree(tree) ? messages.folder : messages.categoryFolder)}
              </option>
              <option value="item">{$tr(isMetaTree(tree) ? messages.tree2 : messages.itemLeaf)}</option>
            </select>
          </label>
        </div>
        <div className="form-grid">
          <label>
            {$tr(messages.color)}
            <input
              type="color"
              value={draft.color}
              onChange={(e) => setDraft({ ...draft, color: e.target.value })}
            />
          </label>
          {!isMetaTree(tree) && <label>
            {$tr(messages.nodeAttachment)}
            <input
              type="file"
              onChange={(e) =>
                e.target.files?.[0] && uploadImage(e.target.files[0])
              }
            />
          </label>}
        </div>
        {isMetaTree(tree) && <div className="form-grid">
          <label>{$tr(messages.parentFolder)}<select value={draft.parentId || ""} onChange={e=>setDraft({...draft,parentId:e.target.value || null})}>
            <option value="">{$tr(messages.mainLibrary)}</option>
            {tree?.nodes.filter(n=>n.kind === "category" && !descendants(tree.nodes,draft.id).has(n.id)).map(n=><option key={n.id} value={n.id}>{n.name}</option>)}
          </select></label>
          <label>{$tr(messages.order)}<input type="number" min={0} step={1} value={draft.order} onChange={e=>setDraft({...draft,order:Number(e.target.value)})} /></label>
        </div>}
        {isMetaTree(tree) && draft.kind === "item" && <div className="form-grid">
          <label>{$tr(messages.type)}<select value={draft.metaType || "content"} onChange={e => setDraft({...draft,metaType:e.target.value})}>
            {(types || []).map(t => <option key={t.id} value={t.id}>{$tr(t.name)}</option>)}
          </select></label>
          <label>{$tr(messages.visibility)}<select value={draft.metaVisibility || "private"} onChange={e => setDraft({...draft,metaVisibility:e.target.value})}>
            <option value="private">{$tr(messages.private)}</option>
            {(user?.role === "admin" || tree?.nodes.find(n=>n.id===draft.id)?.metaVisibility === "public") && <option value="public">{$tr(messages.public)}</option>}
            <option value="requestPublic">{$tr(messages.requestPublication)}</option>
          </select>{draft.metaPending && <small>{$tr(messages.awaitingAdministratorApproval)}</small>}</label>
        </div>}
        {!isMetaTree(tree) && <>
        {draft.image && (
          <div className="draft-image">
            <MediaPreview src={draft.image} label={$tr(messages.nodeAttachment)} className="draft-media-preview" />
            <button
              type="button"
              className="text-button danger"
              onClick={() => setDraft({ ...draft, image: "" })}
            >
              {$tr(messages.removeAttachment)}
            </button>
          </div>
        )}
        <label>
          {$tr(messages.description)}
          <textarea
            rows={3}
            maxLength={20000}
            value={draft.description}
            onChange={(e) =>
              setDraft({ ...draft, description: e.target.value })
            }
          />
        </label>
        <NodeTypeFields draft={draft} setDraft={setDraft} />
        <h3>{$tr(messages.customProperties)}</h3>
        <p className="muted">
          {$tr(messages.definePropertiesInTreeSettingsEnterOnly)}
        </p>
        <PropertyValueFields
          definitions={definitions}
          value={values}
          hasChildren={childNodes.length > 0}
          onChange={(props) => setDraft({ ...draft, props })}
        />
        </>}
        {defaultError && (
          <p role="alert" className="form-error">
            {$tr(defaultError)}
          </p>
        )}
        <button
          className="button primary full"
          disabled={busy || !!defaultError}
        >
          {$tr(messages.applyNode)}
        </button>
        </DataTranslationEditor>
      </form>
    )
  );
}
