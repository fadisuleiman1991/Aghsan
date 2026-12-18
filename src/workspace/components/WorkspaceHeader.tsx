"use client";
import { Fragment } from "react";
import { interfaceItemHidden } from "../../features/app-management/interface-layout";
import { useManagementConfig } from "../../features/app-management/useManagementConfig";
import { Info, Menu } from "lucide-react";
import AghsanMark from "../../shared/ui/AghsanMark";
import { messages } from "../../shared/i18n/translations";
import { isMetaTree } from "../../domain/meta/meta-tree";
import { libraryName } from "../../domain/library/localized-library-name";
import { usePreferences } from "../../features/preferences/preferences";
import { useWorkspace } from "../context";
import LanguageMenu from "../../features/preferences/components/LanguageMenu";
import ThemeOptions from "../../features/preferences/components/ThemeOptions";

export default function WorkspaceHeader({ system = false }: { system?: boolean } = {}) {
  const { sidebar, setSidebar, $tr, tree, dirty, user, busy, setModal, goHome, trees } =
    useWorkspace();
  const { activeLanguage } = usePreferences();
  const { config } = useManagementConfig();
  const title = isMetaTree(tree)
    ? $tr(messages.systemLibraryTree)
    : tree &&
      libraryName(
        {
          name: tree.name,
          localizedName:
            tree.localizedName ?? trees.find((entry) => entry.id === tree.id)?.localizedName,
        },
        activeLanguage,
      );
  return (
    <header data-focus-group="header" className="topbar ui-fixed-region">
      <div className="inline">
        <button
          type="button"
          className="mobile-only icon-button"
          aria-label={$tr(sidebar ? messages.closeLibrary : messages.openLibrary)}
          aria-expanded={sidebar}
          aria-controls="workspace-library-sidebar"
          onClick={() => setSidebar(!sidebar)}
        >
          <Menu aria-hidden="true" />
        </button>
        <span className="workspace-name">{$tr(messages.workspace)}</span>
        <span className="slash">/</span>
        <strong>
          <bdi>{title || $tr(messages.overview)}</bdi>
        </strong>
        {tree && !system && !isMetaTree(tree) && (
          <span className="visibility">
            {$tr(tree.visibility === "public" ? messages.public : messages.private)}
          </span>
        )}
        {dirty && <span className="unsaved">{$tr(messages.unsaved)}</span>}
      </div>
      <div
        className="inline presentation-controls workspace-header-actions"
        data-operation-group=""
      >
        {config.headerControls
          .filter((id) => !interfaceItemHidden(config, "header-" + id, "desktop"))
          .map((id) => (
            <Fragment key={id}>
              {id === "language" && (
                <LanguageMenu
                  label={$tr(messages.languageSettings)}
                  canManagePacks={!!user && !user.must_change}
                  disabled={busy}
                />
              )}
              {id === "theme" && <ThemeOptions />}
              {!system && id === "help" && (
                <button
                  type="button"
                  className="icon-button"
                  title={$tr(messages.userGuide)}
                  aria-label={$tr(messages.userGuide)}
                  aria-haspopup="dialog"
                  onClick={() => setModal("help")}
                >
                  <Info size={19} aria-hidden="true" />
                </button>
              )}
              {id === "home" && (
                <button
                  type="button"
                  className="icon-button workspace-app-logo"
                  title={$tr(messages.aghsan) + " · " + $tr(messages.home)}
                  aria-label={$tr(messages.aghsan) + " · " + $tr(messages.home)}
                  disabled={busy}
                  onClick={goHome}
                >
                  <AghsanMark size={18} />
                </button>
              )}
            </Fragment>
          ))}
      </div>
    </header>
  );
}
