"use client";
import {
  ChevronDown,
  CircleHelp,
  Globe,
  Languages,
  Lock,
  Menu,
  Moon,
  Sun,
  TreePine,
} from "lucide-react";
import { locales, supportedLanguages } from "../../lib/locales";
import { useWorkspace } from "../context";

export default function WorkspaceHeader() {
  const {
    setSidebar,
    $tr,
    tree,
    dirty,
    language,
    setLanguage,
    theme,
    setTheme,
    setModal,
  } = useWorkspace();
  return (
    <header className="topbar ui-fixed-region">
      <div className="inline">
        <button
          className="mobile-only icon-button"
          aria-label={$tr("فتح المكتبة")}
          onClick={() => setSidebar(true)}
        >
          <Menu />
        </button>
        <span className="workspace-name">{$tr("مساحة العمل")}</span>
        <span className="slash">/</span>
        <strong>
          <bdi>{tree?.name || $tr("نظرة عامة")}</bdi>
        </strong>
        {dirty && <span className="unsaved">{$tr("غير محفوظة")}</span>}
      </div>
      <div className="inline presentation-controls">
        <label className="compact-select">
          <Languages size={16} />
          <select
            aria-label={$tr("لغة الواجهة")}
            value={language}
            onChange={(e) => setLanguage(e.target.value as any)}
          >
            {supportedLanguages.map((lang) => (
              <option key={lang} value={lang}>
                {locales[lang].name}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="select-chevron" />
        </label>
        <label className="compact-select">
          {theme === "dark" ? (
            <Moon size={16} />
          ) : theme === "forest" ? (
            <TreePine size={16} />
          ) : (
            <Sun size={16} />
          )}
          <select
            aria-label={$tr("ستايل الواجهة")}
            value={theme}
            onChange={(e) => setTheme(e.target.value as any)}
          >
            <option value="dark">{$tr("داكن")}</option>
            <option value="light">{$tr("فاتح")}</option>
            <option value="forest">{$tr("غابة")}</option>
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
            {tree.visibility === "public" ? $tr("عامة") : $tr("خاصة")}
          </span>
        )}
        <button
          className="button subtle guide-button"
          aria-label={$tr("دليل الاستخدام")}
          onClick={() => setModal("help")}
        >
          <CircleHelp size={17} />
          <span className="guide-text">{$tr("دليل الاستخدام")}</span>
        </button>
      </div>
    </header>
  );
}
