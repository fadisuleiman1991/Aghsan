"use client";
import { useManagementConfig } from "../../../app-management/useManagementConfig";
import { useInterfaceProfile } from "../../../preferences/hooks/useInterfaceProfile";
import KeyboardPopover from "../../../../shared/ui/KeyboardPopover";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  Ellipsis,
  Filter,
  Languages,
  Link2,
  Plus,
  Redo2,
  Save,
  Star,
  Undo2,
} from "lucide-react";
import { Popover } from "radix-ui";
import { useWorkspace } from "../../../../workspace/context";
import {
  useTranslationAudit,
  WorkspaceTranslationAuditReport,
} from "../../../../workspace/components/WorkspaceTranslationAudit";
import { useDataLanguages } from "../../../../shared/ui/DataLanguagePicker";
import ActionButton from "../../../../shared/ui/ActionButton";
import { messages } from "../../../../shared/i18n/translations";
import { getLocale } from "../../../../shared/i18n/locales";
import { usePreferences } from "../../../preferences/preferences";
import { useNodeTypeState } from "../fields/NodeTypeProvider";
import SavedViews from "./SavedViews";
import TreeProgress from "./TreeProgress";
import SearchControl from "./SearchControl";
import { ShortcutVisibilityOptions } from "./ShortcutVisibilityControl";
import {
  fullscreenSearchShortcut,
  fullscreenUtilityShortcut,
  managedShortcutProps,
} from "../../editor-shortcuts";
import { useTreeCommandActions } from "../../hooks/useTreeCommandActions";

type Screen = "actions" | "translation" | "filter" | "shortcuts";
type DialogName = "saved" | "report" | "results" | "exam";

export default function FullscreenMoreActions({ hideHistory = false }: { hideHistory?: boolean }) {
  const { profile, shows } = useInterfaceProfile();
  const enabled = profile.shown[profile.active];
  const {
    config: { shortcuts },
  } = useManagementConfig();
  const {
    $tr,
    favoritesReady,
    favoritesOnly,
    setFavoritesOnly,
    canEdit,
    proposesEdits,
    busy,
    layoutHistory,
    canToggleNodeShortcuts,
  } = useWorkspace();
  const commands = useTreeCommandActions();
  const { language } = usePreferences();
  const audit = useTranslationAudit();
  const languages = useDataLanguages();
  const nodeType = useNodeTypeState();
  const quiz = nodeType?.quiz;
  const resultsLabel = $tr(quiz ? messages.quizResult : messages.taskProgress);
  const trigger = useRef<HTMLButtonElement>(null);
  const launchingDialog = useRef(false);
  const filterAction = useRef<HTMLButtonElement>(null);
  const translationAction = useRef<HTMLButtonElement>(null);
  const shortcutsAction = useRef<HTMLButtonElement>(null);
  const continuation = useRef<Screen | null>(null);
  const [open, setOpen] = useState(false);
  const [screen, setScreen] = useState<Screen>("actions");
  const [dialog, setDialog] = useState<DialogName>();
  useEffect(() => {
    const openSearch = () => {
      setScreen("filter");
      setOpen(true);
    };
    document.addEventListener(fullscreenSearchShortcut, openSearch);
    return () => document.removeEventListener(fullscreenSearchShortcut, openSearch);
  }, []);
  useEffect(() => {
    if (!open || screen !== "actions" || !continuation.current) return;
    const target =
      continuation.current === "filter"
        ? filterAction
        : continuation.current === "shortcuts"
          ? shortcutsAction
          : translationAction;
    continuation.current = null;
    target.current?.focus({ preventScroll: true });
  }, [open, screen]);
  function previous() {
    continuation.current = screen;
    setScreen("actions");
  }
  const label = $tr(messages.fullscreenMoreActions);
  const back = (
    <ActionButton type="button" onClick={previous}>
      <ArrowLeft size={16} aria-hidden="true" />
      {$tr(messages.backToPreviousForm)}
    </ActionButton>
  );
  const changeOpen = (next: boolean) => {
    if (next) setScreen("actions");
    setOpen(next);
  };
  const launch = (target: DialogName) => {
    launchingDialog.current = true;
    changeOpen(false);
    setDialog(target);
  };
  useEffect(() => {
    function runUtility(event: Event) {
      if (
        !(event.target instanceof Element) ||
        trigger.current?.closest("[data-workspace-fullscreen]") !== event.target
      )
        return;
      const action = (event as CustomEvent).detail;
      if (!enabled.includes(action)) return;
      if (action === "favorites" && favoritesReady) {
        setFavoritesOnly(!favoritesOnly);
        setOpen(false);
      } else if (action === "savedViews") {
        setOpen(false);
        setDialog("saved");
      } else if (action === "translation" && audit) {
        setScreen("translation");
        setOpen(true);
      } else if (action === "results" && (quiz || nodeType?.tasks)) {
        setOpen(false);
        setDialog("results");
      } else return;
      event.preventDefault();
    }
    document.addEventListener(fullscreenUtilityShortcut, runUtility);
    return () => document.removeEventListener(fullscreenUtilityShortcut, runUtility);
  }, [audit, enabled, favoritesOnly, favoritesReady, nodeType?.tasks, quiz, setFavoritesOnly]);
  const add = () => {
    launchingDialog.current = true;
    changeOpen(false);
    commands.add.run();
  };
  const closeDialog = () => {
    setDialog(undefined);
    trigger.current?.focus({ preventScroll: true });
  };
  const selectLanguage = (code: string) => {
    audit?.select(code);
    changeOpen(false);
  };
  return (
    <>
      <Popover.Root open={open} onOpenChange={changeOpen}>
        <Popover.Trigger
          ref={trigger}
          type="button"
          className="icon-button fullscreen-more-actions-trigger"
          title={label}
          aria-label={label}
        >
          <Ellipsis size={18} aria-hidden="true" />
        </Popover.Trigger>
        {open && (
          <Popover.Portal
            container={
              trigger.current?.closest<HTMLElement>("[data-workspace-fullscreen]") ?? undefined
            }
          >
            <KeyboardPopover
              dir={getLocale(language).direction}
              sideOffset={5}
              collisionPadding={8}
              align="end"
              className={
                "preference-menu view-format-popover fullscreen-more-actions" +
                (screen === "filter" ? " fullscreen-filter-options" : "")
              }
              aria-label={label}
              onCloseAutoFocus={(event) => {
                if (launchingDialog.current) {
                  event.preventDefault();
                  launchingDialog.current = false;
                }
              }}
              onEscapeKeyDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (screen !== "actions") previous();
                else changeOpen(false);
              }}
            >
              {screen === "actions" ? (
                <>
                  {shows("savedViews") && (
                    <ActionButton
                      type="button"
                      {...managedShortcutProps($tr(messages.savedViews), "savedViews", shortcuts)}
                      onClick={() => launch("saved")}
                    >
                      <Bookmark size={16} aria-hidden="true" />
                      {$tr(messages.savedViews)}
                    </ActionButton>
                  )}
                  {shows("favorites") && (
                    <ActionButton
                      type="button"
                      disabled={!favoritesReady}
                      aria-pressed={favoritesOnly}
                      {...managedShortcutProps($tr(messages.favoriteNodes), "favorites", shortcuts)}
                      onClick={() => {
                        setFavoritesOnly(!favoritesOnly);
                        changeOpen(false);
                      }}
                    >
                      <Star
                        size={16}
                        aria-hidden="true"
                        fill={favoritesOnly ? "currentColor" : "none"}
                      />
                      {$tr(messages.favoriteNodes)}
                    </ActionButton>
                  )}
                  {shows("translation") && audit && (
                    <button
                      className="action-button"
                      ref={translationAction}
                      type="button"
                      {...managedShortcutProps(
                        $tr(messages.dataTranslationReview),
                        "translation",
                        shortcuts,
                      )}
                      onClick={() => setScreen("translation")}
                    >
                      <Languages size={16} aria-hidden="true" />
                      {$tr(messages.dataTranslationReview)}
                    </button>
                  )}
                  {shows("results") && (quiz || nodeType?.tasks) && (
                    <ActionButton
                      type="button"
                      {...managedShortcutProps(resultsLabel, "results", shortcuts)}
                      onClick={() => launch("results")}
                    >
                      <ChartNoAxesColumnIncreasing size={16} aria-hidden="true" />
                      {resultsLabel}
                    </ActionButton>
                  )}
                  {shows("results") && quiz && (
                    <ActionButton type="button" onClick={() => launch("exam")}>
                      <ClipboardList size={16} aria-hidden />
                      {$tr(messages.quizExam)}
                    </ActionButton>
                  )}
                  {shows("shortcuts") && canToggleNodeShortcuts && (
                    <button
                      className="action-button"
                      type="button"
                      ref={shortcutsAction}
                      onClick={() => setScreen("shortcuts")}
                    >
                      <Link2 size={16} aria-hidden="true" />
                      {$tr(messages.nodeShortcutDisplay)}
                    </button>
                  )}
                  <hr className="preference-menu-divider" />
                  <button
                    type="button"
                    className="action-button"
                    ref={filterAction}
                    {...managedShortcutProps($tr(messages.searchNodes), "search", shortcuts)}
                    onClick={() => setScreen("filter")}
                  >
                    <Filter size={16} aria-hidden="true" />
                    {$tr(messages.filterOptions)}
                  </button>
                  {canEdit && (
                    <ActionButton
                      type="button"
                      {...managedShortcutProps($tr(messages.addNode), "add", shortcuts)}
                      disabled={commands.add.disabled}
                      onClick={add}
                    >
                      <Plus size={16} aria-hidden="true" />
                      {$tr(messages.addNode)}
                    </ActionButton>
                  )}
                  {(canEdit || layoutHistory) && (
                    <ActionButton
                      type="button"
                      {...managedShortcutProps(
                        $tr(proposesEdits ? messages.collaborationSubmit : messages.saveChanges),
                        "save",
                        shortcuts,
                      )}
                      disabled={commands.save.disabled}
                      onClick={commands.save.run}
                    >
                      <Save size={16} aria-hidden="true" />
                      {$tr(
                        busy
                          ? messages.saving
                          : proposesEdits
                            ? messages.collaborationSubmit
                            : messages.saveChanges,
                      )}
                    </ActionButton>
                  )}
                  {!hideHistory && (
                    <>
                      <ActionButton
                        type="button"
                        {...managedShortcutProps($tr(messages.undo), "undo", shortcuts)}
                        disabled={commands.undo.disabled}
                        onClick={commands.undo.run}
                      >
                        <Undo2 size={16} aria-hidden="true" />
                        {$tr(messages.undo)}
                      </ActionButton>
                      <ActionButton
                        type="button"
                        {...managedShortcutProps($tr(messages.redo), "redo", shortcuts)}
                        disabled={commands.redo.disabled}
                        onClick={commands.redo.run}
                      >
                        <Redo2 size={16} aria-hidden="true" />
                        {$tr(messages.redo)}
                      </ActionButton>
                    </>
                  )}
                </>
              ) : screen === "shortcuts" ? (
                <>
                  {back}
                  <ShortcutVisibilityOptions onChoose={() => changeOpen(false)} />
                </>
              ) : screen === "filter" ? (
                <>
                  {back}
                  <div className="preference-menu-title">{$tr(messages.filterOptions)}</div>
                  <SearchControl focusOnMount />
                </>
              ) : (
                <>
                  {back}
                  <div className="preference-menu-title">
                    {$tr(messages.dataTranslationReviewChoose)}
                  </div>
                  {languages.map((entry) => (
                    <ActionButton
                      key={entry.code}
                      type="button"
                      aria-pressed={entry.code === audit?.code}
                      onClick={() => selectLanguage(entry.code)}
                    >
                      <bdi lang={entry.code}>{entry.name}</bdi>
                    </ActionButton>
                  ))}
                  {!!audit?.code && (
                    <>
                      <hr className="preference-menu-divider" />
                      <ActionButton type="button" onClick={() => launch("report")}>
                        {$tr(messages.dataTranslationReviewReport)}
                      </ActionButton>
                      <ActionButton type="button" onClick={() => selectLanguage("")}>
                        {$tr(messages.dataTranslationReviewOff)}
                      </ActionButton>
                    </>
                  )}
                </>
              )}
            </KeyboardPopover>
          </Popover.Portal>
        )}
      </Popover.Root>
      {dialog === "saved" && <SavedViews onClose={closeDialog} />}
      {dialog === "report" && <WorkspaceTranslationAuditReport onClose={closeDialog} />}
      {(dialog === "results" || dialog === "exam") && (
        <TreeProgress
          onClose={closeDialog}
          initialDialog={dialog === "exam" ? "exam" : "progress"}
        />
      )}
    </>
  );
}
