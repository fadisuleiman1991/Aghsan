import { termsRequired } from "../../infrastructure/cloudflare/moderation-safety";
import {readAuditActor} from "../../infrastructure/cloudflare/audit-actor";
import { canWrite, db, fail, reply, safe, user } from "../../infrastructure/cloudflare/server";
import { boundedJSON, BoundedJSONError } from "../../infrastructure/http/bounded-json";
import { permissionCommand, permissionGroup, permissionIndex, permissionAsset, permissionMemberTree, permissionPage, PermissionError } from "../../domain/permissions/service";
import { messages } from "../../shared/i18n/translations";

const maxBody=16_384;
function operationFailure(error:unknown):Response {
  // Never transmit SQL constraint text or other private details.
  if(error instanceof PermissionError)
    return fail(error.status===404?messages.treeUnavailable:messages.couldNotCompleteTheOperation,error.status);
  if(error instanceof BoundedJSONError) return fail(error.reason==="limit"?messages.requestTooLarge:messages.couldNotCompleteTheOperation,error.reason==="limit"?413:400);
  return fail(messages.couldNotCompleteTheOperation,400);
}
export async function GET(r:Request) {
  try {
    const actor=await user(r);
    if(!canWrite(actor))return fail(messages.pleaseLogIn,401);
    const params=new URL(r.url).searchParams;
    const keys=["groupId","treeId","collection","offset","limit"];
    if(keys.some(k=>params.getAll(k).length>1)||Array.from(params.keys()).some(k=>!keys.includes(k)))return fail(messages.couldNotCompleteTheOperation,400);
    const group=params.get("groupId"),tree=params.get("treeId"),collection=params.get("collection");
    if(tree!==null){if(!group||collection!==null||params.has("offset")||params.has("limit"))return fail(messages.couldNotCompleteTheOperation,400);
      return reply(await permissionMemberTree(db(),actor!.id,group,tree));}
    if(collection==="asset"){if(group!==null||params.has("offset")||params.has("limit"))return fail(messages.couldNotCompleteTheOperation,400);return reply(await permissionAsset(db(),actor!.id));}
    if(collection!==null)return reply(await permissionPage(db(),actor!.id,collection,group,Number(params.get("offset")??"0"),Number(params.get("limit")??"100")));
    if(params.has("offset")||params.has("limit"))return fail(messages.couldNotCompleteTheOperation,400);
    return reply(group===null?await permissionIndex(db(),actor!.id):await permissionGroup(db(),actor!.id,group));
  }catch(error){return operationFailure(error);}
}
export async function POST(r:Request) {
  try {
    const actor=await user(r);
    if(!canWrite(actor))return fail(messages.pleaseLogIn,401);
    safe(r);
    const body=await boundedJSON(r,maxBody);
    if(!body||typeof body!=="object"||Array.isArray(body))return fail(messages.couldNotCompleteTheOperation,400);
    // Strict keys prevent clients from supplying actor/owner, SQL or a cross-tree payload.
    const commands:Record<string,readonly string[]>={
      createFolder:["name","parentId"],createGroup:["name","folderId"],
      updateFolder:["folderId","name","parentId"],updateGroup:["groupId","name","folderId"],
      moveIncomingGroup:["groupId","folderId"],leaveGroup:["groupId"],
      addMember:["groupId","email"],revokeMember:["groupId","email"],
      requestMatrixRead:["groupId","treeId"],approveMatrixRead:["groupId","treeId","userId"],revokeMatrixRead:["groupId","treeId","userId"],setOperationMatrix:["groupId","treeId","scopeMode","tree","fields"],attachTree:["groupId","treeId"],setTreeRole:["groupId","treeId","role","scopeMode"],setFieldRole:["groupId","treeId","fieldKey","role"],
      clearFieldRole:["groupId","treeId","fieldKey"],removeTree:["groupId","treeId"],
      deleteFolder:["folderId"],deleteGroup:["groupId"],
    };
    const data=body as Record<string,unknown>, action=data.action;
    if(typeof action!=="string"||!Object.hasOwn(commands,action)||Object.keys(data).some(k=>k!=="action"&&!commands[action].includes(k)))
      return fail(messages.couldNotCompleteTheOperation,400);
    if(["addMember","attachTree","setOperationMatrix","setTreeRole","setFieldRole","approveMatrixRead"].includes(action)){const terms=await termsRequired(actor!.id);if(terms)return terms;}
    return reply(await permissionCommand(db(),actor!.id,data,()=>crypto.randomUUID(),await readAuditActor(actor!.id)));
  }catch(error){return operationFailure(error);}
}
