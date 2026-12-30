"use client";
import { useEffect } from "react";
import { useWorkspace } from "../../../workspace/context";
import { useNodeClipboardCommands } from "./useNodeClipboardCommands";
import {
  desktopSearchShortcut,
  fullscreenSearchShortcut,
  fullscreenUtilityShortcut,
  isControlShortcut,
  managedKeyCommand,
  isShortcutTextControl,
} from "../editor-shortcuts";
import { useManagementConfig } from "../../app-management/useManagementConfig";
import { useTreeCommandActions } from "./useTreeCommandActions";
import { useModifierBranchMovement } from "./useModifierBranchMovement";

export function useTreeKeyboardShortcuts(enabled = true) {
  useModifierBranchMovement(enabled);
  const { tree, canEdit, busy, modal, ops, selected, setOps, layoutHistory, clipboard, cancelCut, filterContextIds, filterEligibleIds } = useWorkspace();
  const {
    config: { shortcuts },
  } = useManagementConfig();
  const commands = useTreeCommandActions();
  const nodeCommands = useNodeClipboardCommands();
  useEffect(() => {
    if (!enabled || !tree || busy || modal || ops) return;
    const activeTree = tree;
    function run(action: ReturnType<typeof managedKeyCommand>, event: Event) {
      const target = event.target instanceof Element ? event.target : null;
      if (
        !action ||
        event.defaultPrevented ||
        !target ||
        target.closest(".sidebar,[role=menu],[role=listbox],[role=dialog]") ||
        document.querySelector(
          "dialog[open],[role=menu][data-state=open],.preference-menu[data-state=open]",
        )
      )
        return;
      if (
        (target !== document.body && !target.closest(".workspace")) ||
        isShortcutTextControl(target)
      )
        return;
      if (isControlShortcut(action)) {
        const workspace = target.closest(".workspace") ?? document.querySelector(".workspace");
        const fullscreen = workspace?.querySelector("[data-workspace-fullscreen]");
        const area = fullscreen?.querySelector(".workspace-fullscreen-toolbar, .workspace-command-bar") ?? workspace;
        const buttons =
          area?.querySelectorAll<HTMLButtonElement>(
            `button[data-shortcut-control="${action}"]:not(:disabled)`,
          ) ?? [];
        const button = Array.from(buttons).find((control) => control.getClientRects().length > 0);
        if (button) {
          event.preventDefault();
          button.click();
        } else if (
          fullscreen &&
          !fullscreen.dispatchEvent(
            new CustomEvent(fullscreenUtilityShortcut, {
              bubbles: true,
              cancelable: true,
              detail: action,
            }),
          )
        )
          event.preventDefault();
        return;
      }
      if (layoutHistory) {
        if (action === "save" || action === "undo" || action === "redo") {
          event.preventDefault();
          if (!commands[action].disabled) void commands[action].run();
          return;
        }
        // Layout editing can't add, cut, copy, paste or duplicate system nodes.
        if (action !== "search" && action !== "nodeMenu") return;
      }
      if (action === "search") {
        const fullscreen = document.querySelector("[data-workspace-fullscreen]");
        if (fullscreen && !fullscreen.hasAttribute("data-workspace-fullscreen-wide")) document.dispatchEvent(new Event(fullscreenSearchShortcut));
        else {
          const workspace = target.closest(".workspace") ?? document;
          const desktopMenu = !fullscreen && workspace.querySelector(".desktop-application-menu");
          if (
            desktopMenu &&
            !desktopMenu.dispatchEvent(new Event(desktopSearchShortcut, { cancelable: true }))
          ) {
            event.preventDefault();
            return;
          }
          const field = (fullscreen ?? workspace).querySelector<HTMLElement>(
            ".workspace-toolbar .workspace-search-field :is(input,button,select)",
          );
          if (!field) return;
          field.focus({ preventScroll: true });
          if (field instanceof HTMLInputElement && field.type === "text") field.select();
        }
        event.preventDefault();
        return;
      }
      if (action === "selectAll") {
        if (!canEdit) return;
        const area =
          document.querySelector("[data-workspace-fullscreen] :is(.workspace-fullscreen-toolbar, .workspace-command-bar)") ??
          document.querySelector(".tree-workspace");
        const checkbox = [
          ...(area?.querySelectorAll<HTMLInputElement>("[data-tree-select-all]") ?? []),
        ].find((box) => box.getClientRects().length > 0);
        if (!checkbox || checkbox.disabled) return;
        event.preventDefault();
        if (!checkbox.checked) checkbox.click();
        return;
      }
      const id = target.closest<HTMLElement>("[data-node-id]")?.dataset.nodeId ?? selected;
      const anchor = activeTree.nodes.find((node) => node.id === id);
      if(id&&(filterContextIds?.has(id)||(filterEligibleIds&&!filterEligibleIds.has(id)))&&["nodeMenu","copy","cut","paste","duplicate"].includes(action))return;
      if (action === "nodeMenu") {
        if (!anchor) return;
        event.preventDefault();
        setOps(anchor.id);
      } else if (
        action === "copy" ||
        action === "cut" ||
        action === "paste" ||
        action === "duplicate"
      ) {
        const selection = document.getSelection();
        if ((action === "copy" || action === "cut") && selection && !selection.isCollapsed) return;
        const command = nodeCommands(anchor)[action];
        if (command.disabled) return;
        event.preventDefault();
        command.run();
      } else if (canEdit) {
        event.preventDefault();
        if (!commands[action].disabled) void commands[action].run();
      }
    }
    const keydown = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (event.key === "Escape" && clipboard?.cut && cancelCut && !event.defaultPrevented &&
          target && (target === document.body || target.closest(".workspace")) &&
          !isShortcutTextControl(target) &&
          !document.querySelector("dialog[open],[role=menu][data-state=open],.preference-menu[data-state=open]")) {
        event.preventDefault();
        cancelCut();
        return;
      }
      run(managedKeyCommand(event, shortcuts), event);
    };
    const copy = (event: ClipboardEvent) => run("copy", event);
    const cut = (event: ClipboardEvent) => run("cut", event);
    const paste = (event: ClipboardEvent) => run("paste", event);
    document.addEventListener("keydown", keydown);
    document.addEventListener("copy", copy);
    document.addEventListener("cut", cut);
    document.addEventListener("paste", paste);
    return () => {
      document.removeEventListener("keydown", keydown);
      document.removeEventListener("copy", copy);
      document.removeEventListener("cut", cut);
      document.removeEventListener("paste", paste);
    };
  }, [
    enabled,
    tree,
    canEdit,
    busy,
    modal,
    ops,
    selected,
    setOps,
    layoutHistory,
    clipboard,
    cancelCut,
    commands,
    nodeCommands,
    filterContextIds,filterEligibleIds,
    shortcuts,
  ]);
}
