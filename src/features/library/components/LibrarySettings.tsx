"use client";
import {
  GitBranch,
  Languages,
  ListTree,
  LogOut,
  Mail,
  Save,
  Settings2,
  Shield,
  Upload,
} from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import {
  WorkspaceDeviceActions,
  WorkspaceViewPreferences,
} from "../../preferences/components/PreferenceActions";
import SettingsChoiceRow from "../../preferences/components/SettingsChoiceRow";
import { themeOptions } from "../../preferences/components/theme-options";
import { useLibraryView } from "../hooks/useLibraryView";
import type { LibraryView } from "../library-view";

export default function LibrarySettings() {
  const {
    $tr,
    user,
    theme,
    trees,
    openChildModal,
    startImport,
    protect,
  } = useWorkspace();
  const StyleIcon = themeOptions[theme].icon;
  const { libraryView, setLibraryView } = useLibraryView(user?.id || "guest");

  return (
    <div className="operation-menu embedded settings-options">
      <div
        className="operation-group"
        role="group"
        aria-label={$tr(messages.settingsDisplayGroup)}
      >
        <h3 className="settings-group-label" aria-hidden="true">
          {$tr(messages.settingsDisplayGroup)}
        </h3>
        <ActionButton onClick={() => openChildModal("styleSettings")}>
          <StyleIcon aria-hidden="true" />
          {$tr(messages.interfaceTheme)}
        </ActionButton>
        <ActionButton onClick={() => openChildModal("languageSettings")}>
          <Languages aria-hidden="true" />
          {$tr(messages.languageSettings)}
        </ActionButton>
        <WorkspaceViewPreferences />
      </div>

      <div
        className="operation-group"
        role="group"
        aria-label={$tr(messages.settingsLibraryGroup)}
      >
        <h3 className="settings-group-label" aria-hidden="true">
          {$tr(messages.settingsLibraryGroup)}
        </h3>
        <SettingsChoiceRow<LibraryView>
          icon={ListTree}
          label={$tr(messages.groupTreesBy)}
          value={libraryView}
          options={[
            { value: "folders", label: $tr(messages.folders) },
            { value: "type", label: $tr(messages.type) },
            { value: "visibility", label: $tr(messages.visibility) },
          ]}
          onChange={setLibraryView}
        />
        <ActionButton onClick={() => startImport(false)}>
          <Upload aria-hidden="true" />
          {$tr(messages.import)}
        </ActionButton>
        <ActionButton
          onClick={() => {
            if (protect()) openChildModal("types");
          }}
        >
          <Settings2 aria-hidden="true" />
          {$tr(messages.manageTypes)}
        </ActionButton>
        {user && (
          <ActionButton onClick={() => {
            if (protect()) openChildModal("confirmMetaTree");
          }}>
            <GitBranch aria-hidden="true" />
            {$tr(messages.advancedManagement)}
          </ActionButton>
        )}
      </div>

      <div
        className="operation-group"
        role="group"
        aria-label={$tr(messages.settingsAccountGroup)}
      >
        <h3 className="settings-group-label" aria-hidden="true">
          {$tr(messages.settingsAccountGroup)}
        </h3>
        {user && (
          <ActionButton onClick={() => openChildModal("account")}>
            <Mail aria-hidden="true" />
            {$tr(messages.accountSettings)}
          </ActionButton>
        )}
        <WorkspaceDeviceActions />
        {user && (
          <ActionButton onClick={() => openChildModal("confirmLogout")}>
            <LogOut aria-hidden="true" />
            {$tr(messages.logOut)}
          </ActionButton>
        )}
      </div>

      {user?.role === "admin" && (
        <div
          className="operation-group"
          role="group"
          aria-label={$tr(messages.settingsAdminGroup)}
        >
          <h3 className="settings-group-label" aria-hidden="true">
            {$tr(messages.settingsAdminGroup)}
          </h3>
          <ActionButton onClick={() => openChildModal("approvals")}>
            <Shield aria-hidden="true" />
            {$tr(messages.publicationRequests)}
            <span className="badge">
              {trees.filter((tree) => tree.pending).length}
            </span>
          </ActionButton>
          <ActionButton onClick={() => openChildModal("backups")}>
            <Save aria-hidden="true" />
            {$tr(messages.backupAndRestore)}
          </ActionButton>
        </div>
      )}
    </div>
  );
}
