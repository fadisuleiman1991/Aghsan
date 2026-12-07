"use client";
import { Globe, Info, Menu } from "lucide-react";
import AghsanMark from "../../shared/ui/AghsanMark";
import { messages } from "../../shared/i18n/translations";
import { libraryName } from "../../domain/library/localized-library-name";
import { usePreferences } from "../../features/preferences/preferences";
import { useWorkspace } from "../context";
import LanguageSelect from "../../features/preferences/components/LanguageSelect";
import { themeOptions } from "../../features/preferences/components/theme-options";

export default function WorkspaceHeader() {
  const { sidebar, setSidebar, $tr, tree, dirty, theme, user, busy, setModal, goHome, trees } =
    useWorkspace();
  const { activeLanguage } = usePreferences();
  const title = tree && libraryName({ name: tree.name, localizedName: tree.localizedName ?? trees.find((entry) => entry.id === tree.id)?.localizedName }, activeLanguage);
  const activeTheme = themeOptions[theme];
  const actions = [
    {
      icon: activeTheme.icon,
      label: messages.interfaceTheme,
      modal: "styleSettings",
    },
    { icon: Info, label: messages.userGuide, modal: "help" },
  ] as const;

  return (
    <header className="topbar ui-fixed-region">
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
        {tree && (
          <span className="visibility">
            {$tr(
              tree.visibility === "public" ? messages.public : messages.private,
            )}
          </span>
        )}
        {dirty && <span className="unsaved">{$tr(messages.unsaved)}</span>}
      </div>
      <div className="inline presentation-controls workspace-header-actions">
        <label
          className="icon-button language-shortcut"
          title={$tr(messages.languageSettings)}
        >
          <Globe size={19} aria-hidden="true" />
          <LanguageSelect
            label={$tr(messages.languageSettings)}
            canManagePacks={!!user && !user.must_change}
            disabled={busy}
          />
        </label>
        {actions.map(({ icon: Icon, label, modal }) => (
          <button
            type="button"
            className="icon-button"
            key={modal}
            title={
              modal === "styleSettings"
                ? $tr(label) + ": " + $tr(activeTheme.label)
                : $tr(label)
            }
            aria-label={$tr(label)}
            aria-haspopup="dialog"
            onClick={() => setModal(modal)}
          >
            <Icon size={19} aria-hidden="true" />
          </button>
        ))}
        <button
          type="button"
          className="icon-button workspace-app-logo"
          title={$tr(messages.aghsan) + " · " + $tr(messages.home)}
          aria-label={$tr(messages.aghsan) + " · " + $tr(messages.home)}
          onClick={goHome}
        >
          <AghsanMark size={18} />
        </button>
      </div>
    </header>
  );
}
