"use client";
import { ContextHelpButton } from "../../workspace/components/DialogHelp";
import { useState, type Dispatch, type SetStateAction } from "react";
import { ArrowDown, ArrowUp, Check, RotateCcw } from "lucide-react";
import Dialog from "../../shared/ui/Dialog";
import ActionButton from "../../shared/ui/ActionButton";
import { messages as m } from "../../shared/i18n/translations";
import type { Translate } from "../../workspace/contracts";
import { usePreferences } from "../preferences/preferences";
import FieldMenu from "../../shared/ui/FieldMenu";
import { groupNames, headerControlNames, utilityNames, viewTabNames } from "./catalog";
import {
  defaultManagementConfig,
  interfaceLayoutMatches,
  resetInterfaceLayout,
  shiftOrder,
  type ManagementConfig,
  type ToolbarSize,
} from "../../shared/preferences/management-config";

function PositionList<T extends string>({
  title,
  items,
  names,
  t,
  move,
}: {
  title: string;
  items: readonly T[];
  names: Record<T, string>;
  t: Translate;
  move: (item: T, by: -1 | 1) => void;
}) {
  return (
    <section className="interface-position-group">
      <h3>{t(title)}</h3>
      <ol aria-label={t(title)}>
        {items.map((id, i) => {
          const name = t(names[id]);
          return (
            <li key={id}>
              <span>
                <bdi>{name}</bdi>
              </span>
              {([-1, 1] as const).map((by) => {
                const label = t(by === -1 ? m.systemLayoutEarlier : m.systemLayoutLater, name);
                const Icon = by === -1 ? ArrowUp : ArrowDown;
                const canMove = i + by >= 0 && i + by < items.length;
                return (
                  <button
                    key={by}
                    type="button"
                    className="icon-button"
                    aria-label={label}
                    title={label}
                    aria-disabled={!canMove}
                    onClick={() => {
                      if (canMove) move(id, by);
                    }}
                  >
                    <Icon size={16} aria-hidden="true" />
                  </button>
                );
              })}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
type PositionValues = Pick<
  ManagementConfig,
  "headerControls" | "viewTabs" | "groups" | "utilities"
>;
function allGroups(
  draft: ManagementConfig,
  setDraft: Dispatch<SetStateAction<ManagementConfig>>,
  t: Translate,
) {
  function group<K extends Exclude<keyof PositionValues, "utilities">>(
    key: K,
    title: string,
    names: Record<ManagementConfig[K][number], string>,
  ) {
    return (
      <PositionList<ManagementConfig[K][number]>
        t={t}
        title={title}
        items={draft[key]}
        names={names}
        move={(item, by) =>
          setDraft((current) => ({
            ...current,
            [key]: shiftOrder<ManagementConfig[K][number]>(current[key], item, by),
          }))
        }
      />
    );
  }
  return (
    <>
      {group("headerControls", m.manageHeader, headerControlNames)}
      {group("viewTabs", m.manageViews, viewTabNames)}
      {group("groups", m.systemLayoutToolbarGroups, groupNames)}
      {(["desktop", "compact"] as const).map((size) => (
        <PositionList
          key={size}
          t={t}
          title={size === "desktop" ? m.systemLayoutDesktopTools : m.systemLayoutCompactTools}
          items={draft.utilities[size]}
          names={utilityNames}
          move={(item, by) =>
            setDraft((current) => ({
              ...current,
              utilities: {
                ...current.utilities,
                [size]: shiftOrder(current.utilities[size], item, by),
              },
            }))
          }
        />
      ))}
    </>
  );
}

export default function InterfacePositionsDialog({
  config,
  size,
  onClose,
  onApply,
}: {
  config: ManagementConfig;
  size: ToolbarSize;
  onClose: () => void;
  onApply: (layout: ManagementConfig, size: ToolbarSize) => void;
}) {
  const { t } = usePreferences();
  const [draft, setDraft] = useState(config);
  const [profile, setProfile] = useState(size);
  const dirty = !interfaceLayoutMatches(draft, config) || profile !== size;
  const atDefaults = interfaceLayoutMatches(draft, defaultManagementConfig());
  function applyPositions() {
    if (!dirty) return;
    onApply(draft, profile);
    onClose();
  }
  return (
    <Dialog
      open
      title={t(m.systemEditPositions)}
      headingActions={<ContextHelpButton topic="layoutPositions" title={t(m.systemEditPositions)}/>}
      onCloseRequest={onClose}
      className="modal wide interface-positions-dialog"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          applyPositions();
        }}
      >
        <label className="inline interface-position-profile">
          <span>{t(m.systemLayoutProfile)}</span>
          <FieldMenu
            aria-label={t(m.systemLayoutProfile)}
            value={profile}
            onValueChange={(value) => setProfile(value as ToolbarSize)}
          >
            <option value="desktop">{t(m.manageDesktop)}</option>
            <option value="compact">{t(m.manageCompact)}</option>
          </FieldMenu>
        </label>
        <div className="interface-position-grid">{allGroups(draft, setDraft, t)}</div>
        <div className="interface-position-actions">
          <ActionButton
            type="button"
            className="button"
            disabled={atDefaults}
            onClick={() => setDraft(resetInterfaceLayout)}
          >
            <RotateCcw size={17} aria-hidden="true" />
            {t(m.systemLayoutRestore)}
          </ActionButton>
          <ActionButton type="submit" className="button primary" disabled={!dirty}>
            <Check size={17} aria-hidden="true" />
            {t(m.apply)}
          </ActionButton>
        </div>
      </form>
    </Dialog>
  );
}
