"use client";
import KeyboardPopover from "../../../../shared/ui/KeyboardPopover";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { useState } from "react";
import { Check, Columns3, LayoutGrid, ListTree, Presentation } from "lucide-react";
import { DropdownMenu, Popover } from "radix-ui";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";
import { getLocale } from "../../../../shared/i18n/locales";
import TaskStageFormatControl from "../tasks/TaskStageFormatControl";
import TableSettingsPanel from "../table/TableSettingsPanel";
import { gridColumnOptions } from "../../hooks/useViewFormatting";
import { messages } from "../../../../shared/i18n/translations";

export default function ViewFormatControl({ labeled = false }: { labeled?: boolean } = {}) {
  const {
    $tr,
    view,
    gridColumns = 0,
    setGridColumns,
    autoGridColumns,
    taskBoard,
    tree,
  } = useWorkspace();
  const { language } = usePreferences();
  const direction = getLocale(language).direction;
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);
  const bindTrigger = (button: HTMLButtonElement | null) => {
    if (button) setPortalHost(button.closest<HTMLElement>("[data-workspace-fullscreen]"));
  };
  if (taskBoard) return <TaskStageFormatControl key={tree?.id} />;
  if (view === "grid") {
    const count = gridColumns || autoGridColumns;
    const label = $tr(messages.cardsPerRow);
    const auto = $tr(messages.automatic);
    const accessibleLabel =
      label + ": " + (gridColumns ? count : auto + (count ? " (" + count + ")" : ""));
    return (
      <DropdownMenu.Root dir={direction} modal={false}>
        <DropdownMenu.Trigger
          data-desktop-menu-view-format=""
          ref={bindTrigger}
          className="icon-button grid-columns-control"
          type="button"
          title={accessibleLabel}
          aria-label={accessibleLabel}
          data-count={count}
        >
          <LayoutGrid size={15} aria-hidden="true" />
          <span aria-hidden="true">{count ?? "–"}</span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal container={portalHost ?? undefined}>
          <DropdownMenu.Content
            className="preference-menu grid-columns-menu"
            loop
            align="start"
            sideOffset={5}
            collisionPadding={8}
          >
            <DropdownMenu.Label className="preference-menu-title">{label}</DropdownMenu.Label>
            <DropdownMenu.RadioGroup
              value={String(gridColumns)}
              onValueChange={(value) => setGridColumns(Number(value))}
              aria-label={label}
            >
              {gridColumnOptions.map((n) => (
                <DropdownMenu.RadioItem
                  key={n}
                  value={String(n)}
                  className="preference-menu-option"
                >
                  <span className="preference-menu-check">
                    <DropdownMenu.ItemIndicator>
                      <Check size={14} />
                    </DropdownMenu.ItemIndicator>
                  </span>
                  <bdi>{n || auto}</bdi>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    );
  }
  const outline = view === "tree";
  const table = view === "table";
  if (!table && !outline && view !== "slides") return null;
  const label = $tr(
    table
      ? messages.tableSettingsMenu
      : outline
        ? messages.formatOutlineView
        : messages.formatSlideView,
  );
  const Icon = table ? Columns3 : outline ? ListTree : Presentation;
  return (
    <Popover.Root key={view}>
      <Popover.Trigger
        data-desktop-menu-view-format=""
        ref={bindTrigger}
        type="button"
        className={"icon-button " + (table ? "table-settings-button" : "view-format-trigger")}
        title={label}
        aria-label={label}
      >
        <Icon size={17} aria-hidden="true" />
        {table && labeled && <span className="workspace-action-label">{label}</span>}
      </Popover.Trigger>
      <Popover.Portal container={portalHost ?? undefined}>
        <KeyboardPopover
          className={
            "preference-menu view-format-popover" +
            (table ? " table-format-popover" : " outline-slide-format-popover")
          }
          dir={direction}
          align="start"
          sideOffset={5}
          collisionPadding={8}
          aria-label={label}
        >
          <div className="preference-menu-title">{label}</div>
          {table ? <TableSettingsPanel /> : <ViewFormatFields />}
        </KeyboardPopover>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function ViewFormatFields() {
  const { $tr, view, outlineFormat, setOutlineFormat, slideFormat, setSlideFormat } =
    useWorkspace();
  const outline = view === "tree";
  return outline ? (
    <>
      <label>
        {$tr(messages.outlineRowDensity)}
        <FieldMenu
          aria-label={$tr(messages.outlineRowDensity)}
          value={outlineFormat?.density ?? "default"}
          onValueChange={(fieldValue) => {
            const density = fieldValue as "compact" | "default" | "roomy";
            setOutlineFormat((previous) => ({ ...previous, density }));
          }}
        >
          <option value="compact">{$tr(messages.compactViewSpacing)}</option>
          <option value="default">{$tr(messages.defaultViewSpacing)}</option>
          <option value="roomy">{$tr(messages.roomyViewSpacing)}</option>
        </FieldMenu>
      </label>
      <label>
        {$tr(messages.outlineLevelSpacing)}
        <FieldMenu
          aria-label={$tr(messages.outlineLevelSpacing)}
          value={outlineFormat?.spacing ?? "normal"}
          onValueChange={(fieldValue) => {
            const spacing = fieldValue as "narrow" | "normal" | "wide";
            setOutlineFormat((previous) => ({ ...previous, spacing }));
          }}
        >
          <option value="narrow">{$tr(messages.compactViewSpacing)}</option>
          <option value="normal">{$tr(messages.defaultViewSpacing)}</option>
          <option value="wide">{$tr(messages.roomyViewSpacing)}</option>
        </FieldMenu>
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={outlineFormat?.guides ?? false}
          onChange={(event) => {
            const guides = event.target.checked;
            setOutlineFormat((previous) => ({ ...previous, guides }));
          }}
        />
        {$tr(messages.showOutlineGuides)}
      </label>
    </>
  ) : (
    <>
      <label>
        {$tr(messages.slideImageFit)}
        <FieldMenu
          aria-label={$tr(messages.slideImageFit)}
          value={slideFormat?.image ?? "contain"}
          onValueChange={(fieldValue) => {
            const image = fieldValue as "contain" | "cover";
            setSlideFormat((previous) => ({ ...previous, image }));
          }}
        >
          <option value="contain">{$tr(messages.slideImageContain)}</option>
          <option value="cover">{$tr(messages.slideImageCover)}</option>
        </FieldMenu>
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={slideFormat?.counter ?? true}
          onChange={(event) => {
            const counter = event.target.checked;
            setSlideFormat((previous) => ({ ...previous, counter }));
          }}
        />
        {$tr(messages.showSlideCounter)}
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={slideFormat?.transition ?? true}
          onChange={(event) => {
            const transition = event.target.checked;
            setSlideFormat((previous) => ({ ...previous, transition }));
          }}
        />
        {$tr(messages.animateSlideTransitions)}
      </label>
    </>
  );
}
