"use client";
import {CompactField, CompactFieldGroup} from "../../../../shared/ui/CompactField";

import { useMemo, useState } from "react";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../../shared/ui/Dialog";
import type { PropertyDefinition } from "../../../../domain/properties/tree-properties";
import FileField from "../../../../shared/ui/FileField";
import ColorField from "../../../../shared/ui/ColorField";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import RequiredMark from "../../../../shared/ui/RequiredMark";
import RichTextField from "../../../../shared/ui/RichTextField";
import NameField from "../../../../shared/ui/NameField";
import DataTranslationEditor from "../../../../shared/ui/DataTranslationEditor";
import {
  findTranslation,
  nodeTranslationFields,
  updateNodeTranslation,
} from "../../../../domain/trees/manual-data-translations";
import { findNodeProperty } from "../../../../domain/properties/localized-tree-properties";
import {
  defaultNodeLevels,
  levelIdFor,
  nodeLevelRules,
} from "../../../../domain/trees/node-levels";
import { nodeLevelLabel } from "../../../../domain/trees/node-levels";
import { applicableDefinitions } from "../../../../domain/properties/property-applicability";
import RelationAllowlistFields from "../fields/RelationAllowlistFields";
import { permitsParentRelation, relationTypeLabel } from "../../../../domain/trees/node-relations";
import NodeTypeFields from "../fields/NodeTypeFields";
import { messages } from "../../../../shared/i18n/translations";
import { children, descendants, nodeIndex } from "../../../../domain/trees/model";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import { preserveMultipleDraftRows } from "../../../../domain/properties/multiple-property-values";
import { normalizeProperties } from "../../../../domain/properties/tree-properties";
import { useWorkspace } from "../../../../workspace/context";
import { PropertyValueFields } from "../fields/properties";
import { ShortcutNodeMenu } from "./ShortcutNodeList";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { usePreferences } from "../../../preferences/preferences";
import { useInterfaceProfile } from "../../../preferences/hooks/useInterfaceProfile";
import MediaPreview from "../cards/MediaPreview";

const hasRequiredValue = (definition: PropertyDefinition): boolean =>
  !!definition.required || (definition.children ?? []).some(hasRequiredValue);

export default function NodeDialog({ hideAttachment = false }: { hideAttachment?: boolean } = {}) {
  const {
    modal,
    draft,
    submitNode,
    nodeFormError,
    editId,
    $tr,
    setDraft,
    tree,
    uploadImage,
    attachmentError,
    clearAttachmentError,
    busy,
    definitions,
    types,
    typeName,
    user,
  } = useWorkspace();
  const { shows } = useInterfaceProfile();
  const { activeLanguage, dataDictionary } = usePreferences();
  const [targetPicker, setTargetPicker] = useState<string>();
  const [picked, setPicked] = useState<{ url: string; name: string }>();
  const childNodes = tree && draft ? children(tree.nodes, draft.id) : [];
  let values = draft?.props || [],
    defaultError = "";
  if (modal === "node" && draft)
    try {
      values = preserveMultipleDraftRows(normalizeProperties([draft], definitions, childNodes)[0].props,draft.props,definitions);
    } catch (e) {
      defaultError = (e as Error).message;
    }
  const relationTypes = tree?.relationTypes?.map((type) => ({
    ...type,
    label: relationTypeLabel(type, activeLanguage),
  }));
  const isShortcut = draft?.shortcutTo !== undefined;
  const relationParent =
    tree && draft?.parentId ? nodeIndex(tree.nodes).byId.get(draft.parentId) : undefined;
  const pickerOpen = !!draft && targetPicker === draft.id;
  const original =
    tree && draft?.shortcutTo ? nodeIndex(tree.nodes).byId.get(draft.shortcutTo) : undefined;
  const shortcutTargets = useMemo(
    () =>
      modal === "node" && pickerOpen && isShortcut && tree
        ? tree.nodes.filter((node) => !node.shortcutTo && node.id !== draft?.id)
        : [],
    [modal, tree?.nodes, pickerOpen, isShortcut, draft?.id],
  );
  const visibleDefinitions = draft ? applicableDefinitions(definitions, [draft]) : [];
  const requiredDefinitions = visibleDefinitions.filter(hasRequiredValue);
  const optionalDefinitions = visibleDefinitions.filter(
    (definition) => !hasRequiredValue(definition),
  );
  const hasMetaFields = isMetaTree(tree);
  const hasOptionalFields = !isShortcut && optionalDefinitions.length > 0;
  const hasRelationFields = shows("schema") && !hasMetaFields && !!tree?.relationTypes?.length;
  const propertyFields = (fields: PropertyDefinition[]) =>
    fields.length > 0 && (
      <>
        <h3>{$tr(messages.customProperties)}</h3>
        <PropertyValueFields
          definitions={fields}
          value={values}
          hasChildren={childNodes.length > 0}
          onChange={(props) => setDraft((current) => current && { ...current, props })}
        />
      </>
    );
  return (
    modal === "node" &&
    draft && (
      <form onSubmit={submitNode}>
        <DataTranslationEditor
          disabled={busy}
          fields={nodeTranslationFields({ ...draft, props: values }, definitions, true).filter(
            (field, i, all) =>
              all.findIndex((other) => field.source.trim() ? other.source.trim() === field.source.trim() : other.key === field.key) === i,
          )}
          read={(field, code) =>
            findTranslation(draft.dataTranslations, field.source, code) ||
            (field.key.startsWith("property.")
              ? findNodeProperty(values, field.key.slice(9))?.translations?.[code] || ""
              : "")
          }
          apply={(edits) =>
            setDraft(
              (prior) =>
                prior &&
                edits.reduce(
                  (node, { field, code, value }) =>
                    updateNodeTranslation(
                      node,
                      field.source,
                      code,
                      value,
                      field.key.startsWith("property.") ? field.key.slice(9) : undefined,
                    ),
                  prior,
                ),
            )
          }
        >
          <CompactFieldGroup columns={1} className="node-identity-fields node-general-fields">
            <NameField
              label={$tr(messages.name)}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <CompactField label={$tr(isMetaTree(tree)?messages.type:messages.representation)}>
              {isMetaTree(tree) ? (
                <FieldMenu
                  disabled={
                    draft.id.startsWith("folder:") ||
                    draft.id.startsWith("tree:") ||
                    !!draft.metaSource
                  }
                  value={draft.kind}
                  onValueChange={(value) =>
                    setDraft({ ...draft, kind: value === "category" ? "category" : "item" })
                  }
                >
                  <option
                    value="category"
                    disabled={
                      tree?.nodes.find((node) => node.id === draft.parentId)?.kind === "item"
                    }
                  >
                    {$tr(messages.folder)}
                  </option>
                  <option value="item">{$tr(messages.tree2)}</option>
                </FieldMenu>
              ) : (
                (() => {
                  const levels = tree?.nodeLevels ?? defaultNodeLevels;
                  const rules = nodeLevelRules(levels);
                  const parent = tree?.nodes.find((node) => node.id === draft.parentId);
                  const childLevels =
                    tree?.nodes.filter((node) => node.parentId === draft.id).map(levelIdFor) ?? [];
                  return (
                    <FieldMenu
                      value={levelIdFor(draft)}
                      onValueChange={(levelId) => {
                        const kind = rules.role(levelId);
                        if (kind)
                          setDraft({
                            ...draft,
                            kind,
                            levelId: levelId === kind ? undefined : levelId,
                          });
                      }}
                    >
                      {levels.map((level) => {
                        const { id } = level;
                        return (
                          <option
                            key={id}
                            value={id}
                            disabled={
                              !rules.permits(parent ? levelIdFor(parent) : null, id) ||
                              childLevels.some((child) => !rules.permits(id, child))
                            }
                          >
                            {nodeLevelLabel(level, activeLanguage) ||
                              $tr(id === "category" ? messages.category : messages.item)}
                          </option>
                        );
                      })}
                    </FieldMenu>
                  );
                })()
              )}
            </CompactField>
            <CompactField label={$tr(messages.color)}>
              <ColorField
                value={draft.color}
                onValueChange={(fieldValue) => setDraft({ ...draft, color: fieldValue })}
              />
            </CompactField>
            {!isShortcut && (!hideAttachment || draft.image) && (
              <CompactField label={$tr(messages.nodeAttachment)} asGroup className="node-attachment-field">
                <div className="node-attachment-content">
                  {!hideAttachment && (
                    <FileField
                      t={$tr}
                      label={$tr(messages.nodeAttachment)}
                      disabled={busy}
                      hasFile={!!draft.image}
                      fileName={picked?.url === draft.image ? picked?.name : undefined}
                      onSelect={async (file) => {
                        const url = await uploadImage(file);
                        if (url) setPicked({ url, name: file.name });
                      }}
                    />
                  )}
                  {attachmentError && (
                    <p className="form-error" role="alert">
                      {$tr(attachmentError)}
                    </p>
                  )}
                  {draft.image && (
                    <div className="node-attachment-preview">
                      <MediaPreview
                        src={draft.image}
                        label={$tr(messages.nodeAttachment)}
                        className="draft-media-preview"
                        priority
                      />
                      <button
                        type="button"
                        className="text-button danger node-attachment-remove"
                        disabled={busy}
                        onClick={() => {
                          setPicked(undefined);
                          clearAttachmentError();
                          setDraft((current) => current && { ...current, image: "" });
                        }}
                      >
                        {$tr(messages.removeAttachment)}
                      </button>
                    </div>
                  )}
                </div>
              </CompactField>
            )}
          </CompactFieldGroup>
          {!isShortcut && (
            <>
              <label>
                {$tr(messages.description)}
                <RichTextField label={$tr(messages.description)} rows={3} maxLength={20000}
                  value={draft.description} doc={draft.descriptionRichText}
                  onChange={(description,descriptionRichText) => setDraft({ ...draft, description, descriptionRichText })}/>
              </label>
              <NodeTypeFields draft={draft} setDraft={setDraft} />
              {propertyFields(requiredDefinitions)}
            </>
          )}
          {!isMetaTree(tree) && !editId && !!tree?.nodes.some((node) => !node.shortcutTo) && (
            <label className="check-label">
              <input
                type="checkbox"
                checked={isShortcut}
                onChange={(event) => {
                  setTargetPicker(event.target.checked ? draft.id : undefined);
                  setDraft({
                    ...draft,
                    shortcutTo: event.target.checked ? "" : undefined,
                    allowedChildRelationTypeIds: event.target.checked
                      ? undefined
                      : draft.allowedChildRelationTypeIds,
                  });
                }}
              />
              {$tr(messages.nodeShortcutCreate)}
            </label>
          )}
          {isShortcut && (
            <div
              className="shortcut-target-field"
              role="group"
              aria-label={$tr(messages.nodeShortcutTarget)}
            >
              <div>
                {$tr(messages.nodeShortcutTarget)}
                <RequiredMark />
              </div>
              <ShortcutNodeMenu
                open={pickerOpen}
                onOpenChange={(open) => setTargetPicker(open ? draft.id : undefined)}
                disabled={busy}
                label={$tr(messages.chooseShortcutOriginal)}
                nodes={shortcutTargets}
                hierarchical
                selected={draft.shortcutTo}
                onChoose={(target) => {
                  setDraft({ ...draft, shortcutTo: target.id, name: draft.name || target.name });
                }}
              >
                {original && !original.shortcutTo ? (
                  <bdi>
                    {translatedTreeText(original, original.name, activeLanguage, dataDictionary)}
                  </bdi>
                ) : (
                  $tr(
                    draft.shortcutTo
                      ? messages.nodeShortcutMissing
                      : messages.chooseShortcutOriginal,
                  )
                )}
              </ShortcutNodeMenu>
            </div>
          )}
          {(hasMetaFields || hasOptionalFields || hasRelationFields) && <DialogAdvancedToggle />}
          {(hasMetaFields || hasOptionalFields) && <DialogAdvanced revealWhen={!!nodeFormError || (!!defaultError&&defaultError!==messages.duplicatePropertyValues)}>
            {isMetaTree(tree) && (
              <div className="form-grid">
                <CompactField label={$tr(messages.parentFolder)}>
              <FieldMenu
                    value={draft.parentId || ""}
                    onValueChange={(fieldValue) =>
                      setDraft({ ...draft, parentId: fieldValue || null })
                    }
                  >
                    <option value="">{$tr(messages.mainLibrary)}</option>
                    {tree?.nodes
                      .filter(
                        (n) =>
                          n.kind === "category" && !descendants(tree.nodes, draft.id).has(n.id),
                      )
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name}
                        </option>
                      ))}
                  </FieldMenu>
                </CompactField>
                <CompactField label={$tr(messages.order)}>
              <input
                    type="number"
                    min={0}
                    step={1}
                    value={draft.order}
                    onChange={(e) => setDraft({ ...draft, order: Number(e.target.value) })}
                  />
                </CompactField>
              </div>
            )}
            {isMetaTree(tree) && draft.kind === "item" && (
              <div className="form-grid">
                <CompactField label={$tr(messages.type)}>
              <FieldMenu
                    value={draft.metaType || "content"}
                    onValueChange={(fieldValue) => setDraft({ ...draft, metaType: fieldValue })}
                  >
                    {(types || []).map((t) => (
                      <option key={t.id} value={t.id}>
                        {typeName?.(t) ?? $tr(t.name)}
                      </option>
                    ))}
                  </FieldMenu>
                </CompactField>
                <CompactField label={$tr(messages.visibility)}>
              <FieldMenu
                    value={draft.metaVisibility || "private"}
                    onValueChange={(fieldValue) =>
                      setDraft({ ...draft, metaVisibility: fieldValue })
                    }
                  >
                    <option value="private">{$tr(messages.private)}</option>
                    {(user?.role === "admin" ||
                      tree?.nodes.find((n) => n.id === draft.id)?.metaVisibility === "public") && (
                      <option value="public">{$tr(messages.public)}</option>
                    )}
                    <option value="requestPublic">{$tr(messages.requestPublication)}</option>
                  </FieldMenu>
                  {draft.metaPending && (
                    <small>{$tr(messages.awaitingAdministratorApproval)}</small>
                  )}
                </CompactField>
              </div>
            )}
            {!isShortcut && propertyFields(optionalDefinitions)}
          </DialogAdvanced>}
          {hasRelationFields && (
            <DialogAdvanced revealWhen={!!nodeFormError}>
              {draft.parentId && (
                <CompactField label={$tr(messages.relationToParent)}>
              <FieldMenu
                    value={draft.relationTypeId ?? ""}
                    disabled={busy}
                    onValueChange={(value) =>
                      setDraft({ ...draft, relationTypeId: value || undefined })
                    }
                  >
                    <option value="">{$tr(messages.noRelationType)}</option>
                    {relationTypes
                      ?.filter(
                        ({ id }) =>
                          permitsParentRelation(draft, id, relationParent) ||
                          id === draft.relationTypeId,
                      )
                      .map(({ id, label }) => (
                        <option
                          key={id}
                          value={id}
                          disabled={!permitsParentRelation(draft, id, relationParent)}
                        >
                          {label}
                        </option>
                      ))}
                  </FieldMenu>
                </CompactField>
              )}
              <RelationAllowlistFields
                title={$tr(messages.allowedParentRelations)}
                restrict={$tr(messages.restrictParentRelations)}
                types={relationTypes ?? []}
                allowed={draft.allowedParentRelationTypeIds}
                disabled={busy}
                onChange={(allowedParentRelationTypeIds) =>
                  setDraft({ ...draft, allowedParentRelationTypeIds })
                }
              />
              {!isShortcut && (
                <RelationAllowlistFields
                  title={$tr(messages.allowedChildRelations)}
                  restrict={$tr(messages.restrictChildRelations)}
                  types={relationTypes ?? []}
                  allowed={draft.allowedChildRelationTypeIds}
                  disabled={busy}
                  onChange={(allowedChildRelationTypeIds) =>
                    setDraft({ ...draft, allowedChildRelationTypeIds })
                  }
                />
              )}
            </DialogAdvanced>
          )}
          {nodeFormError && (
            <p role="alert" className="form-error">
              {nodeFormError}
            </p>
          )}
          {defaultError && (
            <p role="alert" className="form-error">
              {$tr(defaultError)}
            </p>
          )}
        </DataTranslationEditor>
        <button className="button primary full" disabled={busy || !!defaultError}>
          {$tr(messages.applyNode)}
        </button>
      </form>
    )
  );
}
