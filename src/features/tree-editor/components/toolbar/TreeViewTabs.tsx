"use client";
import { managedShortcutProps, shortcutControlProps, viewShortcut } from "../../editor-shortcuts";
import { GalleryHorizontal, LayoutGrid, Network, Redo2, Table2, Undo2 } from "lucide-react";
import { useManagementConfig } from "../../../app-management/useManagementConfig";
import { viewTabNames } from "../../../app-management/catalog";
import { useWorkspace } from "../../../../workspace/context";
import type { ViewTab } from "../../../../shared/preferences/management-config";
import { messages } from "../../../../shared/i18n/translations";
import { useTreeCommandActions, useTreeViewCommand } from "../../hooks/useTreeCommandActions";

const viewIcons = { tree: Network, table: Table2, grid: LayoutGrid, slides: GalleryHorizontal };
const historyIcons = { undo: Undo2, redo: Redo2 } as const;

export default function TreeViewTabs({
  compact = false,
  showHistory = false,
}: {
  compact?: boolean;
  showHistory?: boolean;
}) {
  const { $tr, view } = useWorkspace();
  const chooseView = useTreeViewCommand();
  const commands = useTreeCommandActions();
  const { config } = useManagementConfig();
  return (
      <div className="view-tabs" data-focus-group="views">
        {config.viewTabs.map((id) => {
          if (showHistory && (id === "grid" || id === "slides")) return null;
          return (
            <ViewTabButton key={id} id={id} name={$tr(viewTabNames[id])} compact={compact}
              active={view === id} shortcut={shortcutControlProps($tr(viewTabNames[id]), viewShortcut[id], config.shortcuts)}
              onChoose={() => chooseView(id)}
            />
          );
        })}
        {showHistory &&
          (["undo", "redo"] as const).map((id) => {
            const label = $tr(messages[id]);
            const Icon = historyIcons[id];
            return (
              <button
                key={id}
                type="button"
                aria-label={label}
                {...managedShortcutProps(label, id, config.shortcuts)}
                disabled={commands[id].disabled}
                onClick={commands[id].run}
              >
                <Icon size={16} aria-hidden="true" />
              </button>
            );
          })}
      </div>
  );
}

/** View tabs switch/flip only. Formatting is available through the explicit
 * View menu, so no delayed click or gesture-specific modal is needed. */
function ViewTabButton({ id,name,compact,active,shortcut,onChoose }:{
  id:ViewTab;name:string;compact:boolean;active:boolean;
  shortcut:ReturnType<typeof shortcutControlProps>;onChoose:()=>void;
}) {
  const Icon=viewIcons[id];
  return <button type="button" data-layout-view={id} aria-label={name} {...shortcut}
    aria-pressed={active} className={active?"active":""} onClick={onChoose}>
    <Icon size={16} aria-hidden="true" />
    {!compact&&<span>{name}</span>}
  </button>;
}
