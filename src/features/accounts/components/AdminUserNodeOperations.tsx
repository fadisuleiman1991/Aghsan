"use client";
import {Ban,KeyRound,LogOut,UserCheck,List} from "lucide-react";
import Dialog from "../../../shared/ui/Dialog";
import ActionButton from "../../../shared/ui/ActionButton";
import {messages as m} from "../../../shared/i18n/translations";
import type {Translate} from "../../../workspace/contracts";
import type {Account,Action} from "./admin-user-types";

export function AdminUserNodeMenu({account,emailEnabled,busy,translate:t,onManage,onDetails}:{
 account:Account;emailEnabled:boolean;busy:boolean;translate:Translate;
 onManage:(account:Account,action:Action)=>void|Promise<void>;onDetails:()=>void;
}){
 return <div className="operation-menu embedded">
  {!account.protected&&<div className="operation-group" role="group" aria-label={t(m.adminManageUsers)}>
    {!account.suspended&&<ActionButton disabled={busy} onClick={()=>void onManage(account,emailEnabled?"sendRecovery":"manualRecovery")}>
      <KeyRound size={16} aria-hidden="true"/>{t(emailEnabled?m.adminRecoverySend:m.adminRecoveryManualCreate)}
    </ActionButton>}
    {!account.suspended&&<ActionButton disabled={busy} onClick={()=>void onManage(account,"revoke")}>
      <LogOut size={16} aria-hidden="true"/>{t(m.adminUserRevoke)}
    </ActionButton>}
    {account.suspended&&<ActionButton disabled={busy} onClick={()=>void onManage(account,"reactivate")}>
      <UserCheck size={16} aria-hidden="true"/>{t(m.adminUserReactivate)}
    </ActionButton>}
    {!account.suspended&&<ActionButton className="danger" disabled={busy} onClick={()=>void onManage(account,"suspend")}>
      <Ban size={16} aria-hidden="true"/>{t(m.adminUserSuspend)}
    </ActionButton>}
  </div>}
  <div className="operation-group" role="group" aria-label={t(m.viewAndNavigate)}>
    <ActionButton disabled={busy} onClick={onDetails}><List size={16} aria-hidden="true"/>{t(m.fullDetails)}</ActionButton>
  </div>
 </div>;
}
export default function AdminUserNodeOperations({title,onClose,children,...props}:Parameters<typeof AdminUserNodeMenu>[0]&{
 title:string;onClose:()=>void;children?:React.ReactNode;
}){
 return <Dialog open allowChild title={<bdi>{title}</bdi>} className="node-operations-dialog" onCloseRequest={onClose} busy={props.busy}>
  <AdminUserNodeMenu {...props}/>
  {children}
 </Dialog>;
}
