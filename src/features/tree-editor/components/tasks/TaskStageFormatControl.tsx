"use client";
import {
  ChevronDown,
  ChevronUp,
  Columns3,
  LayoutGrid,
  List,
  MonitorSmartphone,
  Plus,
  Trash2,
} from "lucide-react";
import { Popover } from "radix-ui";
import { useId, useState } from "react";
import { useWorkspace } from "../../../../workspace/context";
import { messages } from "../../../../shared/i18n/translations";
import { DialogHeadingSlot } from "../../../../shared/ui/Dialog";
import LabelTranslations from "../../../../shared/ui/LabelTranslations";
import KeyboardPopover from "../../../../shared/ui/KeyboardPopover";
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
  type TaskStages,
} from "../../../../domain/trees/task-stages";
import { isTaskStatus } from "../../../../domain/trees/tasks";
import { useTaskBoardOrientation } from "../../hooks/useTaskBoardOrientation";
import { gridColumnOptions } from "../../hooks/useViewFormatting";

const layouts = [
  ["auto", MonitorSmartphone, messages.automatic],
  ["columns", Columns3, messages.taskBoardColumns],
  ["rows", List, messages.taskBoardRows],
] as const;

export default function TaskStageFormatControl() {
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
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState<TaskStages | null>(null);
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
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setDraft(next && canEdit ? structuredClone(tree.taskStages ?? emptyTaskStages) : null);
      }}
    >
      <Popover.Trigger
        data-desktop-menu-view-format=""
        ref={(button) => {
          if (button) setHost(button.closest<HTMLElement>("[data-workspace-fullscreen]"));
        }}
        type="button"
        className="icon-button grid-columns-control"
        title={accessibleLabel}
        aria-label={accessibleLabel}
        data-count={count}
        disabled={busy}
      >
        <LayoutGrid size={15} aria-hidden="true" />
        <span aria-hidden="true">{count ?? "–"}</span>
      </Popover.Trigger>
      <Popover.Portal container={host ?? undefined}>
        <KeyboardPopover
          className="preference-menu view-format-popover table-format-popover task-stage-format"
          align="start"
          sideOffset={5}
          collisionPadding={8}
          aria-label={label}
          onInteractOutside={(event) => {
            if ((event.target as Element | null)?.closest?.(".translation-child-dialog"))
              event.preventDefault();
          }}
        >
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
                if (!busy && commitTaskStages(config)) {
                  setDraft(null);
                  setOpen(false);
                }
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
                      onChange={(apply) =>
                        setDraft(
                          (current) =>
                            current && {
                              ...current,
                              localizedNames: Object.fromEntries(
                                orderedTaskStages(current).flatMap((stage) => {
                                  const local = apply(
                                    stage.id,
                                    stage.name ?? "",
                                    stage.localizedName,
                                  );
                                  return local ? [[stage.id, local]] : [];
                                }),
                              ),
                            },
                        )
                      }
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
                    busy || [...config.before, ...config.after].some((stage) => !stage.name.trim())
                  }
                >
                  {$tr(messages.taskStageApply)}
                </button>
              </div>
            </form>
          )}
        </KeyboardPopover>
      </Popover.Portal>
    </Popover.Root>
  );
}
