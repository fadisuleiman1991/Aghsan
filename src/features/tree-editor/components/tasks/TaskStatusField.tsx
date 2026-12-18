"use client";
import { Check, Circle, CircleCheck, CircleSlash, Clock3 } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import KeyboardPopover from "../../../../shared/ui/KeyboardPopover";
import { messages } from "../../../../shared/i18n/translations";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import type { Node } from "../../../../domain/trees/model";
import {
  assignTaskStage,
  currentTaskStage,
  orderedTaskStages,
  taskStageTitle,
  type TaskStage,
} from "../../../../domain/trees/task-stages";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";

const taskStageIcons = {
  todo: Circle,
  inProgress: Clock3,
  done: CircleCheck,
  blocked: CircleSlash,
};

export default function TaskStatusField({ node, card = false }: { node: Node; card?: boolean }) {
  const { $tr, tree, commit, canEdit, busy } = useWorkspace();
  const { language, activeLanguage, dataDictionary } = usePreferences();
  const stages = orderedTaskStages(tree?.taskStages);
  const stage = currentTaskStage(node, stages);
  const label =
    $tr(messages.taskStatusLabel) +
    ": " +
    translatedTreeText(node, node.name, language, dataDictionary);
  const title = taskStageTitle(stage, $tr, activeLanguage);
  const Icon = taskStageIcons[stage.status];
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  function change(next: TaskStage | undefined) {
    if (!next || !tree || !canEdit || (card && busy) || next.id === stage.id) return;
    commit(tree.nodes.map((n) => (n.id === node.id ? assignTaskStage(n, next) : n)));
  }
  if (node.shortcutTo) return null;
  if (!canEdit)
    return <span className="node-status">{taskStageTitle(stage, $tr, activeLanguage)}</span>;
  if (card)
    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          ref={(element) => {
            if (element) setHost(element.closest<HTMLElement>("[data-workspace-fullscreen]"));
          }}
          className="icon-button card-task-status"
          type="button"
          data-card-fixed-action=""
          data-task-status={stage.status}
          aria-label={label + " · " + title}
          title={title}
          disabled={busy}
          onClick={(event) => event.stopPropagation()}
        >
          <Icon size={17} aria-hidden="true" />
        </Popover.Trigger>
        <Popover.Portal container={host ?? undefined}>
          <KeyboardPopover
            className="preference-menu field-menu-options task-stage-selection"
            aria-label={label}
            align="end"
            side="top"
            sideOffset={4}
          >
            {stages.map((value) => (
              <button
                key={value.id}
                type="button"
                className="preference-menu-option"
                aria-pressed={stage.id === value.id}
                onClick={(event) => {
                  event.stopPropagation();
                  setOpen(false);
                  change(value);
                }}
              >
                <span className="preference-menu-check">
                  {stage.id === value.id && <Check size={14} aria-hidden="true" />}
                </span>
                <span>{taskStageTitle(value, $tr, activeLanguage)}</span>
              </button>
            ))}
          </KeyboardPopover>
        </Popover.Portal>
      </Popover.Root>
    );
  return (
    <FieldMenu
      className="node-status"
      aria-label={label}
      title={label}
      value={stage.id}
      onClick={(event) => event.stopPropagation()}
      onValueChange={(value) => change(stages.find((stage) => stage.id === value))}
    >
      {stages.map((value) => (
        <option value={value.id} key={value.id}>
          {taskStageTitle(value, $tr, activeLanguage)}
        </option>
      ))}
    </FieldMenu>
  );
}
