"use client";
import { useEffect, useRef, useState } from "react";
import { Menubar } from "radix-ui";
import { BookOpen, FolderOpen, GitBranch, Globe, LayoutGrid, Link2 } from "lucide-react";
import Dialog from "../../shared/ui/Dialog";
import { useDataLanguages } from "../../shared/ui/DataLanguagePicker";
import { useTranslationAudit, WorkspaceTranslationAuditReport } from "./WorkspaceTranslationAudit";
import { shortcutDisplayModes } from "../../domain/trees/node-shortcuts";
import { shortcutModeLabels } from "../../features/tree-editor/components/toolbar/ShortcutVisibilityControl";
import SearchControl from "../../features/tree-editor/components/toolbar/SearchControl";
import { desktopMenuIcons as icons, desktopMenuSections } from "./desktop-menu-icons";
import {
  systemTreeOptions,
  type SystemTreeDestination,
} from "../../features/app-management/system-tree-options";
import { useLibraryExportScope } from "../../features/library/components/LibraryTransferScope";
import { useWorkspace, type WorkspaceController } from "../context";
import { libraryName } from "../../domain/library/localized-library-name";
import type { LibraryTree } from "../../features/library/library-view";
import { messages as m } from "../../shared/i18n/translations";
import { getLocale, locales, supportedLanguages } from "../../shared/i18n/locales";
import { usePreferences, type Theme } from "../../features/preferences/preferences";
import { themeOptions } from "../../features/preferences/components/theme-options";
import { isMetaTree } from "../../domain/meta/meta-tree";
import { useManagementConfig } from "../../features/app-management/useManagementConfig";
import { interfaceItemHidden } from "../../features/app-management/interface-layout";
import { viewTabNames } from "../../features/app-management/catalog";
import { desktopSearchShortcut, viewShortcut } from "../../features/tree-editor/editor-shortcuts";
import { useTreeCommandActions, useTreeViewCommand } from "../../features/tree-editor/hooks/useTreeCommandActions";
import { gridColumnOptions } from "../../features/tree-editor/hooks/useViewFormatting";
import { useNodeClipboardCommands } from "../../features/tree-editor/hooks/useNodeClipboardCommands";
import { useInterfaceProfile } from "../../features/preferences/hooks/useInterfaceProfile";
import { useSavedState } from "../../features/preferences/settings-store";
import type { MotionMode } from "../../shared/motion/motion";
import { useLibraryView } from "../../features/library/hooks/useLibraryView";
import { MenuBranch, MenuDivider, MenuItem, MenuSection } from "./DesktopMenuPrimitives";
import { validTreeAddressId } from "../navigation/tree-address";

type Item = Parameters<typeof MenuItem>[0];

export type DesktopApplicationRoutes = {
  workspace: WorkspaceController;
  recentTrees: LibraryTree[];
  onOpenPicker: () => void;
  onOpenTree: (id: string) => void;
  onSystemTree: (kind: SystemTreeDestination) => void;
  onTraining: () => void;
  inLibrary: (action: () => void) => void;
};
export default function DesktopApplicationMenu({
  application,
  system = false,
  onCardFaces,
  onLayoutOptions,
}: {
  application?: DesktopApplicationRoutes;
  system?: boolean;
  onCardFaces?: () => void;
  onLayoutOptions?: () => void;
}) {
  const w = useWorkspace();
  const { shows } = useInterfaceProfile();
  const app = application?.workspace ?? w;
  const showAppMenus = !!application || !system;
  const t = w.$tr;
  const { config } = useManagementConfig();
  const { language, activeLanguage, setActiveLanguage, languagePacks } = usePreferences();
  const [motion, setMotion] = useSavedState<MotionMode>("account:motion", "auto");
  const { libraryView, setLibraryView } = useLibraryView(w.user?.id || "guest");
  const direction = getLocale(language).direction;
  const bar = useRef<HTMLDivElement>(null);
  const [menuValue, setMenuValue] = useState("");
  const pickTree = () => {
    setMenuValue("");
    application?.onOpenPicker();
  };
  const [searchOpen, setSearchOpen] = useState(false);
  const [auditReport, setAuditReport] = useState(false);
  const audit = useTranslationAudit();
  const dataLanguages = useDataLanguages();
  const searchTrigger = useRef<HTMLElement | null>(null);
  function openSearch() {
    searchTrigger.current =
      bar.current?.querySelector<HTMLElement>('[data-menu-section="view"]') ?? null;
    setSearchOpen(true);
  }
  useEffect(() => {
    const menu = bar.current;
    const run = (event: Event) => {
      event.preventDefault();
      openSearch();
    };
    menu?.addEventListener(desktopSearchShortcut, run);
    return () => menu?.removeEventListener(desktopSearchShortcut, run);
  }, []);
  const exportScope = useLibraryExportScope();
  const commands = useTreeCommandActions();
  const chooseView = useTreeViewCommand();
  const nodeCommands = useNodeClipboardCommands();
  const meta = isMetaTree(w.tree);
  const editable = w.canEdit && !system;
  const canManageAccount = !!w.user && !w.user.must_change;
  const admin = canManageAccount && w.user?.role === "admin";
  const active = !!w.tree;
  const anchor = w.tree?.nodes.find((node) => node.id === w.selected);
  const target = anchor ?? w.tree?.nodes.find((node) => w.multiIds.has(node.id));
  const clipboard = nodeCommands(anchor);
  const toolAvailable = (id: "favorites" | "translation" | "savedViews" | "results") =>
    shows(id) && !interfaceItemHidden(config, "utility-" + id, "desktop");
  const item = (label: string, props: Omit<Item, "label"> = {}) => (
    <MenuItem
      key={label}
      label={t(label)}
      icon={icons[label]}
      shortcuts={config.shortcuts}
      {...props}
    />
  );
  const section = (id: keyof typeof desktopMenuSections) => {
    const label = desktopMenuSections[id];
    return { id, label: t(label), icon: icons[label] };
  };
  const nav = (modal: string) => () => app.setModal(modal);
  function control<E extends HTMLElement>(selector: string) {
    return Array.from(bar.current?.closest(".workspace")?.querySelectorAll<E>(selector) ?? []).find(
      (el) => !!el.getClientRects().length && !el.matches(":disabled"),
    );
  }
  // Existing menus/dialogs remain the single entry point for these controls.
  function activate(selector: string) {
    control(selector)?.click();
  }
  const quick = ".workspace-toolbar ";
  const utility = (id: string) => quick + '[data-shortcut-control="' + id + '"]';
  const results = w.activeType?.semantics === "quiz" ? m.quizResult : m.taskProgress;
  const levelAction =
    w.view === "grid" || w.view === "slides" ? m.previousLevel : m.desktopExpandCollapse;
  return (
    <>
      <Menubar.Root
        ref={bar}
        value={menuValue}
        onValueChange={setMenuValue}
        className="desktop-application-menu"
        dir={direction}
        data-focus-group="desktop-menu"
        aria-label={t(m.desktopMenu)}
      >
        <MenuSection {...section("file")}>
          {application && (
            <MenuBranch
              label={t(m.desktopOpen)}
              icon={FolderOpen}
              disabled={app.busy}
              primaryAction={pickTree}
            >
              {item(m.browseTrees, { icon: FolderOpen, run: pickTree })}
              <MenuDivider />
              <Menubar.Label className="desktop-menu-recent-label">
                {t(m.recentTrees)}
              </Menubar.Label>
              {application.recentTrees.length
                ? application.recentTrees.map((entry) => (
                    <MenuItem
                      key={entry.id}
                      icon={GitBranch}
                      label={libraryName(entry, activeLanguage)}
                      run={() => application.onOpenTree(entry.id)}
                    />
                  ))
                : item(m.noRecentTrees, { disabled: true, icon: BookOpen })}
            </MenuBranch>
          )}
          {showAppMenus && (
            <>
              {item(m.newTree, {
                disabled: app.busy,
                run: () => {
                  const create = () => {
                    if (!app.protect()) return;
                    app.setNewTree({ name: "", type: "content", folder: "" });
                    app.setModal("tree");
                  };
                  if (application) application.inLibrary(create);
                  else create();
                },
              })}
              {item(m.newFolder, { disabled: app.busy, run: () => app.newFolder() })}
              <MenuDivider />
            </>
          )}
          {(editable || w.layoutHistory) &&
            item(w.proposesEdits ? m.collaborationSubmit : m.saveChanges, {
              ...commands.save,
              shortcut: "save",
              icon: icons[m.saveChanges],
            })}
          {!system && (
            <>
              {active &&
                !meta &&
                item(m.saveAsPrivateCopy, { disabled: w.busy, run: () => w.saveAs() })}
              {active &&
                !meta &&
                item(m.saveACopyUsingCurrentFilters, {
                  disabled: w.busy,
                  run: () => w.saveAs(true),
                })}
              {shows("transfer") &&
                (meta && exportScope ? (
                  <MenuBranch label={t(m.export)} icon={icons[m.export]} disabled={w.busy}>
                    {exportScope.options.map(({ label, disabled, destination }) =>
                      item(label, { disabled, run: () => exportScope.open(destination) }),
                    )}
                  </MenuBranch>
                ) : (
                  item(m.export, { disabled: w.busy || !active, run: nav("export") })
                ))}
              {active &&
                !meta &&
                validTreeAddressId(w.tree!.id) &&
                item(m.shareTree, {
                  run: () => activate(".workspace-tree-summary .tree-share-button"),
                })}
              {w.owned &&
                !system &&
                !meta &&
                item(
                  w.tree?.visibility === "public"
                    ? m.makePrivate
                    : admin
                      ? m.publishPublicly
                      : m.requestPublication,
                  {
                    disabled: w.busy || !!w.tree?.pending,
                    run: () =>
                      w.visibility(
                        w.tree?.visibility === "public"
                          ? "private"
                          : admin
                            ? "approve"
                            : "requestPublic",
                      ),
                  },
                )}
            </>
          )}
          {shows("transfer") && showAppMenus && (
            <MenuBranch label={t(m.import)} icon={icons[m.import]}>
              {item(m.importAsANewTree, {
                disabled: app.busy,
                run: () => {
                  if (application) application.inLibrary(() => app.startImport(false));
                  else app.startImport(false);
                },
              })}
              {w.owned &&
                !system &&
                !meta &&
                item(m.desktopImportIntoTree, { disabled: w.busy, run: () => w.startImport(true) })}
            </MenuBranch>
          )}
          <MenuDivider />
          {item(m.home, { disabled: w.busy, run: w.goHome })}
        </MenuSection>

        <MenuSection {...section("edit")}>
          {item(m.undo, {
            ...commands.undo,
            shortcut: active && (!system || w.layoutHistory) ? "undo" : undefined,
          })}
          {item(m.redo, {
            ...commands.redo,
            shortcut: active && (!system || w.layoutHistory) ? "redo" : undefined,
          })}
          {!system && (
            <>
              <MenuDivider />
              {item(m.cutBranch, { ...clipboard.cut, shortcut: "cut" })}
              {item(m.copyBranch, { ...clipboard.copy, shortcut: "copy" })}
              {item(m.desktopPaste, { ...clipboard.paste, shortcut: "paste" })}
              {item(m.desktopDuplicate, { ...clipboard.duplicate, shortcut: "duplicate" })}
              <MenuDivider />
              {item(m.addNode, { ...commands.add, shortcut: "add" })}
              {item(m.addBranch, {
                disabled: !editable || !target || w.busy,
                run: () => target && w.addNode(target.id),
              })}
              {item(m.addSibling, {
                disabled: !editable || !target || w.busy,
                run: () => target && w.addNode(target.parentId),
              })}
              {item(m.editNode, {
                disabled: !editable || !target || w.busy,
                run: () => target && w.editNode(target),
              })}
              {item(m.desktopNodeDelete, {
                disabled: !editable || !target || w.busy,
                run: () => target && w.openNodeOperation(target.id, "delete"),
              })}
              <MenuDivider />
              {shows("schema") &&
                item(m.treeProperties, {
                  disabled: !active || meta || w.busy,
                  run: nav("properties"),
                })}
              {shows("schema") &&
                item(m.nodeLevels, {
                  disabled: !editable || meta || w.busy,
                  run: nav("nodeLevels"),
                })}
              {shows("schema") &&
                item(m.relationTypes, {
                  icon: Link2,
                  disabled: !editable || meta || w.busy,
                  run: nav("relationTypes"),
                })}
              {item(m.rename, { disabled: !w.owned || meta || w.busy, run: nav("treeName") })}
              {item(m.desktopTreeSettings, { disabled: !active || w.busy, run: nav("treeOps") })}
            </>
          )}
          {(!system || w.layoutHistory) &&
            item(m.nodeOperations, {
              disabled: !target || w.busy,
              shortcut: anchor ? "nodeMenu" : undefined,
              run: () => target && w.setOps(target.id),
            })}
          {(!system || w.layoutHistory) && (
            <>
              <MenuDivider />
              {editable &&
                item(m.selectAll, {
                  disabled: !active || w.busy,
                  shortcut: "selectAll",
                  run: () => {
                    const input = control<HTMLInputElement>(quick + "[data-tree-select-all]");
                    if (input && !input.checked) input.click();
                  },
                })}
              {item(m.clearSelection, {
                disabled: !active || !w.multiIds?.size || w.busy,
                run: () => w.setMultiIds(new Set()),
              })}
            </>
          )}
          {onLayoutOptions && item(m.systemEditPositions, { run: onLayoutOptions })}
        </MenuSection>

        <MenuSection {...section("view")}>
          {config.viewTabs.map((id) =>
            item(viewTabNames[id], {
              disabled: !active,
              active: w.view === id,
              shortcut: !system || w.layoutHistory ? viewShortcut[id] : undefined,
              run: () => chooseView(id),
            }),
          )}
          <MenuDivider />
          {item(levelAction, {
            disabled: !active || ((w.view === "grid" || w.view === "slides") && !w.scope),
            run: () => activate(quick + "[data-level-action]"),
          })}
          {shows("formatting") &&
            (active && w.view === "grid" && !w.taskBoard ? (
              <MenuBranch label={t(m.cardsPerRow)} icon={icons[m.cardsPerRow]}>
                {gridColumnOptions.map((count) => (
                  <MenuItem
                    key={count}
                    label={count ? new Intl.NumberFormat(language).format(count) : t(m.automatic)}
                    icon={LayoutGrid}
                    active={(w.gridColumns || 0) === count}
                    run={() => w.setGridColumns(count)}
                  />
                ))}
              </MenuBranch>
            ) : (
              item(m.desktopViewFormat, {
                disabled: !active,
                run: () => activate(quick + "[data-desktop-menu-view-format]"),
              })
            ))}
          {item(m.searchNodes, {
            disabled: !active,
            shortcut: !system || w.layoutHistory ? "search" : undefined,
            run: openSearch,
          })}
          {item(m.filterOptions, {
            disabled: !active,
            run: () => activate(quick + "[data-focus-pair-options]"),
          })}
          {active &&
            toolAvailable("savedViews") &&
            item(m.savedViews, {
              shortcut: !system || w.layoutHistory ? "savedViews" : undefined,
              run: () => activate(utility("savedViews")),
            })}
          {active &&
            toolAvailable("favorites") &&
            item(m.favoriteNodes, {
              disabled: !w.favoritesReady,
              active: w.favoritesOnly,
              shortcut: !system || w.layoutHistory ? "favorites" : undefined,
              run: () => activate(utility("favorites")),
            })}
          {shows("cardFaces") &&
            (onCardFaces || !system) &&
            item(m.slideAndGridCardFaces, {
              disabled: !active,
              run: onCardFaces ?? nav("cardFaces"),
            })}
          {active && !system && audit && toolAvailable("translation") && (
            <MenuBranch
              label={t(m.dataTranslationReview)}
              icon={icons[m.dataTranslationReview]}
              shortcut="translation"
              shortcuts={config.shortcuts}
            >
              {dataLanguages.map(({ code, name }) => (
                <MenuItem
                  key={code}
                  label={name}
                  icon={Globe}
                  active={audit.code === code}
                  run={() => audit.select(code)}
                />
              ))}
              {audit.code && (
                <>
                  <MenuDivider />
                  {item(m.dataTranslationReviewReport, { run: () => setAuditReport(true) })}
                  {item(m.dataTranslationReviewOff, { run: () => audit.select("") })}
                </>
              )}
            </MenuBranch>
          )}
          {shows("shortcuts") && active && !system && !meta && w.canToggleNodeShortcuts && (
            <MenuBranch label={t(m.nodeShortcutDisplay)} icon={icons[m.nodeShortcutDisplay]}>
              {shortcutDisplayModes.map((mode) => (
                <MenuItem
                  key={mode}
                  label={t(shortcutModeLabels[mode])}
                  active={w.shortcutMode === mode}
                  run={() => w.setShortcutMode(mode)}
                />
              ))}
            </MenuBranch>
          )}
          {item(m.enterViewFullscreen, {
            disabled: !active,
            run: () => activate(quick + ".workspace-fullscreen-toggle"),
          })}
        </MenuSection>

        {showAppMenus && (
          <>
            {(shows("administration") ||
              shows("schema") ||
              shows("assistant") ||
              (active &&
                (w.activeType?.semantics === "tasks" || w.activeType?.semantics === "quiz") &&
                toolAvailable("results"))) && (
              <MenuSection {...section("tools")}>
                {active &&
                  (w.activeType?.semantics === "tasks" || w.activeType?.semantics === "quiz") &&
                  toolAvailable("results") &&
                  item(results, { shortcut: "results", run: () => activate(utility("results")) })}
                {shows("assistant") &&
                  editable &&
                  !meta &&
                  item(m.dataAssistant, {
                    disabled: w.busy,
                    run: () => {
                      w.setChatPlan(null);
                      w.setModal("chat");
                    },
                  })}
                {shows("administration") &&
                  (application ? (
                    <MenuBranch
                      label={t(m.advancedManagementTrees)}
                      icon={icons[m.advancedManagementTrees]}
                    >
                      {systemTreeOptions.map(({ id, icon, label }) =>
                        item(label, {
                          icon,
                          disabled:
                            w.busy || (id === "library" ? meta : w.tree?.id === "system-" + id),
                          run: () => application.onSystemTree(id),
                        }),
                      )}
                    </MenuBranch>
                  ) : (
                    item(m.advancedManagementTrees, { run: nav("appManagement") })
                  ))}
                {shows("schema") &&
                  item(m.manageTypes, {
                    run: () => {
                      if (app.protect()) app.setModal("types");
                    },
                  })}
                {shows("administration") &&
                  admin &&
                  item(m.publicationRequests, { run: nav("approvals") })}
                {shows("administration") &&
                  admin &&
                  item(m.backupAndRestore, { run: nav("backups") })}
              </MenuSection>
            )}
            <MenuSection {...section("settings")}>
              {item(m.desktopSettingsOpen, { run: nav("settings") })}
              <MenuDivider />
              <MenuBranch label={t(m.interfaceTheme)} icon={icons[m.interfaceTheme]}>
                {(Object.keys(themeOptions) as Theme[]).map((theme) =>
                  item(themeOptions[theme].label, {
                    icon: themeOptions[theme].icon,
                    active: w.theme === theme,
                    run: () => w.setTheme(theme),
                  }),
                )}
              </MenuBranch>
              <MenuBranch label={t(m.languageSettings)} icon={icons[m.languageSettings]}>
                {supportedLanguages.map((code) => (
                  <MenuItem
                    key={code}
                    icon={Globe}
                    label={locales[code].name}
                    active={activeLanguage === code}
                    run={() => setActiveLanguage(code)}
                  />
                ))}
                {canManageAccount &&
                  languagePacks.map((pack) => (
                    <MenuItem
                      key={pack.code}
                      icon={Globe}
                      label={pack.name}
                      active={activeLanguage === pack.code}
                      run={() => setActiveLanguage(pack.code)}
                    />
                  ))}
                {item(m.languageSettings, { run: nav("languageSettings") })}
              </MenuBranch>
              <MenuBranch label={t(m.interfaceAnimations)} icon={icons[m.interfaceAnimations]}>
                {item(m.automaticFollowingDeviceSettings, {
                  active: motion === "auto",
                  run: () => setMotion("auto"),
                })}
                {item(m.turnAnimationsOff, {
                  active: motion === "off",
                  run: () => setMotion("off"),
                })}
              </MenuBranch>
              <MenuBranch label={t(m.groupTreesBy)} icon={icons[m.groupTreesBy]}>
                {item(m.folders, {
                  active: libraryView === "folders",
                  run: () => setLibraryView("folders"),
                })}
                {item(m.type, {
                  active: libraryView === "type",
                  run: () => setLibraryView("type"),
                })}
                {item(m.visibility, {
                  active: libraryView === "visibility",
                  run: () => setLibraryView("visibility"),
                })}
              </MenuBranch>
              {shows("administration") &&
                item(m.manageShortcuts, {
                  run: application
                    ? () => application.onSystemTree("operations")
                    : nav("appManagement"),
                })}
              {item(m.interfaceMode, { icon: LayoutGrid, run: nav("interfaceModes") })}
              {item(m.draftsOnThisDevice, {
                disabled: w.busy,
                run: () => {
                  app.setDraftTreeId(null);
                  app.setModal("drafts");
                },
              })}
              {item(m.resetPreferencesToDefaults, {
                disabled: app.busy || !app.preferences?.ready,
                run: app.resetPreferences,
              })}
              <MenuDivider />
              {w.user ? (
                <>
                  {item(m.accountSettings, { run: nav("account") })}
                  {shows("administration") &&
                    admin &&
                    item(m.adminManageUsers, { run: nav("adminUsers") })}
                  {item(m.logOut, { run: nav("confirmLogout") })}
                </>
              ) : (
                item(m.logIn, { run: nav("auth") })
              )}
            </MenuSection>
            <MenuSection {...section("help")}>
              {application && item(m.trainingTour, { run: application.onTraining })}
              {item(m.userGuide, { run: nav("help") })}
              {item(m.privacyPolicy, { href: "/privacy" })}
              {item(m.requestAccountDeletion, { href: "/delete-account" })}
            </MenuSection>
          </>
        )}
      </Menubar.Root>
      {auditReport && audit?.code && (
        <WorkspaceTranslationAuditReport onClose={() => setAuditReport(false)} />
      )}
      {searchOpen && active && (
        <Dialog
          open
          allowChild
          className="modal desktop-search-dialog"
          title={t(m.searchNodes)}
          onCloseRequest={() => {
            setSearchOpen(false);
            requestAnimationFrame(() => searchTrigger.current?.focus({ preventScroll: true }));
          }}
        >
          <SearchControl focusOnMount />
        </Dialog>
      )}
    </>
  );
}
