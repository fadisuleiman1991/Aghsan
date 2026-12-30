import type { Account } from "../accounts/components/admin-user-types";
import type { Node, Tree } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import type { SystemEntry } from "./system-tree-builder";
import type { Translate } from "../../workspace/contracts";
import { messages as m } from "../../shared/i18n/translations";

export const adminUserNodeId=(id:string)=>"admin-user:"+id;

/** Read-only projection of the already-authorized administrative page.
 * Never stored as a normal tree, exported or shared with other accounts. */
export function projectAdminUsersTree(accounts:readonly Account[],t:Translate,language:string,emailEnabled=true) {
  const fields: [string,string,PropertyDefinition["type"]][]=[
    ["account-email",m.emailAddress,"text"],
    ["account-role",m.adminUserRoleColumn,"text"],
    ["account-registered",m.adminUserRegistered,"date"],
    ["account-email-status",m.adminUserEmailStatus,"text"],
    ["account-status",m.adminUserAccountStatus,"text"],
    ["account-recovery",m.adminRecoveryStatus,"text"],
    ["account-recovery-date",m.adminRecoveryDate,"date"],
    ["account-info",m.adminUserOtherInfo,"text"],
  ];
  const propertyDefinitions:PropertyDefinition[]=fields.map(([id,label,type])=>({id,name:t(label),type,options:[],children:[],readOnly:true}));
  const entries=new Map<string,SystemEntry>();
  const targets=new Map<string,Account>();
  const date=(value:number)=>{
    const d=new Date(value);
    return [String(d.getFullYear()).padStart(4,"0"),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  };
  const nodes:Node[]=accounts.map((account,order)=>{
    const id=adminUserNodeId(account.id);
    const name=(language.split("-")[0]==="ar"&&account.arabicName)||account.displayName||account.email;
    const recovery=account.recovery&&(account.recovery.needsAttention||account.recovery.linkActive)?account.recovery:undefined;
    const values:Record<string,string|undefined>={
      "account-email":account.email,
      "account-role":t(account.role==="admin"?m.workspaceAdministrator:m.adminUserRole),
      "account-registered":date(account.created),
      "account-email-status":t(account.emailVerified?m.adminUserEmailVerified:m.adminUserEmailUnverified),
      "account-status":t(account.suspended?m.adminUserSuspended:m.adminUserActive),
      "account-recovery":recovery?t(recovery.needsAttention?m.adminRecoveryPending:recovery.manual?m.adminRecoveryManualReady:m.adminRecoveryAlreadySent):undefined,
      "account-recovery-date":recovery?date(recovery.requestedAt):undefined,
      "account-info":[account.protected?t(m.adminUserProtected):"",recovery?.needsAttention&&!emailEnabled?t(m.emailDeliveryIsNotConfiguredConnectAn):""].filter(Boolean).join(" · ")||undefined,
    };
    targets.set(id,account);entries.set(id,{glyph:"User"});
    return {id,parentId:null,name,kind:"item",order,color:"#226d55",image:"",description:"",
      props:propertyDefinitions.flatMap(d=>values[d.id]===undefined?[]:[{id:d.id,name:d.name,value:values[d.id]!,children:[]}])};
  });
  const tree:Tree={id:"system-users",owner:"aghsan-system",folder:null,name:t(m.usersTree),type:"stem",visibility:"private",
    pending:0,version:0,updated:0,nodes,propertyDefinitions};
  return {tree,entries,targets,sourceReview:{missing:[],checked:0}};
}
