"use client";
import { useManagementConfig } from "../../../app-management/useManagementConfig";
import {
  ClipboardPaste,
  Copy,
  FolderOpen,
  List,
  Pencil,
  Plus,
  Scissors,
  Trash2,
} from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { addRelationShortcuts, managedShortcutProps, shortcutProps } from "../../editor-shortcuts";
import { messages } from "../../../../shared/i18n/translations";
import ActionButton from "../../../../shared/ui/ActionButton";
import { useWorkspace } from "../../../../workspace/context";

export type BulkAction =
  | "edit"
  | "delete"
  | "child"
  | "sibling"
  | "details"
  | "expand"
  | "collapse"
  | "copy"
  | "cut"
  | "paste"
  | "duplicate";

type MenuEntry = [BulkAction, string, ComponentType<{ size?: number }>, boolean?];

export default function BulkActionMenu({
  disabled,
  hasBranches,
  onAction,
  translation,
  single,
  canAddChild,
  navigable,
  extraEdit,
  extraAdvanced,
  shortcutOnly,
}: {
  disabled: boolean;
  hasBranches: boolean;
  onAction: (action: BulkAction) => void;
  translation?: ReactNode;
  single: boolean;
  canAddChild: boolean;
  navigable?: ReactNode;
  extraEdit?: ReactNode;
  extraAdvanced?: ReactNode;
  shortcutOnly?: boolean;
}) {
  const {
    config: { shortcuts },
  } = useManagementConfig();
  const { $tr, clipboard } = useWorkspace();
  const groups: { label: string; entries: MenuEntry[]; extra?: ReactNode; before?: ReactNode }[] = [
    {
      label: messages.editData,
      extra: (
        <>
          {extraEdit}
          {translation}
        </>
      ),
      entries: [
        ["edit", single ? messages.editData : messages.editSelected, Pencil],
        ["child", single ? messages.addBranch : messages.bulkAddChildren, Plus, !canAddChild],
        ["sibling", single ? messages.addSibling : messages.bulkAddSiblings, Plus],
      ],
    },
    {
      label: messages.viewAndNavigate,
      extra: navigable,
      entries: [
        ["details", messages.fullDetails, List],
        ["expand", messages.bulkExpandBranches, FolderOpen, !hasBranches],
        ["collapse", messages.bulkCollapseBranches, FolderOpen, !hasBranches],
      ],
    },
    {
      label: messages.branchClipboardActions,
      entries: [
        ["copy", messages.copyBranch, Copy],
        ["cut", messages.cutBranch, Scissors],
        ["paste", messages.pasteAsAChild, ClipboardPaste, !clipboard],
        ["duplicate", messages.bulkDuplicate, Copy],
      ],
    },
    {
      label: messages.advancedActions,
      before: extraAdvanced,
      entries: [
        [
          "delete",
          shortcutOnly
            ? messages.shortcutRemove
            : single
              ? messages.deleteWithAllDescendants
              : messages.deleteSelected,
          Trash2,
        ],
      ],
    },
  ];
  return (
    <div className="operation-menu embedded">
      {groups.map((group) => (
        <div
          key={group.label}
          className="operation-group"
          role="group"
          aria-label={$tr(group.label)}
        >
          {group.before}
          {group.entries.map(([id, label, Icon, unavailable]) => (
            <ActionButton
              type="button"
              className={id === "delete" ? "danger" : undefined}
              key={id}
              disabled={disabled || unavailable}
              {...(id === "child" || id === "sibling"
                ? shortcutProps($tr(label), addRelationShortcuts[id])
                : id === "copy" || id === "cut" || id === "paste" || id === "duplicate"
                  ? managedShortcutProps($tr(label), id, shortcuts)
                  : {})}
              onClick={() => onAction(id)}
            >
              <Icon size={16} />
              {$tr(label)}
            </ActionButton>
          ))}
          {group.extra}
        </div>
      ))}
    </div>
  );
}
