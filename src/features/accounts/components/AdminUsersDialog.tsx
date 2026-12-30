"use client";
import { useWorkspace } from "../../../workspace/context";
import { canAccessCodeTree } from "../../../shared/accounts/user";
import ManualRecoveryLinkDialog from "./ManualRecoveryLinkDialog";
import AdminModerationReports from "./AdminModerationReports";
import { AdminUsersTable, AdminUserCards } from "./AdminUsersList";
import { useAdminUsers } from "./useAdminUsers";
import { AdminUsersSearch, AdminUsersPages } from "./AdminUsersNavigation";
export { AdminUsersTable, AdminUserCards } from "./AdminUsersList";

export default function AdminUsersDialog({desktop=false,onRecoveryChange}:{
  desktop?:boolean;onRecoveryChange?:()=>void;
}) {
  const {$tr,language,user}=useWorkspace();
  const management=useAdminUsers({actorId:canAccessCodeTree(user)?user!.id:null,$tr,language,onRecoveryChange});
  if(!canAccessCodeTree(user))return null;
  const {result,loading,working,dates,manage,disclosure,closeDisclosure}=management;
  const AccountList=desktop?AdminUsersTable:AdminUserCards;
  return <section className="admin-accounts">
    <AdminModerationReports />
    <AdminUsersSearch management={management} translate={$tr}/>
    {result && result.users.length>0 && <AccountList accounts={result.users} emailEnabled={result.emailEnabled}
      busy={loading||working} language={language} dates={dates} translate={$tr} onManage={manage}/>}
    <AdminUsersPages management={management} translate={$tr}/>
    {disclosure&&<ManualRecoveryLinkDialog disclosure={disclosure} translate={$tr} onClose={closeDisclosure}/>}
  </section>;
}
