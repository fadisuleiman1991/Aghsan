"use client";
import {CompactField} from "../../../../shared/ui/CompactField";
import { nodePath } from "../../../../domain/trees/model";
import { levelIdFor } from "../../../../domain/trees/node-levels";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { messages } from "../../../../shared/i18n/translations";
import ConfirmationContent from "../../../../shared/ui/ConfirmationContent";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import {hasDuplicatePropertyValues} from "../../../../domain/properties/multiple-property-values";
import { PropertyValueFields } from "../fields/properties";
import type { BulkOperationModel } from "./useBulkOperations";

export default function BulkOperationPanels({
  $tr,
  screen,
  detachRoot,
  activeLanguage,
  dataDictionary,
  dirty,
  affectedShortcuts,
  error,
  busy,
  fieldsetDisabled,
  confirmDetach,
  back,
  actionIds,
  selection,
  rows,
  showNodeDetails,
  applyStructure,
  draft,
  setDraft,
  levelRules,
  levels,
  acceptsStructureLevel,
  labelForLevel,
  meta,
  addDefinitions,
  newProperties,
  setNewProperties,
  deletion,
  shortcutOnly,
  folders,
  remove,
}: Pick<
  BulkOperationModel,
  | "$tr"
  | "screen"
  | "detachRoot"
  | "activeLanguage"
  | "dataDictionary"
  | "dirty"
  | "affectedShortcuts"
  | "error"
  | "busy"
  | "fieldsetDisabled"
  | "confirmDetach"
  | "back"
  | "actionIds"
  | "selection"
  | "rows"
  | "showNodeDetails"
  | "applyStructure"
  | "draft"
  | "setDraft"
  | "levelRules"
  | "levels"
  | "acceptsStructureLevel"
  | "labelForLevel"
  | "meta"
  | "addDefinitions"
  | "newProperties"
  | "setNewProperties"
  | "deletion"
  | "shortcutOnly"
  | "folders"
  | "remove"
>) {
  return (
    <>
      {screen === "detach" && detachRoot && (
        <ConfirmationContent
          question={$tr(
            messages.turn0AndItsDescendantsIntoA,
            translatedTreeText(detachRoot, detachRoot.name, activeLanguage, dataDictionary),
          )}
          details={
            <>
              {dirty && (
                <p className="confirmation-detail">
                  {$tr(messages.saveTheTreeBeforeDetachingABranch)}
                </p>
              )}
              {affectedShortcuts > 0 && (
                <p className="confirmation-detail">
                  {$tr(messages.detachBreaksShortcutLinks, affectedShortcuts)}
                </p>
              )}
              {error && (
                <p className="form-error" role="alert">
                  {$tr(error)}
                </p>
              )}
            </>
          }
          confirmLabel={$tr(dirty ? messages.saveThenDetach : messages.detachAsASeparateTree)}
          cancelLabel={$tr(messages.cancel)}
          busy={busy}
          confirmDisabled={fieldsetDisabled}
          onConfirm={() => void confirmDetach()}
          onCancel={back}
        />
      )}
      {screen === "details" && (
        <>
          <p>
            <strong>{actionIds.size}</strong> {$tr(messages.nodes)}
          </p>
          <ul
            className="dialog-item-list bulk-detail-list"
            tabIndex={0}
            aria-label={$tr(messages.fullDetails)}
          >
            {selection.map((node) => (
              <li key={node.id}>
                <button type="button" className="button" onClick={() => showNodeDetails(node)}>
                  <bdi>
                    {nodePath(rows, node.id)
                      .map((item) => item.name)
                      .join(" / ")}
                  </bdi>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {(screen === "child" || screen === "sibling") && (
        <form onSubmit={applyStructure}>
          <fieldset className="bulk-edit-fields" disabled={fieldsetDisabled}>
            <CompactField label={$tr(messages.name)}>
              <input
                required
                maxLength={200}
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              />
            </CompactField>
            <CompactField label={$tr(meta?messages.type:messages.representation)}>
              <FieldMenu
                value={levelIdFor(draft)}
                onValueChange={(levelId) => {
                  const kind = levelRules.role(levelId);
                  if (kind)
                    setDraft({ ...draft, kind, levelId: levelId === kind ? undefined : levelId });
                }}
              >
                {levels.map((level) => (
                  <option
                    key={level.id}
                    value={level.id}
                    disabled={!acceptsStructureLevel(level.id, screen)}
                  >
                    {labelForLevel(level)}
                  </option>
                ))}
              </FieldMenu>
            </CompactField>
            <label>
                {$tr(messages.description)}
                <textarea
                  rows={3}
                  maxLength={20000}
                  value={draft.description}
                  onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                />
              </label>
            {addDefinitions.length > 0 && (
              <PropertyValueFields
                definitions={addDefinitions}
                value={newProperties}
                onChange={setNewProperties}
              />
            )}
          </fieldset>
          {error && <p role="alert">{$tr(error)}</p>}
          <div className="inline">
            <button type="submit" className="button accent" disabled={fieldsetDisabled||hasDuplicatePropertyValues(newProperties,addDefinitions)}>
              {$tr(messages.apply)}
            </button>
          </div>
        </form>
      )}
      {deletion ? (
        <ConfirmationContent
          question={
            shortcutOnly
              ? $tr(messages.shortcutRemoveQuestion)
              : meta
                ? $tr(messages.bulkDeleteLibraryCounts, folders, deletion.removed.size - folders)
                : $tr(
                    deletion.selectedCount === deletion.removed.size
                      ? messages.deleteSelectedCount
                      : messages.deleteSelectedWithDescendants,
                    deletion.removed.size,
                    deletion.selectedCount,
                  )
          }
          details={<p className="confirmation-detail">{$tr(messages.deleteSelectedCanUndo)}</p>}
          confirmLabel={$tr(
            shortcutOnly ? messages.shortcutRemove : messages.confirmDeleteSelected,
          )}
          cancelLabel={$tr(messages.cancel)}
          tone="danger"
          busy={busy}
          confirmDisabled={fieldsetDisabled}
          onConfirm={remove}
          onCancel={back}
        />
      ) : null}
    </>
  );
}
