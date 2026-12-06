"use client";
import { useState } from "react";
import { messages } from "../../shared/i18n/translations";
import {
  ChevronDown,
  CircleHelp,
  Globe,
  Languages,
  Lock,
  Menu,
  Moon,
  Settings,
  Sun,
  TreePine,
} from "lucide-react";
import { isLanguage, locales, supportedLanguages } from "../../shared/i18n/locales";
import { usePreferences } from "../../features/preferences/preferences";
import { useWorkspaceShellState } from "../context";
import LanguagePacksDialog from "../../features/preferences/components/LanguagePacksDialog";

export default function WorkspaceHeader() {
  const {
    setSidebar,
    $tr,
    tree,
    dirty,
    user,
    theme,
    setTheme,
    setModal,
  } = useWorkspaceShellState();
  const { activeLanguage, languagePacks, setActiveLanguage } = usePreferences();
  const [packDialogOpen, setPackDialogOpen] = useState(false);
  const canManagePacks = !!user && !user.must_change;
  return (
    <header className="topbar ui-fixed-region">
      <div className="inline">
        <button
          className="mobile-only icon-button"
          aria-label={$tr(messages.openLibrary)}
          onClick={() => setSidebar(true)}
        >
          <Menu />
        </button>
        <span className="workspace-name">{$tr(messages.workspace)}</span>
        <span className="slash">/</span>
        <strong>
          <bdi>{tree?.name || $tr(messages.overview)}</bdi>
        </strong>
        {dirty && <span className="unsaved">{$tr(messages.unsaved)}</span>}
      </div>
      <div className="inline presentation-controls">
        <label className="compact-select">
          <Languages size={16} />
          <select
            aria-label={$tr(messages.interfaceLanguage)}
            value={canManagePacks || isLanguage(activeLanguage) ? activeLanguage : "ar"}
            onChange={(e) => setActiveLanguage(e.target.value)}
          >
            {supportedLanguages.map((lang) => (
              <option key={lang} value={lang}>
                {locales[lang].name}
              </option>
            ))}
            {canManagePacks && languagePacks.map(pack => (
              <option key={pack.code} value={pack.code} lang={pack.code} dir={pack.direction}>{pack.name}</option>
            ))}
          </select>
          <ChevronDown size={14} className="select-chevron" />
        </label>
        {canManagePacks && (
          <button type="button" className="icon-button language-pack-menu"
            title={$tr(messages.manageLanguagePacks)} aria-label={$tr(messages.manageLanguagePacks)}
            aria-haspopup="dialog" onClick={() => setPackDialogOpen(true)}>
            <Settings size={16} aria-hidden="true" />
          </button>
        )}
        <label className="compact-select">
          {theme === "dark" ? (
            <Moon size={16} />
          ) : theme === "forest" ? (
            <TreePine size={16} />
          ) : (
            <Sun size={16} />
          )}
          <select
            aria-label={$tr(messages.interfaceTheme)}
            value={theme}
            onChange={(e) => setTheme(e.target.value as any)}
          >
            <option value="dark">{$tr(messages.dark)}</option>
            <option value="light">{$tr(messages.light)}</option>
            <option value="forest">{$tr(messages.forest)}</option>
          </select>
          <ChevronDown size={14} className="select-chevron" />
        </label>
        {tree && (
          <span className="visibility">
            {tree.visibility === "public" ? (
              <Globe size={14} />
            ) : (
              <Lock size={14} />
            )}{" "}
            {tree.visibility === "public" ? $tr(messages.public) : $tr(messages.private)}
          </span>
        )}
        <button
          className="button subtle guide-button"
          aria-label={$tr(messages.userGuide)}
          onClick={() => setModal("help")}
        >
          <CircleHelp size={17} />
          <span className="guide-text">{$tr(messages.userGuide)}</span>
        </button>
      </div>
      {canManagePacks && packDialogOpen && <LanguagePacksDialog key={user.id} onClose={() => setPackDialogOpen(false)} />}
    </header>
  );
}
