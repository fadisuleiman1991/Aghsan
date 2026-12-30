"use client";
import type { ReactNode } from "react";
import {hasDuplicatePropertyEdits} from "../../../../domain/properties/multiple-property-values";
import type { Node } from "../../../../domain/trees/model";
import { orderedTaskStages, taskStageTitle } from "../../../../domain/trees/task-stages";
import { messages } from "../../../../shared/i18n/translations";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../../shared/ui/Dialog";
import FileField from "../../../../shared/ui/FileField";
import ColorField from "../../../../shared/ui/ColorField";
import RichTextField from "../../../../shared/ui/RichTextField";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import BulkField from "./BulkField";
import BulkPropertyFields from "./BulkPropertyFields";
import BulkQuizFields from "./BulkQuizFields";
import type { BulkOperationModel } from "./useBulkOperations";

export default function BulkEditForm({
  $tr,
  activeType,
  activeLanguage,
  tree,
  user,
  types,
  meta,
  selection,
  selectedItems,
  selectedCategories,
  fieldsetDisabled,
  error,
  busy,
  onlyNewMetaNodes,
  editDefinitions,
  singleNode,
  values,
  setEditLevel,
  renamePattern,
  setRenamePattern,
  attachment,
  setAttachment,
  properties,
  setPropertyValue,
  levels,
  labelForLevel,
  byParent,
  set,
  setDescription,
  descriptionRichText,
  mixedDescription,
  toggle,
  apply,
}: Pick<
  BulkOperationModel,
  | "$tr"
  | "activeType"
  | "activeLanguage"
  | "tree"
  | "user"
  | "types"
  | "meta"
  | "selection"
  | "selectedItems"
  | "selectedCategories"
  | "fieldsetDisabled"
  | "error"
  | "busy"
  | "onlyNewMetaNodes"
  | "editDefinitions"
  | "singleNode"
  | "values"
  | "setEditLevel"
  | "renamePattern"
  | "setRenamePattern"
  | "attachment"
  | "setAttachment"
  | "properties"
  | "setPropertyValue"
  | "levels"
  | "labelForLevel"
  | "byParent"
  | "set"
  | "setDescription"
  | "descriptionRichText"
  | "mixedDescription"
  | "toggle"
  | "apply"
>) {
  function field(
    key: string,
    message: string,
    render: (label: string) => ReactNode,
    initial = "",
    locked = false,
  ) {
    const label = $tr(message);
    const simpleKeys = new Set(["name", "color", "kind", "status", "description"]);
    const different =
      key === "description" ? mixedDescription :
        simpleKeys.has(key) && new Set(selection.map((node) => node[key as keyof Node])).size > 1;
    return (
      <BulkField
        label={
          different && values[key] === undefined
            ? label + " · " + $tr(messages.bulkMultipleValues)
            : label
        }
        enabled={values[key] !== undefined}
        locked={locked}
        onToggle={() => toggle(key, initial)}
      >
        {render(label)}
      </BulkField>
    );
  }
  return (
    <form onSubmit={apply}>
      <fieldset className="bulk-edit-fields" disabled={fieldsetDisabled}>
        {field(
          "name",
          messages.name,
          (label) => (
            <>
              {selection.length > 1 && (
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={renamePattern}
                    onChange={(event) => setRenamePattern(event.target.checked)}
                  />
                  {$tr(messages.bulkRenamePattern)}
                </label>
              )}
              <input
                aria-label={label}
                required
                maxLength={200}
                placeholder={renamePattern ? "{name} - {n}" : undefined}
                value={values.name ?? ""}
                onChange={(e) => set("name", e.target.value)}
              />
            </>
          ),
          singleNode?.name,
        )}
        {meta ? (
          selectedItems && (
            <>
              {field(
                "visibility",
                messages.visibility,
                (label) => (
                  <FieldMenu
                    aria-label={label}
                    value={values.visibility ?? "private"}
                    onValueChange={(fieldValue) => set("visibility", fieldValue)}
                  >
                    <option value="private">{$tr(messages.private)}</option>
                    <option value={user?.role === "admin" ? "public" : "requestPublic"}>
                      {$tr(user?.role === "admin" ? messages.public : messages.requestPublication)}
                    </option>
                  </FieldMenu>
                ),
                "private",
              )}
              {field(
                "type",
                messages.type,
                (label) => (
                  <FieldMenu
                    aria-label={label}
                    value={values.type ?? "content"}
                    onValueChange={(fieldValue) => set("type", fieldValue)}
                  >
                    {(types ?? []).map((type) => (
                      <option key={type.id} value={type.id}>
                        {$tr(type.name)}
                      </option>
                    ))}
                  </FieldMenu>
                ),
                "content",
              )}
            </>
          )
        ) : null}
          <>
            {field(
              "description",
              messages.description,
              (label) => (
                <RichTextField
                  label={label}
                  rows={3}
                  maxLength={20000}
                  value={values.description ?? ""}
                  doc={descriptionRichText}
                  onChange={setDescription}
                  disabled={fieldsetDisabled}
                />
              ),
              singleNode?.description,
            )}
            {!meta && activeType?.semantics === "tasks" &&
              field(
                "status",
                messages.taskStatusLabel,
                (label) => (
                  <FieldMenu
                    aria-label={label}
                    value={values.status ?? "todo"}
                    onValueChange={(fieldValue) => set("status", fieldValue)}
                  >
                    {orderedTaskStages(tree?.taskStages).map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {taskStageTitle(stage, $tr, activeLanguage)}
                      </option>
                    ))}
                  </FieldMenu>
                ),
                "todo",
              )}
          </>
        <DialogAdvancedToggle />
        <DialogAdvanced revealWhen={!!error}>
          {field(
            "color",
            messages.color,
            (label) => (
              <ColorField
                aria-label={label}
                value={values.color ?? "#4f8e71"}
                onValueChange={(fieldValue) => set("color", fieldValue)}
              />
            ),
            singleNode?.color ?? "#4f8e71",
          )}
          {(!meta || onlyNewMetaNodes) && !tree?.id?.startsWith("property_tree_") &&
            field(
              "kind",
              meta?messages.type:messages.representation,
              (label) => (
                <FieldMenu
                  aria-label={label}
                  value={values.levelId ?? values.kind ?? "item"}
                  onValueChange={setEditLevel}
                >
                  {levels.map((level) => (
                    <option key={level.id} value={level.id}>
                      {labelForLevel(level)}
                    </option>
                  ))}
                </FieldMenu>
              ),
              selection[0]?.kind ?? "item",
            )}
        </DialogAdvanced>
        <>
            <DialogAdvanced revealWhen={!!error}>
              {field(
                "image",
                messages.nodeAttachment,
                (label) => (
                  <>
                    <FieldMenu
                      aria-label={label}
                      value={values.image ?? "replace"}
                      onValueChange={(fieldValue) => set("image", fieldValue)}
                    >
                      <option value="replace">{$tr(messages.bulkReplaceAttachment)}</option>
                      <option value="remove">{$tr(messages.removeAttachment)}</option>
                    </FieldMenu>
                    {values.image === "replace" && (
                      <FileField
                        t={$tr}
                        label={label}
                        disabled={busy}
                        fileName={attachment?.name}
                        onSelect={setAttachment}
                      />
                    )}
                  </>
                ),
                "replace",
              )}
            </DialogAdvanced>
            {((!meta && activeType?.semantics === "quiz") || editDefinitions.length > 0) && (
              <DialogAdvanced revealWhen={!!error}>
                {!meta && activeType?.semantics === "quiz" && (
                  <BulkQuizFields
                    field={field}
                    values={values}
                    set={set}
                    items={selectedItems}
                    categories={selectedCategories}
                  />
                )}
                {editDefinitions.length > 0 && (
                  <details open>
                    <summary>{$tr(messages.customProperties)}</summary>
                    <BulkPropertyFields
                      definitions={editDefinitions}
                      values={properties}
                      disabledSums={!selection.some((node) => !byParent.has(node.id))}
                      set={setPropertyValue}
                    />
                  </details>
                )}
              </DialogAdvanced>
            )}
          </>
      </fieldset>
      {error && <p role="alert">{$tr(error)}</p>}
      <div className="inline">
        <button
          type="submit"
          className="button accent"
          disabled={fieldsetDisabled || (!Object.keys(values).length && !properties.size) || hasDuplicatePropertyEdits(properties,editDefinitions)}
        >
          {$tr(messages.apply)}
        </button>
      </div>
    </form>
  );
}
