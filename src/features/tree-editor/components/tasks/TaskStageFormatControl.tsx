"use client";
import { ContextHelpButton } from "../../../../workspace/components/DialogHelp";
import {
  ChevronDown,
  ChevronUp,
  Columns3,
  SlidersHorizontal,
  List,
  MonitorSmartphone,
  Plus,
  Trash2,
} from "lucide-react";
import { useId, useState } from "react";
import { useWorkspace } from "../../../../workspace/context";
import { messages } from "../../../../shared/i18n/translations";
import Dialog, { DialogHeadingSlot } from "../../../../shared/ui/Dialog";
import { useInterfaceProfile } from "../../../preferences/hooks/useInterfaceProfile";
import CardFacesEditor, { cardFaceKeyboardGroups } from "../cards/CardFacesEditor";
import LabelTranslations from "../../../../shared/ui/LabelTranslations";
import {
  canReorderTaskStage,
  deleteTaskStage,
  emptyTaskStages,
  insertTaskStage,
  maxExtraTaskStages,
  maxTaskStageName,
  orderedTaskStages,
  reorderTaskStage,
  taskStageTitle,
  taskStageNameConflict,
  type TaskStages,
} from "../../../../domain/trees/task-stages";
import {canonicalListName} from "../../../../domain/trees/unique-list-name";
import type { LocalizedLibraryName } from "../../../../domain/library/localized-library-name";
import { isTaskStatus } from "../../../../domain/trees/tasks";
import { useTaskBoardOrientation } from "../../hooks/useTaskBoardOrientation";
import { gridColumnOptions } from "../../hooks/useViewFormatting";

const taskBoardFormatKeyboardGroups = ["task-board-format", ...cardFaceKeyboardGroups] as const;

const layouts = [
  ["auto", MonitorSmartphone, messages.automatic],
  ["columns", Columns3, messages.taskBoardColumns],
  ["rows", List, messages.taskBoardRows],
] as const;

function withStageTranslations(config:TaskStages,apply:(id:string,name:string,local?:LocalizedLibraryName)=>LocalizedLibraryName|undefined):TaskStages {
  return {...config,localizedNames:Object.fromEntries(orderedTaskStages(config).flatMap(stage=>{
    const local=apply(stage.id,stage.name??"",stage.localizedName);
    return local?[[stage.id,local]]:[];
  }))};
}

export default function TaskStageFormatControl({ dialogOnly = false, onClose, section="all" }: { dialogOnly?: boolean; onClose?: () => void; section?: "all" | "general" } = {}) {
  const {
    $tr,
    tree,
    canEdit,
    busy,
    commitTaskStages,
    taskBoardLayout,
    setTaskBoardLayout,
    gridColumns = 0,
    autoGridColumns,
    setGridColumns,
  } = useWorkspace();
  const { shows } = useInterfaceProfile();
  const showFaces = shows("cardFaces");
  const initialDraft = () => canEdit ? structuredClone(tree?.taskStages ?? emptyTaskStages) : null;
  const [draft, setDraft] = useState<TaskStages | null>(() => dialogOnly ? initialDraft() : null);
  const [open, setOpen] = useState(false);
  const id = useId();
  const label = $tr(messages.taskStageFormat);
  const count = gridColumns || autoGridColumns;
  const orientation = useTaskBoardOrientation(taskBoardLayout);
  const visibleLabel = $tr(
    orientation === "rows" ? messages.taskBoardVisibleCards : messages.taskBoardVisibleStages,
  );
  const automatic = $tr(messages.automatic);
  const accessibleLabel =
    label +
    " · " +
    visibleLabel +
    ": " +
    (gridColumns ? count : automatic + (count ? " (" + count + ")" : ""));
  if (!tree) return null;
  const config = draft ?? tree.taskStages ?? emptyTaskStages;
  const stages = orderedTaskStages(config);
  const nameConflict=taskStageNameConflict(config,tree.taskStages);
  const canAdd = config.before.length + config.after.length < maxExtraTaskStages;
  const hasDeletion =
    draft !== null &&
    orderedTaskStages(tree.taskStages).some(
      (stage) => !stages.some((entry) => entry.id === stage.id),
    );
  function add() {
    const stageId = "stage-" + crypto.randomUUID();
    setDraft((current) =>
      current ? insertTaskStage(current, { id: stageId, name: "" }) : current,
    );
    requestAnimationFrame(() => document.getElementById(id + stageId)?.focus());
  }
  function change(stageId: string, name: string) {
    setDraft((current) => {
      if (!current) return current;
      if (isTaskStatus(stageId))
        return { ...current, labels: { ...current.labels, [stageId]: name } };
      const update = (rows: TaskStages["before"]) =>
        rows.map((row) => (row.id === stageId ? { ...row, name } : row));
      return { ...current, before: update(current.before), after: update(current.after) };
    });
  }
  function move(from: string, to: string) {
    setDraft((current) => (current ? reorderTaskStage(current, from, to) : current));
  }
  function close() {
    setOpen(false);
    setDraft(null);
    onClose?.();
  }
  return (
    <>
      {!dialogOnly && <button
        data-desktop-menu-view-format=""
        type="button"
        className="icon-button grid-columns-control"
        title={accessibleLabel}
        aria-label={accessibleLabel}
        aria-haspopup="dialog"
        disabled={busy}
        onClick={() => {
          setDraft(initialDraft());
          setOpen(true);
        }}
      >
        <SlidersHorizontal size={17} aria-hidden="true" />
      </button>}
      {(open || dialogOnly) && (
        <Dialog
          className="modal view-format-dialog task-stage-format"
          data-view-format="task-board"
          open
          title={label}
          headingActions={<ContextHelpButton topic="taskStages" title={label} disabled={busy} />}
          busy={busy}
          allowChild
          keyboardGroups={showFaces ? taskBoardFormatKeyboardGroups : undefined}
          onCloseRequest={close}
        >
          <div className="task-board-format-general" data-focus-group="task-board-format">
            <div className="preference-menu-title">{$tr(messages.taskBoardLayout)}</div>
            <div
              className="task-layout-buttons"
              role="group"
              aria-label={$tr(messages.taskBoardLayout)}
            >
              {layouts.map(([value, Icon, key]) => (
                <button
                  key={value}
                  type="button"
                  className="button"
                  aria-pressed={(taskBoardLayout ?? "auto") === value}
                  onClick={() => setTaskBoardLayout(value)}
                >
                  <Icon size={16} aria-hidden="true" />
                  {$tr(key)}
                </button>
              ))}
            </div>
            <div className="preference-menu-title">{visibleLabel}</div>
            <div className="task-board-card-count-group" role="group" aria-label={visibleLabel}>
              {gridColumnOptions.map((value) => (
                <button
                  key={value}
                  type="button"
                  className="button"
                  aria-pressed={gridColumns === value}
                  onClick={() => setGridColumns(value)}
                >
                  <bdi>{value || automatic}</bdi>
                </button>
              ))}
            </div>
            {canEdit && (
              <form
                className="table-settings-panel"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!busy && !nameConflict && commitTaskStages(config)) close();
                }}
              >
                <section
                  className="column-order-region task-stage-order-region"
                  aria-labelledby={id + "-title"}
                >
                  <div className="inline">
                    <h3 id={id + "-title"}>{$tr(messages.taskStageNames)}</h3>
                    <DialogHeadingSlot.Provider value={null}>
                      <LabelTranslations
                        rows={stages.map((stage) => ({ ...stage, name: stage.name ?? "" }))}
                        label={messages.taskStageName}
                        limit={maxTaskStageName}
                        disabled={busy}
                        validateUpdates={apply=>taskStageNameConflict(withStageTranslations(config,apply),tree.taskStages)?messages.duplicateNamedEntry:undefined}
                        onChange={apply=>setDraft(current=>current&&withStageTranslations(current,apply))}
                      />
                    </DialogHeadingSlot.Provider>
                  </div>
                  {stages.map((stage, index) => {
                    const builtIn = isTaskStatus(stage.id);
                    const defaultName = taskStageTitle({ ...stage, name: undefined }, $tr);
                    const fieldName = builtIn ? defaultName : $tr(messages.taskStageName);
                    const stageName = stage.name || fieldName;
                    const previous = stages[index - 1]?.id ?? "";
                    const next = stages[index + 1]?.id ?? "";
                    const invalid=!!nameConflict&&[stageName,...Object.values(stage.localizedName?.variants??{})].some(name=>canonicalListName(name)===canonicalListName(nameConflict));
                    return (
                      <div key={stage.id} className="column-order-row">
                        <input
                          id={id + stage.id}
                          type="text"
                          maxLength={maxTaskStageName}
                          required={!builtIn}
                          autoComplete="off"
                          aria-label={fieldName}
                          placeholder={fieldName}
                          value={stage.name ?? ""}
                          aria-invalid={invalid||undefined}
                          aria-describedby={invalid?id+"-duplicate":undefined}
                          onChange={(event) => change(stage.id, event.target.value)}
                        />
                        {!builtIn && (
                          <div className="task-stage-row-actions">
                            <button
                              type="button"
                              className="icon-button"
                              disabled={!canReorderTaskStage(stage.id, previous)}
                              title={$tr(messages.taskStageEarlier)}
                              aria-label={$tr(messages.taskStageEarlier) + " " + stageName}
                              onClick={() => move(stage.id, previous)}
                            >
                              <ChevronUp size={18} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="icon-button"
                              disabled={!canReorderTaskStage(stage.id, next)}
                              title={$tr(messages.taskStageLater)}
                              aria-label={$tr(messages.taskStageLater) + " " + stageName}
                              onClick={() => move(stage.id, next)}
                            >
                              <ChevronDown size={18} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="icon-button"
                              title={$tr(messages.taskStageDelete)}
                              aria-label={$tr(messages.taskStageDelete) + " " + stageName}
                              onClick={() =>
                                setDraft((current) =>
                                  current ? deleteTaskStage(current, stage.id) : current,
                                )
                              }
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </section>
                {nameConflict&&<p id={id+"-duplicate"} role="alert" className="form-error compact-field-error">{$tr(messages.duplicateNamedEntry)}</p>}
                {hasDeletion && (
                  <p className="task-stage-removal-note" role="status">
                    {$tr(messages.taskStageDeleteMovesTasks)}
                  </p>
                )}
                <div className="task-stage-footer">
                  <button type="button" className="button" disabled={!canAdd} onClick={add}>
                    <Plus size={16} aria-hidden="true" />
                    {$tr(messages.taskStageAdd)}
                  </button>
                  <button
                    type="submit"
                    className="button primary"
                    disabled={
                      busy || !!nameConflict ||
                      [...config.before, ...config.after].some((stage) => !stage.name.trim())
                    }
                  >
                    {$tr(messages.taskStageApply)}
                  </button>
                </div>
              </form>
            )}
          </div>
          {showFaces && <CardFacesEditor mode="grid" key={tree.id} section={section} />}
        </Dialog>
      )}
    </>
  );
}
