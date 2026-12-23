"use client";
import Dialog from "../../../../shared/ui/Dialog";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { useState } from "react";
import { Columns3, LayoutGrid, ListTree, Presentation } from "lucide-react";
import { useInterfaceProfile } from "../../../preferences/hooks/useInterfaceProfile";
import { useWorkspace } from "../../../../workspace/context";
import TaskStageFormatControl from "../tasks/TaskStageFormatControl";
import TableSettingsPanel from "../table/TableSettingsPanel";
import CardFacesEditor, { cardFaceKeyboardGroups } from "../cards/CardFacesEditor";
import { gridColumnOptions } from "../../hooks/useViewFormatting";
import { messages } from "../../../../shared/i18n/translations";

type ViewMode = "tree" | "table" | "grid" | "slides";

const formatNames = {
  tree: messages.formatOutlineView,
  table: messages.tableSettingsMenu,
  grid: messages.formatGridView,
  slides: messages.formatSlideView,
};
const formatIcons = { tree: ListTree, table: Columns3, grid: LayoutGrid, slides: Presentation };
export const gridFormatKeyboardGroups = ["grid-format", ...cardFaceKeyboardGroups] as const;
const slideFormatKeyboardGroups = ["slide-format", ...cardFaceKeyboardGroups] as const;

export default function ViewFormatControl({ labeled = false }: { labeled?: boolean } = {}) {
  const { $tr, view, gridColumns = 0, autoGridColumns, taskBoard, tree } = useWorkspace();
  const [dialog, setDialog] = useState<ViewMode | null>(null);
  if (taskBoard) return <TaskStageFormatControl key={tree?.id} />;
  const grid = view === "grid";
  const table = view === "table";
  const count = gridColumns || autoGridColumns;
  const auto = $tr(messages.automatic);
  const title = $tr(formatNames[view]);
  const label = grid
    ? $tr(messages.cardsPerRow) +
      ": " +
      (gridColumns ? count : auto + (count ? " (" + count + ")" : ""))
    : title;
  const Icon = formatIcons[view];
  const className = grid
    ? "grid-columns-control"
    : table
      ? "table-settings-button"
      : "view-format-trigger";

  return (
    <>
      <button
        data-desktop-menu-view-format=""
        type="button"
        className={"icon-button " + className}
        title={label}
        aria-label={label}
        aria-haspopup="dialog"
        data-count={grid ? count : undefined}
        onClick={() => setDialog(view)}
      >
        <Icon size={grid ? 15 : 17} aria-hidden="true" />
        {grid && <span aria-hidden="true">{count ?? "–"}</span>}
        {table && labeled && <span className="workspace-action-label">{label}</span>}
      </button>
      {dialog && <ViewFormatDialog open mode={dialog} onClose={() => setDialog(null)} />}
    </>
  );
}

export function ViewFormatDialog({
  open,
  onClose,
  mode,
}: {
  open: boolean;
  onClose: () => void;
  mode?: ViewMode;
}) {
  const { $tr, view, tree } = useWorkspace();
  const current = mode ?? view;
  if (!open) return null;
  return (
    <Dialog
      className="modal view-format-dialog"
      data-view-format={current}
      open
      title={$tr(formatNames[current])}
      keyboardGroups={
        current === "grid"
          ? gridFormatKeyboardGroups
          : current === "slides"
            ? slideFormatKeyboardGroups
            : undefined
      }
      onCloseRequest={onClose}
    >
      {current === "table" ? (
        <TableSettingsPanel />
      ) : current === "grid" ? (
        <GridFormatFields key={tree?.id} />
      ) : current === "slides" ? (
        <SlideFormatFields key={tree?.id} />
      ) : (
        <div className="view-format-fields">
          <ViewFormatFields mode={current} />
        </div>
      )}
    </Dialog>
  );
}

export function GridFormatFields() {
  const {
    $tr,
    gridColumns = 0,
    setGridColumns,
  } = useWorkspace();
  const countLabel = $tr(messages.cardsPerRow);
  const { shows } = useInterfaceProfile();
  return (
    <div className="grid-format-fields">
      <div className="view-format-fields" data-focus-group="grid-format">
        <label>
          {countLabel}
          <FieldMenu
            aria-label={countLabel}
            value={String(gridColumns)}
            onValueChange={(value) => setGridColumns(Number(value))}
          >
            {gridColumnOptions.map((count) => (
              <option key={count} value={count}>
                {count || $tr(messages.automatic)}
              </option>
            ))}
          </FieldMenu>
        </label>
      </div>
      {shows("cardFaces") && <CardFacesEditor mode="grid" />}
    </div>
  );
}

function SlideFormatFields() {
  const { shows } = useInterfaceProfile();
  return (
    <div className="slide-format-fields">
      <div className="view-format-fields" data-focus-group="slide-format">
        <ViewFormatFields mode="slides" />
      </div>
      {shows("cardFaces") && <CardFacesEditor mode="slides" />}
    </div>
  );
}

export function ViewFormatFields({ mode }: { mode?: "tree" | "slides" } = {}) {
  const { $tr, view, outlineFormat, setOutlineFormat, slideFormat, setSlideFormat } =
    useWorkspace();
  const outline = (mode ?? view) === "tree";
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
