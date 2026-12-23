"use client";
import { isPropertyTree } from "../../../../domain/properties/property-tree";
import { ChevronDown, Copy, GripVertical, RotateCcw } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { messages } from "../../../../shared/i18n/translations";
import { DialogDisclosureToggle, revealDialogSection } from "../../../../shared/ui/Dialog";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import ExpressionInput, { ExpressionReferenceTree, type ExpressionInputControls } from "../../../../shared/ui/ExpressionInput";
import ListOrderButtons from "../../../../shared/ui/ListOrderButtons";
import { useSortableDrag } from "../../../../shared/ui/hooks/useSortableDrag";
import {
  cardFacesPreferenceKey, cardFields, defaultCardFaces, defaultCardFacesForTree, cardFacesForView, hasPreviousQuizPreset,
  updateCardFacesForView, copyCardSide, linkedCardView,
  moveCardField, otherCardView, setCardViewsLinked, maxCardTemplateLength,
  studioFace, studioGestures, studioActions, swapStudioAction, gestureForStudioAction,
  type StudioGesture, type CardSide,
  type CardFaces, type CardFacesSettings, type CardField, type CardView,
} from "../../../../domain/trees/card-faces";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";
import { useSavedState } from "../../../preferences/settings-store";
import { groupedPropertyFields, selectablePropertyFields } from "../../property-field-tree";
import { PropertyFieldBranch, PropertyFieldBranches } from "../../../../shared/ui/PropertyFieldBranches";

export const cardFaceKeyboardGroups = [
  "card-front", "card-back", "card-templates",
] as const;

type Side = CardSide;
type FieldChoice = { key: string; label: string };
const newField = (key: string): CardField => ({ key, showName: false, expression: "" });
const sideName = (side: Side) => side === "front" ? messages.frontFace : messages.backFace;

export default function CardFacesEditor({ mode = "grid" }: { mode?: CardView } = {}) {
  const { tree, $tr, cardColumnKeys: keys, label, builtInCardFields,
    activeType, gridFlipOnClick, slideFlipOnClick, ownGridFlipOnClick, ownSlideFlipOnClick,
    setGridFlipOnClick, setSlideFlipOnClick } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const [settings, setSettings] = useSavedState<CardFacesSettings>(
    cardFacesPreferenceKey(tree?.id), defaultCardFaces,
  );
  const quiz = activeType?.semantics === "quiz" || tree?.type === "quiz";
  // Show this view's saved choice even while its live behavior follows the source.
  const flip = mode === "grid" ? ownGridFlipOnClick ?? gridFlipOnClick
    : ownSlideFlipOnClick ?? slideFlipOnClick;
  const setFlip = mode === "grid" ? setGridFlipOnClick : setSlideFlipOnClick;
  const savedFaces = cardFacesForView(settings, mode);
  const previousQuizPreset = quiz && hasPreviousQuizPreset(savedFaces);
  const faces = previousQuizPreset ? defaultCardFacesForTree(true) : savedFaces;
  const source = linkedCardView(settings);
  const readOnly = !!source && source !== mode;
  const other = otherCardView(mode);
  const targetView = $tr(other === "slides" ? messages.slides : messages.grid);
  const [status, setStatus] = useState("");
  const appManaged = (tree?.id?.startsWith("system-") || isPropertyTree(tree)) ?? false;
  const labels = new Map(
    [...cardFields(tree?.propertyDefinitions ?? [], activeLanguage), ...(builtInCardFields ?? [])]
      .map(({ key, name }) => [key, key.startsWith("p:") ? name : $tr(name)]),
  );
  for (const key of keys ?? []) if (!labels.has(key)) labels.set(key, label(key));
  const fields = [...labels].map(([key, label]) => ({ key, label }));
  const update = (recipe: (old: CardFaces) => CardFaces) =>
    setSettings((old) => updateCardFacesForView(old, mode, (current) =>
      quiz ? {
        ...recipe(hasPreviousQuizPreset(current) ? defaultCardFacesForTree(true) : current),
        quizLayout: "classic",
      } : recipe(current),
    ));
  return (
    <div className="card-faces-editor" data-card-faces-view={mode} data-card-settings-read-only={readOnly || undefined}>
      <span className="card-face-copy-status" role="status">{status}</span>
      <label className="check-label">
        <input type="checkbox" checked={readOnly} disabled={source === mode}
          onChange={(event) => {
            const checked = event.target.checked;
            setSettings((old) => setCardViewsLinked(old, mode, checked));
          }}
          data-link-card-views="" />
        {$tr(messages.cardLinkViewSettings, targetView)}
      </label>
      <div className="card-setting-sections">
        {(["front", "back"] as const).map((side) => (
          <CardSettingSection key={side} name={side} label={$tr(sideName(side))}>
            <CardSideSettings side={side} fields={fields} faces={faces} appManaged={appManaged}
              update={update} readOnly={readOnly}
              copySide={() => {
                update((old) => copyCardSide(old, side === "front" ? "back" : "front"));
                setStatus($tr(messages.cardSideSettingsCopied));
              }} />
          </CardSettingSection>
        ))}
        <CardSettingSection name="expression" label={$tr(messages.displayTemplate)}>
          <CardTemplates fields={fields} templates={faces.templates} studio={faces.studio} update={update} appManaged={appManaged} readOnly={readOnly} />
        </CardSettingSection>
      </div>
      <div className="card-settings-actions" data-card-settings-actions="">
        <label className="check-label">
          <input type="checkbox" checked={flip === true} disabled={readOnly} data-card-flip-setting=""
            onChange={(event) => { if (!readOnly) setFlip?.(event.target.checked); }} />
          {$tr(messages.gridFlipCardOnClick)}
        </label>
        <button type="button" className="button card-reset-trigger" data-reset-card-defaults="" disabled={readOnly}
          onClick={() => {
            if (readOnly) return;
            update(() => structuredClone(defaultCardFacesForTree(quiz)));
            setFlip?.(false);
            setStatus($tr(messages.cardDefaultsRestored));
          }}>
          <RotateCcw size={15} aria-hidden="true" />
          {$tr(messages.cardRestoreDefaults)}
        </button>
      </div>
    </div>
  );
}

function CardSettingSection({ name, label, children }: {
  name: string; label: string; children: React.ReactNode;
}) {
  const panel = useId();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    const body = anchor.current?.closest<HTMLElement>(".dialog-body");
    if (open && body && anchor.current?.isConnected) revealDialogSection(body, anchor.current);
  }, [open]);
  return (
    <section className="card-setting-section">
      <DialogDisclosureToggle expanded={open} controls={panel} data-card-section={name}
        onClick={(event) => { anchor.current = event.currentTarget; setOpen((value) => !value); }}>
        {label}
      </DialogDisclosureToggle>
      <div id={panel} data-card-section-panel={name} hidden={!open}>{children}</div>
    </section>
  );
}

type FaceUpdate = (recipe: (old: CardFaces) => CardFaces) => void;

function CardSideSettings({
  side, fields, faces, appManaged, update, copySide, readOnly,
}: {
  side: Side; fields: FieldChoice[]; faces: CardFaces; appManaged: boolean;
  update: FaceUpdate;
  copySide: () => void; readOnly: boolean;
}) {
  const { $tr, tree, definitions } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const [order, setOrder] = useState(false);
  const heading = useId();
  const panel = useRef<HTMLFieldSetElement>(null);
  const titleKey = side === "front" ? "showFrontTitle" : "showBackTitle";
  const studio = studioFace(faces.studio?.[side]);
  const displayed = faces[side].filter(({ key, hidden }) => !hidden && fields.some((field) => field.key === key));
  const drag = useSortableDrag({
    axis: "y",
    slots: () => [...(panel.current?.querySelectorAll<HTMLElement>("[data-card-order-key]") ?? [])]
      .map((element) => ({ key: element.dataset.cardOrderKey!, element })),
    scrollContainer: () => panel.current?.closest(".dialog-body") ?? null,
    move: (from, to) => update((old) => ({ ...old, [side]: moveCardField(old[side], from, to) })),
  });
  const visibility = (members: string[], show: boolean) => update((old) => {
    const current = old[side];
    const updated = current.map((field) =>
      members.includes(field.key) ? { ...field, hidden: !show } : field,
    );
    return { ...old, [side]: show
      ? [...updated, ...members.filter((key) => !current.some((field) => field.key === key)).map(newField)]
      : updated };
  });
  function row(field: FieldChoice, index?: number, name = field.label) {
    const { key, label } = field;
    const active = faces[side].find((item) => item.key === key && !item.hidden);
    const { edge, held } = drag.item(key);
    const nameLabel = $tr(messages.showPropertyName) + ": " + label;
    return (
      <div key={key} className="column-order-row card-field-row"
        data-card-order-key={index === undefined ? undefined : key}
        data-column-settings-target={edge} data-column-settings-held={held || undefined}>
        {index !== undefined && (
          <span className="column-grip column-settings-drag" aria-hidden="true"
            title={$tr(messages.dragColumnHeader, label)}
            {...(!readOnly && displayed.length > 1 ? drag.grip(key) : {})}><GripVertical size={16} /></span>
        )}
        <label className="column-visibility-option">
          <input type="checkbox" checked={!!active} onChange={(event) => visibility([key], event.target.checked)} />
          <bdi>{name}</bdi>
        </label>
        {index === undefined && key !== "image" && (
          <input type="checkbox" aria-label={nameLabel} title={nameLabel} disabled={!active}
            checked={!!active?.showName}
            onChange={(event) => {
              const showName = event.target.checked;
              update((old) => ({ ...old, [side]: old[side].map((item) =>
                item.key === key ? { ...item, showName } : item) }));
            }} />
        )}
        {index !== undefined && (
          <ListOrderButtons index={index} count={displayed.length} label={label}
            earlier={$tr(messages.moveColumnEarlier)} later={$tr(messages.moveColumnLater)}
            onMove={(delta) => update((old) => ({
              ...old, [side]: moveCardField(old[side], key, displayed[index + delta]?.key ?? ""),
            }))} />
        )}
      </div>
    );
  }
  function categoryRow(groupName: string, members: readonly FieldChoice[]) {
    const count = members.filter(({ key }) => displayed.some((field) => field.key === key)).length;
    const all = members.length > 0 && count === members.length;
    const mixed = count > 0 && !all;
    return (
      <h3>
        <label className="column-visibility-option">
          <input type="checkbox" checked={all} disabled={!members.length}
            ref={(input) => { if (input) input.indeterminate = mixed; }}
            aria-checked={mixed ? "mixed" : all}
            aria-label={$tr(all ? messages.columnGroupBulkHide : messages.columnGroupBulkShow, groupName)}
            onChange={() => visibility(members.map(({ key }) => key), !all)} />
          <bdi>{groupName}</bdi>
        </label>
      </h3>
    );
  }
  return (
    <fieldset className="card-side-settings" disabled={readOnly} ref={panel} aria-labelledby={heading}
      data-focus-group={cardFaceKeyboardGroups[side === "front" ? 0 : 1]}>
      <legend id={heading}>{$tr(sideName(side))}</legend>
      <div className="card-face-title-choice">
      <label className="check-label">
        <input type="checkbox" checked={studio.enabled} data-card-studio={side}
          onChange={event => {
            const enabled = event.target.checked;
            update(old => ({ ...old, studio: { ...old.studio, [side]: { ...studioFace(old.studio?.[side]), enabled } } }));
          }} />
        {$tr(messages.cardStudio)}
      </label>
        <button type="button" className="button card-side-copy" onClick={copySide}>
          <Copy size={15} aria-hidden="true" />
          {$tr(messages.cardCopySideFrom, $tr(sideName(side === "front" ? "back" : "front")))}
        </button>
      </div>
      {studio.enabled && <div className="card-studio-gestures">
        {studioActions.map(action => <label key={action}>
          <span>{$tr({ flip: messages.cardStudioFlip, open: messages.cardStudioOpen, download: messages.downloadAttachment }[action])}</span>
          <FieldMenu value={gestureForStudioAction(studio, action)} disabled={readOnly}
            aria-label={$tr({ flip: messages.cardStudioFlip, open: messages.cardStudioOpen, download: messages.downloadAttachment }[action])}
            onValueChange={value => {
              const gesture = value as StudioGesture;
              update(old => ({ ...old, studio: { ...old.studio, [side]: swapStudioAction(studioFace(old.studio?.[side]), gesture, action) } }));
            }}>
            {studioGestures.map(gesture => <option value={gesture} key={gesture}>
              {$tr({ tap: messages.cardStudioTap, hold: messages.cardStudioHold, double: messages.cardStudioDouble }[gesture])}
            </option>)}
          </FieldMenu>
        </label>)}
      </div>}
      <fieldset className="card-studio-normal-fields" disabled={studio.enabled} data-studio-disabled={studio.enabled || undefined}>
      <div className="card-face-title-choice">
        <label className="check-label">
          <input type="checkbox" data-card-title-setting={side} checked={faces[titleKey] !== false}
            onChange={(event) => {
              const checked = event.target.checked;
              update((old) => ({ ...old, [titleKey]: checked }));
            }} />
          {$tr(messages.cardShowTitle)}
        </label>
      </div>
      <div className="column-settings-modes">
        <button type="button" className="button" aria-pressed={!order} onClick={() => setOrder(false)}>
          {$tr(messages.tableColumnsCategories)}
        </button>
        <button type="button" className="button" aria-pressed={order} onClick={() => setOrder(true)}>
          {$tr(messages.tableColumnsDisplayOrder)}
        </button>
      </div>
      {order ? (
        <section className="column-order-region">
          {displayed.length ? displayed.map(({ key }, index) => row({ key, label: fields.find((field) => field.key === key)!.label }, index))
            : <p className="column-category-empty">{$tr(messages.cardNoSelectedFields)}</p>}
        </section>
      ) : groupedPropertyFields(fields, tree?.propertyDefinitions ?? definitions ?? [], $tr, appManaged, activeLanguage).map(({ id: group, label: groupName, fields: entries }) => {
        const members = selectablePropertyFields(entries);

        return (
          <section key={group} className="column-order-region" data-card-field-group={group}>
            <PropertyFieldBranch name={groupName} kind="category" label={$tr(messages.expandOrCollapse) + groupName}
              row={categoryRow(groupName, members)}>
              {members.length ? <PropertyFieldBranches fields={entries} depth={1}
                render={(field, name) => row(field, undefined, name)}
                renderCategory={node => categoryRow(node.name, selectablePropertyFields(node.children))} disclosureLabel={name => $tr(messages.expandOrCollapse) + name} />
                : <p className="column-category-empty">{$tr(messages.tableColumnsEmptyCategory)}</p>}
            </PropertyFieldBranch>
          </section>
        );
      })}
      </fieldset>
    </fieldset>
  );
}

function CardTemplates({ fields, templates, studio, update, appManaged, readOnly }: {
  fields: FieldChoice[]; templates: CardFaces["templates"]; studio: CardFaces["studio"]; update: FaceUpdate; appManaged: boolean; readOnly: boolean;
}) {
  const { $tr, tree, definitions } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const [active, setActive] = useState<Side>("front");
  const [backOpen, setBackOpen] = useState(true);
  const backPanel = useId();
  const front = useRef<ExpressionInputControls>(null);
  const back = useRef<ExpressionInputControls>(null);
  const frontDisabled = studioFace(studio?.front).enabled, backDisabled = studioFace(studio?.back).enabled;
  const chosen = active === "back" && backOpen && !backDisabled || frontDisabled && backOpen && !backDisabled ? "back" : "front";
  const input = chosen === "front" ? front : back;
  const inputDisabled = chosen === "front" ? frontDisabled : backDisabled;
  const backLabel = $tr(messages.cardBackTemplate);

  function editor(side: Side) {
    return (
      <fieldset className="card-studio-normal-fields" disabled={side === "front" ? frontDisabled : backDisabled}>
      <ExpressionInput ref={side === "front" ? front : back}
        label={$tr(side === "front" ? messages.cardFrontTemplate : messages.cardBackTemplate)}
        hideVisibleLabel={side === "back"}
        fieldKey={"card-template-" + side} direction="auto" rows={3} maxLength={maxCardTemplateLength}
        value={templates?.[side] ?? ""} references={[]} onFocus={() => setActive(side)}
        onChange={(value) => update((old) => ({
          ...old, templates: { ...old.templates, [side]: value },
        }))} />
      </fieldset>
    );
  }
  return (
    <fieldset className="card-template-editor" disabled={readOnly} data-focus-group={cardFaceKeyboardGroups[2]}>
      <legend>{$tr(messages.displayTemplateOptional)}</legend>
      <div data-card-template-active={active === "front" || undefined}>{editor("front")}</div>
      <div className="card-template-back">
        <button type="button" className="button card-template-back-toggle" data-card-template-back-toggle=""
          aria-expanded={backOpen} aria-controls={backPanel} onClick={() => {
            if (backOpen) setActive("front");
            setBackOpen(!backOpen);
          }}>
          <ChevronDown size={16} aria-hidden="true" />
          {backLabel}
        </button>
        <div id={backPanel} hidden={!backOpen} data-card-template-back-panel=""
          data-card-template-active={backOpen && active === "back" || undefined}>
          {editor("back")}
        </div>
      </div>
      <div className="expression-reference-tree" role="group"
        aria-label={$tr(messages.insertAReferenceIntoTheExpression)}>
        <ExpressionReferenceTree references={fields} cardPalette disabled={inputDisabled || readOnly}
          groups={groupedPropertyFields(fields, tree?.propertyDefinitions ?? definitions ?? [], $tr, appManaged, activeLanguage)}
          preservePointerFocus={() => input.current?.preservePointerFocus() || false}
          onInsert={(key) => input.current?.insert("{{" + key + "}}")} />
      </div>
    </fieldset>
  );
}
