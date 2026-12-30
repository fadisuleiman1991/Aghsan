"use client";
import {CompactField} from "../../../../shared/ui/CompactField";
import Dialog,{type DialogDesktopWidth} from "../../../../shared/ui/Dialog";
import { viewFormatHelpTopic } from "../../../../workspace/dialog-help-topics";
import { ContextHelpButton } from "../../../../workspace/components/DialogHelp";
import { FilteredHierarchySetting } from "../FilteredHierarchySetting";
import SettingsCheckRow from "../../../../shared/ui/SettingsCheckRow";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { useRef, useState } from "react";
import { Popover } from "radix-ui";
import KeyboardPopover from "../../../../shared/ui/KeyboardPopover";
import { usePreferences } from "../../../preferences/preferences";
import { useSavedState } from "../../../preferences/settings-store";
import { cardFacesPreferenceKey,defaultCardFaces,cardFacesForView,studioFace,type CardFacesSettings,type CardView,type CardSide } from "../../../../domain/trees/card-faces";
import { getLocale } from "../../../../shared/i18n/locales";
import { SlidersHorizontal, ListTree, Eye, ListOrdered, ListFilter, TableProperties, Settings2, Square, FlipHorizontal, Rows3, IndentIncrease } from "lucide-react";
import { useInterfaceProfile } from "../../../preferences/hooks/useInterfaceProfile";
import { useWorkspace } from "../../../../workspace/context";
import TaskStageFormatControl from "../tasks/TaskStageFormatControl";
import TableSettingsPanel, { type TableSettingsMode } from "../table/TableSettingsPanel";
import ActionButton from "../../../../shared/ui/ActionButton";
import CardFacesEditor, { cardFaceKeyboardGroups, type CardFormatSection, type CardFaceFormat } from "../cards/CardFacesEditor";
import { gridColumnOptions } from "../../hooks/useViewFormatting";
import DirectViewExportDialog,{prepareDirectViewPrint,type DirectViewPrintJob} from "./DirectViewExportDialog";
import { messages } from "../../../../shared/i18n/translations";

export type ViewMode = "tree" | "table" | "grid" | "slides";

export type ViewFormatSection = TableSettingsMode | CardFormatSection | "export" | "outline";
export type ViewFormatTarget = {mode:ViewMode;section?:ViewFormatSection;faceMode?:CardFaceFormat;directJob?:DirectViewPrintJob};
export function prepareViewFormatTarget(w:ReturnType<typeof useWorkspace>,mode:ViewMode,section?:ViewFormatSection,faceMode?:CardFaceFormat):ViewFormatTarget|null{
  if(section==="export"&&(mode==="tree"||mode==="slides")){
    if(w.busy)return null;
    try{
      const directJob=prepareDirectViewPrint(mode,w.tree?.name||w.$tr(messages.export),w.gridColumns||w.autoGridColumns||1,1,w);
      if(!directJob){w.setError?.(messages.allowPrintWindow);return null;}
      w.setBusy?.(true);
      return {mode,section,faceMode,directJob};
    }catch{w.setError?.(messages.allowPrintWindow);return null;}
  }
  return {mode,section,faceMode};
}
/** Availability and dispatch are shared by every menu that exports the current
 * representation. Never switch views to perform a direct presentation export. */
export function currentViewExportState(w:ReturnType<typeof useWorkspace>,transfer:boolean){
  const table=w.view==="table";
  return {
    available:!!w.tree&&transfer&&!!w.exportFile&&!(table&&w.propertySource&&w.tableColumns?.operationsTable),
    disabled:!!w.busy||(table&&!w.tableColumns?.ordered?.length),
  };
}
export function runCurrentViewExport(w:ReturnType<typeof useWorkspace>,transfer:boolean,close:()=>void,open:(target:ViewFormatTarget)=>void){
  const state=currentViewExportState(w,transfer);
  if(!state.available||state.disabled)return;
  if(w.view==="table"){
    close();void w.exportFile("excel-table");return;
  }
  // Prepare the native print window inside this trusted user click, before
  // closing any enclosing modal. Grid only opens the existing settings dialog.
  const target=prepareViewFormatTarget(w,w.view,"export");
  close();if(target)open(target);
}
const formatNames = {
  tree: messages.formatOutlineView,
  table: messages.tableSettingsMenu,
  grid: messages.formatGridView,
  slides: messages.formatSlideView,
};
export const gridFormatKeyboardGroups = ["grid-format", ...cardFaceKeyboardGroups] as const;
const slideFormatKeyboardGroups = ["slide-format", ...cardFaceKeyboardGroups] as const;

export default function ViewFormatControl({ labeled = false }: { labeled?: boolean } = {}) {
  const w=useWorkspace();
  const { $tr, view, gridColumns = 0, autoGridColumns, taskBoard, tree } = w;
  const [dialog, setDialog] = useState<ViewFormatTarget | null>(null);
  const [menu,setMenu]=useState<ViewMode|null>(null);
  const anchor=useRef<HTMLButtonElement>(null);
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
  const Icon = SlidersHorizontal;
  const className = grid
    ? "grid-columns-control"
    : table
      ? "table-settings-button"
      : "view-format-trigger";

  return (
    <>
      <button
        ref={anchor}
        data-desktop-menu-view-format=""
        type="button"
        className={"icon-button " + className}
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        onClick={() => setMenu(menu?null:view)}
      >
        <Icon size={17} aria-hidden="true" />
        {table && labeled && <span className="workspace-action-label">{label}</span>}
      </button>
      {menu && <ViewFormatChoicePopup mode={menu} anchor={anchor.current} onClose={()=>setMenu(null)} onChoose={(section,faceMode)=>{setMenu(null);setDialog(prepareViewFormatTarget(w,menu,section,faceMode));}} />}
      {dialog && <ViewFormatDialog open {...dialog} onClose={() => setDialog(null)} />}
    </>
  );
}

export const tableSettingsChoices = [
  { mode: "size", label: messages.tableColumnFormatOptions, icon: Settings2 },
  { mode: "categories", label: messages.tableColumnVisibilityOptions, icon: Eye },
  { mode: "order", label: messages.tableColumnOrderOptions, icon: ListOrdered },
  { mode: "filter", label: messages.tableColumnFilterSortOptions, icon: ListFilter },
] as const;

export function useFaceFieldsLocked() {
  const {tree}=useWorkspace();
  const [settings]=useSavedState<CardFacesSettings>(cardFacesPreferenceKey(tree?.id),defaultCardFaces);
  return (view:CardView,side:CardSide)=>{const faces=cardFacesForView(settings,view);return studioFace(faces.studio?.[side]).enabled;};
}
export const cardFaceFormatChoices=[
  {mode:"format",label:messages.cardFormatStyle,icon:Settings2},
  {mode:"visibility",label:messages.cardFormatVisibility,icon:Eye},
  {mode:"order",label:messages.cardFormatOrder,icon:ListOrdered},
] as const;
const cardSettingsChoices = [
  {mode:"general",label:messages.formatGeneralSettings,icon:Settings2},
  {mode:"front",label:messages.frontFace,icon:Square},
  {mode:"back",label:messages.backFace,icon:FlipHorizontal},
] as const;

/** A direct view settings entry opens a menu, never an intermediate modal. */
export function ViewFormatChoicePopup({mode,anchor,onClose,onChoose}:{mode:ViewMode;anchor:HTMLElement|null;onClose:()=>void;onChoose:(section:Exclude<ViewFormatSection,"export">,faceMode?:CardFaceFormat)=>void}) {
  const w=useWorkspace();
  const {$tr,propertySource,tableColumns}=w;

  const {language}=usePreferences();
  const virtualRef=useRef<HTMLElement|null>(anchor);virtualRef.current=anchor;
  const {shows}=useInterfaceProfile();
  const [side,setSide]=useState<"front"|"back"|null>(null);
  const fieldsLocked=useFaceFieldsLocked();
  const choices=mode==="tree"?[{mode:"outline" as const,label:messages.formatOutlineView,icon:Settings2}]:mode==="table"?tableSettingsChoices:cardSettingsChoices.filter(choice=>choice.mode==="general"||shows("cardFaces"));
  const content=<div className="table-settings-menu view-format-choice-list" role="group" aria-label={$tr(formatNames[mode])}>
    {side ? cardFaceFormatChoices.map(({mode:faceMode,label,icon:Icon})=><ActionButton key={faceMode} className="preference-menu-option" disabled={(faceMode==="visibility"||faceMode==="order")&&fieldsLocked(mode as CardView,side)} onClick={()=>onChoose(side,faceMode)}><Icon size={17} aria-hidden="true"/><span>{$tr(label)}</span></ActionButton>) : choices.map(({mode:section,label,icon:Icon})=><ActionButton key={section} className="preference-menu-option" onClick={()=>section==="front"||section==="back"?setSide(section):onChoose(section)}><Icon size={17} aria-hidden="true"/><span>{$tr(label)}</span></ActionButton>)}
    {mode==="table"&&propertySource&&<ActionButton className="preference-menu-option" aria-pressed={tableColumns.operationsTable}
      onClick={()=>{tableColumns.setOperationsTable(!tableColumns.operationsTable);onClose();}}><TableProperties size={17} aria-hidden="true"/><span>{$tr(messages.propertyOperationsTable)}</span></ActionButton>}
  </div>;
  if(!anchor) return content;
  return <Popover.Root open onOpenChange={open=>{if(!open)onClose();}}>
    <Popover.Anchor virtualRef={virtualRef}/>
    <Popover.Portal container={anchor.closest<HTMLElement>("[data-workspace-fullscreen], :fullscreen")??undefined}>
      <KeyboardPopover className="preference-menu view-format-popover" sideOffset={5} collisionPadding={8}
        align="start" dir={getLocale(language).direction} aria-label={$tr(formatNames[mode])}
        onCloseAutoFocus={event=>event.preventDefault()}>{content}</KeyboardPopover>
    </Popover.Portal>
  </Popover.Root>;
}

/** Widen only the dense multi-column field controls, not simple format menus. */
function formatDesktopWidth(mode:ViewMode,section?:ViewFormatSection,faceMode?:CardFaceFormat):DialogDesktopWidth|undefined {
  if(mode==="table"&&(section==="filter"||section==="categories"))return "spacious";
  if((mode==="grid"||mode==="slides")&&(section==="front"||section==="back")&&(!faceMode||faceMode==="visibility"))return "spacious";
}

export function TableSettingsNavigation({ onClose }: { onClose: () => void }) {
  const w=useWorkspace();
  const { $tr, tableColumns, propertySource } = w;
  const [mode, setMode] = useState<TableSettingsMode | null>(null);
  const title = $tr(tableSettingsChoices.find(choice=>choice.mode===mode)?.label ?? messages.tableSettingsMenu);
  return (
    <Dialog
      className={"modal view-format-dialog" + (!mode ? " table-settings-menu-dialog" : "")}
      data-view-format="table"
      desktopWidth={formatDesktopWidth("table",mode??undefined)}
      navigationKey={mode ?? "table-menu"}
      allowChild
      open
      title={title}
      headingActions={<ContextHelpButton topic={viewFormatHelpTopic("table",mode??undefined)} title={title} />}
      onCloseRequest={()=>mode ? setMode(null) : onClose()}
    >
      {mode ? <TableSettingsPanel key={mode} mode={mode} /> : (
        <div className="table-settings-menu" role="group" aria-label={$tr(messages.tableSettingsMenu)}>
          {tableSettingsChoices.map(({mode, label, icon: Icon})=>(
            <ActionButton key={mode} className="preference-menu-option" onClick={()=>setMode(mode)}>
              <Icon size={17} aria-hidden="true" /><span>{$tr(label)}</span>
            </ActionButton>
          ))}
          {propertySource && <ActionButton className="preference-menu-option"
            aria-pressed={tableColumns.operationsTable}
            onClick={()=>{tableColumns.setOperationsTable(!tableColumns.operationsTable);onClose();}}>
            <TableProperties size={17} aria-hidden="true" /><span>{$tr(messages.propertyOperationsTable)}</span>
          </ActionButton>}
        </div>
      )}
    </Dialog>
  );
}

export function ViewFormatDialog({
  open,
  onClose,
  mode, section, faceMode, directJob,
}: {
  open: boolean;
  onClose: () => void;
  mode?: ViewMode; section?:ViewFormatSection; faceMode?:CardFaceFormat; directJob?:DirectViewPrintJob;
}) {
  const { $tr, view, tree, taskBoard, previewGridLevel, displayScope } = useWorkspace();
  const current = mode ?? view;
  if (!open) return null;
  if(section==="export"&&current!=="table")return current==="grid"||directJob?<DirectViewExportDialog mode={current} directJob={directJob} onClose={onClose}/>:null;
  if (current === "table" && !section) return <TableSettingsNavigation onClose={onClose} />;
  const cardSection=section==="general"||section==="front"||section==="back" ? section : undefined;
  const tableSection=tableSettingsChoices.find(choice=>choice.mode===section);
  const cardChoice=cardSettingsChoices.find(choice=>choice.mode===section);
  const board=current==="grid"&&(taskBoard || previewGridLevel?.(displayScope??null,false).taskBoard);
  if(board && cardSection==="general") return <TaskStageFormatControl key={tree?.id} dialogOnly section="general" onClose={onClose}/>;
  const dialogTitle = $tr(tableSection?.label ?? formatNames[current]) + (cardChoice ? " · "+$tr(cardChoice.label):"") + (faceMode?" · "+$tr(cardFaceFormatChoices.find(choice=>choice.mode===faceMode)?.label??messages.cardFormatVisibility):"");
  return (
    <Dialog
      className="modal view-format-dialog"
      data-view-format={current}
      desktopWidth={formatDesktopWidth(current,section,faceMode)}
      open
      allowChild
      title={dialogTitle}
      headingActions={<ContextHelpButton topic={viewFormatHelpTopic(current,section,faceMode)} title={dialogTitle} />}
      keyboardGroups={
        current === "grid"
          ? gridFormatKeyboardGroups
          : current === "slides"
            ? slideFormatKeyboardGroups
            : undefined
      }
      onCloseRequest={onClose}
    >
      {current === "table" && tableSection ? <TableSettingsPanel mode={tableSection.mode} /> : current === "grid" ? (
        <GridFormatFields key={tree?.id} section={cardSection} faceMode={faceMode} />
      ) : current === "slides" ? (
        <SlideFormatFields key={tree?.id} section={cardSection} faceMode={faceMode} />
      ) : (
        <div className="view-format-fields">
          <ViewFormatFields mode="tree" />
        </div>
      )}
    </Dialog>
  );
}

export function GridFormatFields({section,faceMode}:{section?:CardFormatSection;faceMode?:CardFaceFormat}={}) {
  const {
    $tr,
    gridColumns = 0,
    setGridColumns,
  } = useWorkspace();
  const countLabel = $tr(messages.cardsPerRow);
  const { shows } = useInterfaceProfile();
  return (
    <div className={"grid-format-fields"+(section==="general"?" card-general-format":"")}>
      {(!section||section==="general") && <div className="view-format-fields" data-focus-group="grid-format">
        <CompactField className="card-count-setting" label={countLabel}>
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
        </CompactField>
      </div>}
      {shows("cardFaces") && <CardFacesEditor mode="grid" section={section} faceMode={faceMode} />}
    </div>
  );
}

function SlideFormatFields({section,faceMode}:{section?:CardFormatSection;faceMode?:CardFaceFormat}={}) {
  const { shows } = useInterfaceProfile();
  return (
    <div className={"slide-format-fields"+(section==="general"?" card-general-format":"")}>
      {(!section||section==="general") && <div className="view-format-fields" data-focus-group="slide-format">
        <ViewFormatFields mode="slides" />
      </div>}
      {shows("cardFaces") && <CardFacesEditor mode="slides" section={section} faceMode={faceMode} />}
    </div>
  );
}

export function ViewFormatFields({ mode }: { mode?: "tree" | "slides" } = {}) {
  const { $tr, view, outlineFormat, setOutlineFormat, slideFormat, setSlideFormat } =
    useWorkspace();
  const outline = (mode ?? view) === "tree";
  return outline ? (
    <div className="operation-menu embedded outline-format-operations">
      <div className="operation-group" role="group" data-operation-group="">
      <CompactField leadingIcon={<Rows3 />} label={$tr(messages.outlineRowDensity)}>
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
      </CompactField>
      <CompactField leadingIcon={<IndentIncrease />} label={$tr(messages.outlineLevelSpacing)}>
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
      </CompactField>
      <FilteredHierarchySetting />
      <SettingsCheckRow data-outline-guides-setting=""
        checked={outlineFormat?.guides ?? false}
        onChange={event => {
          const guides = event.target.checked;
          setOutlineFormat(previous => ({ ...previous, guides }));
        }}>
        <span className="compact-setting-icon"><ListTree aria-hidden="true"/><span>{$tr(messages.showOutlineGuides)}</span></span>
      </SettingsCheckRow>
      </div>
    </div>
  ) : (
    <>
      <SettingsCheckRow checked={slideFormat?.counter ?? true} onChange={event=>{const counter=event.target.checked;setSlideFormat(previous=>({...previous,counter}));}}>{$tr(messages.showSlideCounter)}</SettingsCheckRow>
      <SettingsCheckRow checked={slideFormat?.transition ?? true} onChange={event=>{const transition=event.target.checked;setSlideFormat(previous=>({...previous,transition}));}}>{$tr(messages.animateSlideTransitions)}</SettingsCheckRow>
    </>
  );
}
