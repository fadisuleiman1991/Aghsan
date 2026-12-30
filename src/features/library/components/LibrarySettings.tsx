"use client";
import CheckForUpdatesAction from "../../../workspace/components/CheckForUpdatesAction";
import { InstallSettingsAction } from "../../install/InstallApp";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../shared/ui/Dialog";
import {
  Archive,
  GraduationCap,
  GitBranch,
  Languages,
  ListTree,
  LogOut,
  Mail,
  PanelsTopLeft,
  Save,
  Settings2,
  Shield,
  Users,
} from "lucide-react";
import AdminRecoveryBadge from "../../accounts/components/AdminRecoveryBadge";
import { useWorkspace } from "../../../workspace/context";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import {
  WorkspaceDeviceActions,
  WorkspaceViewPreferences,
} from "../../preferences/components/PreferenceActions";
import { interfaceModeLabels } from "../../../shared/preferences/interface-profiles";
import { useInterfaceProfile } from "../../preferences/hooks/useInterfaceProfile";
import SettingsChoiceRow from "../../preferences/components/SettingsChoiceRow";
import ThemeOptions from "../../preferences/components/ThemeOptions";
import { useLibraryView } from "../hooks/useLibraryView";
import type { LibraryView } from "../library-view";

export default function LibrarySettings({
  recoveryRequests = 0,
  onTraining, onPermissions,
}: { recoveryRequests?: number; onTraining?: () => void; onPermissions?: () => void } = {}) {
  const { $tr, user, trees, openChildModal, protect } = useWorkspace();
  const { profile, shows } = useInterfaceProfile();
  const { libraryView, setLibraryView } = useLibraryView(user?.id || "guest");

  return (
    <div className="operation-menu embedded settings-options">
      <div className="operation-group" role="group" aria-label={$tr(messages.settingsDisplayGroup)}>
        <h3 className="settings-group-label" aria-hidden="true">
          {$tr(messages.settingsDisplayGroup)}
        </h3>
        <ThemeOptions showLabel />
        <InstallSettingsAction />
        <CheckForUpdatesAction />
        <ActionButton onClick={() => openChildModal("languageSettings")}>
          <Languages aria-hidden="true" />
          {$tr(messages.languageSettings)}
        </ActionButton>
        <ActionButton onClick={() => openChildModal("interfaceModes")}>
          <PanelsTopLeft aria-hidden="true" />
          <span>
            {$tr(messages.interfaceMode)}: {$tr(interfaceModeLabels[profile.active])}
          </span>
        </ActionButton>
      </div>

      <div className="operation-group" role="group" aria-label={$tr(messages.settingsLibraryGroup)}>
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
        {user && (
          <ActionButton aria-haspopup="dialog" onClick={() => openChildModal("archivedTrees")}>
            <Archive aria-hidden="true" />
            {$tr(messages.libraryShowArchived)}
          </ActionButton>
        )}
        {onTraining && (
          <ActionButton onClick={onTraining}>
            <GraduationCap aria-hidden="true" />
            {$tr(messages.trainingTour)}
          </ActionButton>
        )}
      </div>

      <div className="operation-group" role="group" aria-label={$tr(messages.settingsAccountGroup)}>
        <h3 className="settings-group-label" aria-hidden="true">
          {$tr(messages.settingsAccountGroup)}
        </h3>
        {user && (
          <ActionButton onClick={() => openChildModal("account")}>
            <Mail aria-hidden="true" />
            {$tr(messages.accountSettings)}
          </ActionButton>
        )}
        {user && !user.must_change && onPermissions && (
          <ActionButton onClick={onPermissions}>
            <Shield aria-hidden="true" />
            {$tr(messages.permissionGroupsTree)}
          </ActionButton>
        )}
        {user && (
          <ActionButton onClick={() => openChildModal("confirmLogout")}>
            <LogOut aria-hidden="true" />
            {$tr(messages.logOut)}
          </ActionButton>
        )}
      </div>

      <DialogAdvancedToggle />
      <DialogAdvanced>
        <div className="operation-group">
          <WorkspaceViewPreferences />
        </div>
        {(shows("schema") || shows("administration")) && (
          <DialogAdvanced>
            {shows("schema") && (
              <ActionButton
                onClick={() => {
                  if (protect()) openChildModal("types");
                }}
              >
                <Settings2 aria-hidden="true" />
                {$tr(messages.manageTypes)}
              </ActionButton>
            )}
            {shows("administration") && (
              <ActionButton onClick={() => openChildModal("appManagement")}>
                <GitBranch aria-hidden="true" />
                {$tr(messages.advancedManagementTrees)}
              </ActionButton>
            )}
          </DialogAdvanced>
        )}
        <div className="operation-group">
          <WorkspaceDeviceActions />
        </div>
      </DialogAdvanced>
      {user?.role === "admin" && shows("administration") && (
        <DialogAdvanced>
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
              <span className="badge">{trees.filter((tree) => tree.pending).length}</span>
            </ActionButton>
            {!user.must_change && (
              <ActionButton onClick={() => openChildModal("adminUsers")}>
                <Users aria-hidden="true" />
                {$tr(messages.adminManageUsers)}
                <AdminRecoveryBadge count={recoveryRequests} />
              </ActionButton>
            )}
            <ActionButton onClick={() => openChildModal("backups")}>
              <Save aria-hidden="true" />
              {$tr(messages.backupAndRestore)}
            </ActionButton>
          </div>
        </DialogAdvanced>
      )}
    </div>
  );
}
