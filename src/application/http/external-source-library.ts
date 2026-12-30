import { termsRequired } from "../../infrastructure/cloudflare/moderation-safety";
import { assertAvailableTreeName } from "../../infrastructure/cloudflare/owner-tree-name";
import { db,reply,fail,safe,user,canWrite,treeJson,prepareStoredNodes } from "../../infrastructure/cloudflare/server";
import { insertLibraryName,readLibraryNames } from "../../infrastructure/cloudflare/library-name-storage";
import { allowedCollaborativeMedia } from "../../infrastructure/cloudflare/tree-media-access";
import { activityStatements } from "../../infrastructure/cloudflare/tree-activity";
import { summarizeTreeActivity } from "../../domain/trees/activity";
import { readAuditActor } from "../../infrastructure/cloudflare/audit-actor";
import { externalFolderNames,externalFolderPreference,isExternalFolder,sourceGroups,appendSourcePackage } from "../../domain/external-sources/source-library";
import { externalLinkPackage } from "../../domain/external-sources/link-source";
import { validateTreeCandidate } from "../../domain/trees/validate-tree-candidate";
import { stampNodeAudit } from "../../domain/trees/node-audit";
import { flatten,nodePath,treeColor,type Tree } from "../../domain/trees/model";
import { libraryName } from "../../domain/library/localized-library-name";
import { canonicalListName } from "../../domain/trees/unique-list-name";
import type { User } from "../../shared/accounts/user";
import { messages } from "../../shared/i18n/translations";

async function hash(value:unknown){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(value))))).map(b=>b.toString(16).padStart(2,"0")).join("");
}
export const ownerOnlySql="NOT EXISTS (SELECT 1 FROM tree_grants WHERE tree_id=?) AND NOT EXISTS (SELECT 1 FROM tree_email_grants WHERE tree_id=?) AND NOT EXISTS (SELECT 1 FROM (SELECT tree_id FROM group_trees UNION ALL SELECT tree_id FROM permission_group_trees) WHERE tree_id=?)";
export async function sourceTreeId(owner:string,source:string){return "external-source-"+await hash([owner,source]);}
export async function prepareSourceLibrary(owner:string,body:any){
  const groups=sourceGroups(body.links);
  const language:"ar"|"de"|"en"=body.language==="de"||body.language==="en"?body.language:"ar";
  const names=await readLibraryNames(owner);
  const folderRows=(await db().prepare("SELECT * FROM folders WHERE owner=?").bind(owner).all<any>()).results;
  const pref=await db().prepare("SELECT value FROM user_preferences WHERE owner=? AND key=?").bind(owner,externalFolderPreference).first<{value:string}>();
  const mapped=pref?JSON.parse(pref.value):undefined;
  const existing=mapped?folderRows.find(f=>f.id===mapped):undefined;
  if(existing&&(existing.parent||existing.archived||(body.folderId&&body.folderId!==existing.id)))throw Error(messages.sourceLibraryConflict);
  const choices=folderRows.filter(f=>isExternalFolder({...f,localizedName:names("folder",f.id)}));
  const selected=existing??(body.folderId?choices.find(f=>f.id===body.folderId):choices.length===1?choices[0]:undefined);
  if(!selected&&(choices.length||body.folderId))throw Error(messages.sourceLibraryConflict);
  const folderId=selected?.id??"external-folder-"+await hash(owner);
  const revision=(await db().prepare("SELECT revision FROM library_state WHERE owner=?").bind(owner).first<{revision:number}>())?.revision??0;
  const folderTrees=(await db().prepare("SELECT id,name FROM trees WHERE owner=? AND folder=? ORDER BY id").bind(owner,folderId).all<{id:string;name:string}>()).results;
  const targets=[];
  for(const [source,links] of groups){
    const id=await sourceTreeId(owner,source);
    const raw=await db().prepare("SELECT * FROM trees WHERE id=? AND owner=?").bind(id,owner).first<any>();
    if(raw&&(raw.folder!==folderId||raw.archived||raw.visibility!=="private"||raw.pending||raw.type!=="content"))throw Error(messages.sourceLibraryConflict);
    if(raw&&body.privateOnly===true&&!(await db().prepare("SELECT id FROM trees WHERE id=? AND "+ownerOnlySql).bind(id,id,id,id).first()))throw Error(messages.googleSourcePrivateTreeRequired);
    if(!raw)await assertAvailableTreeName(owner,source);
    if(!raw&&folderTrees.some(t=>t.id!==id&&[t.name,...Object.values(names("tree",t.id)?.variants??{})].some(n=>canonicalListName(n)===canonicalListName(source))))throw Error(messages.sourceLibraryConflict);
    const tree=raw?await treeJson(raw,true) as Tree:undefined;
    const bundle=externalLinkPackage(links,language,tree?.nodes,null,body.classify===true);
    const added=bundle.data.nodes.filter(n=>n.kind==="item").length;
    const candidate=added?(tree?appendSourcePackage(tree,bundle.data.nodes,bundle.data.propertyDefinitions):validateTreeCandidate({nodes:bundle.data.nodes,definitions:bundle.data.propertyDefinitions})):undefined;
    const validated=candidate?validateTreeCandidate({nodes:candidate.nodes,definitions:candidate.propertyDefinitions,baseline:tree?.nodes,priorDefinitions:tree?.propertyDefinitions,nodeLevels:tree?.nodeLevels,relationTypes:tree?.relationTypes,priorNodeLevels:tree?.nodeLevels,priorRelationTypes:tree?.relationTypes}):undefined;
    if(validated&&!(await allowedCollaborativeMedia(owner,id,validated.nodes)))throw Error(messages.invalidFilePropertyValue);
    const items=flatten(bundle.data.nodes).filter(({node})=>node.kind==="item");
    const paths=items.map(({node})=>nodePath(bundle.data.nodes,node.id).map(n=>n.name).join(" › "));
    const folderPaths=items.map(({node})=>node.props.find(p=>p.id==="external-source-folder-path")?.value??"");
    targets.push({id,source,tree,validated,added,skipped:bundle.skipped,paths,folderPaths});
  }
  const token=await hash([owner,[...groups],language,body.classify===true,body.privateOnly===true,folderId,revision,selected?.name,pref?.value,folderTrees,targets.map(t=>[t.id,t.tree?.version??null])]);
  return {folderId,folderName:selected?libraryName({...selected,localizedName:names("folder",selected.id)},language):externalFolderNames[language],selected,revision,token,targets,folderTrees};
}
export type SourceLibraryPlan=Awaited<ReturnType<typeof prepareSourceLibrary>>;
export const sourceLibraryPreview=(plan:SourceLibraryPlan)=>({token:plan.token,folderName:plan.folderName,groups:plan.targets.map(t=>({source:t.source,id:t.id,existing:!!t.tree,added:t.added,skipped:t.skipped,paths:t.paths,...(t.folderPaths.some(Boolean)?{folderPaths:t.folderPaths}:{})}))});
// Only internal server callers may attach the extra SQL guard. Every write and
// preview consumption shares the same guarded D1 batch, never a second save.
export type SourceLibraryCommitGuard={sql:string;binds:(string|number)[];statements:(guard:{sql:string;binds:string[]})=>D1PreparedStatement[]};
export async function commitSourceLibrary(actor:User,body:any,plan:SourceLibraryPlan,extra?:SourceLibraryCommitGuard){
    const owner=actor.id;
    if(body.token!==plan.token)throw Error(messages.theTreeChangedWhilePreparingTheRequest);
    const changed=plan.targets.filter(t=>t.validated);
    if(!changed.length)throw Error(messages.externalLinksAlreadyExist);
    // Library revision and every destination version are checked together in
    // the same D1 batch. Subsequent statements all depend on the winning token.
    const operation=crypto.randomUUID(), guard={sql:"EXISTS (SELECT 1 FROM library_state WHERE owner=? AND operation=?)",binds:[owner,operation]};
    const now=Date.now();
    const conditions:string[]=["(SELECT COUNT(*) FROM trees WHERE owner=? AND folder=?)=?"];
    const binds:(string|number)[]=[owner,plan.folderId,plan.folderTrees.length];
    if(extra){conditions.push(extra.sql);binds.push(...extra.binds);}
    conditions.push(plan.selected?"EXISTS (SELECT 1 FROM folders WHERE id=? AND owner=? AND parent IS NULL AND archived=0 AND name=?)":"NOT EXISTS (SELECT 1 FROM folders WHERE id=?)");
    binds.push(...(plan.selected?[plan.folderId,owner,plan.selected.name]:[plan.folderId]));
    for(const t of plan.targets){
      conditions.push(t.tree?"EXISTS (SELECT 1 FROM trees WHERE id=? AND owner=? AND version=? AND folder=? AND archived=0 AND visibility='private' AND pending=0)":"NOT EXISTS (SELECT 1 FROM trees WHERE id=?)");
      binds.push(...(t.tree?[t.id,owner,t.tree.version!,plan.folderId]:[t.id]));
      if(t.tree&&body.privateOnly===true){conditions.push(ownerOnlySql);binds.push(t.id,t.id,t.id);}
      if(!t.tree){conditions.push("NOT EXISTS (SELECT 1 FROM trees WHERE owner=? AND folder=? AND lower(trim(name))=lower(trim(?)))");binds.push(owner,plan.folderId,t.source);}
    }
    const statements=[db().prepare("INSERT OR IGNORE INTO library_state(owner,revision) VALUES (?,0)").bind(owner),
      db().prepare("UPDATE library_state SET revision=revision+1,operation=? WHERE owner=? AND revision=? AND "+conditions.join(" AND ")).bind(operation,owner,plan.revision,...binds)];
    if(!plan.selected){
      statements.push(db().prepare("INSERT INTO folders(id,owner,parent,name,sort_order) SELECT ?,?,NULL,?,COALESCE((SELECT MAX(sort_order)+1 FROM folders WHERE owner=? AND parent IS NULL),0) WHERE "+guard.sql).bind(plan.folderId,owner,externalFolderNames.ar,owner,...guard.binds));
      statements.push(insertLibraryName("folder",owner,plan.folderId,{source:externalFolderNames.ar,variants:externalFolderNames},guard));
    }
    statements.push(db().prepare("INSERT INTO user_preferences(owner,key,value,updated) SELECT ?,?,?,? WHERE "+guard.sql+" ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated").bind(owner,externalFolderPreference,JSON.stringify(plan.folderId),now,...guard.binds));
    const auditActor=await readAuditActor(owner,actor!.email);
    for(const t of changed){
      const v=t.validated!;
      const storage=prepareStoredNodes(t.id,stampNodeAudit(v.nodes,t.tree?.nodes??[],t.tree?.nodeAudit??{},now,auditActor),v.nodeLevels,v.relationTypes,guard,t.tree?.examPlan);
      statements.push(...storage.statements);
      if(t.tree)statements.push(db().prepare("UPDATE trees SET data=?,media_refs=?,property_schema=?,version=version+1,last_op=?,updated=? WHERE id=? AND owner=? AND "+guard.sql).bind(storage.data,storage.mediaRefs,JSON.stringify(v.propertyDefinitions),operation,now,t.id,owner,...guard.binds));
      else statements.push(db().prepare("INSERT INTO trees(id,owner,folder,name,name_key,type,color,visibility,pending,data,media_refs,property_schema,version,updated,last_op) SELECT ?,?,?,?,?,'content',?,'private',0,?,?,?,1,?,? WHERE "+guard.sql).bind(t.id,owner,plan.folderId,t.source,canonicalListName(t.source),treeColor(undefined),storage.data,storage.mediaRefs,JSON.stringify(v.propertyDefinitions),now,operation,...guard.binds));
      statements.push(activityStatements({treeId:t.id,at:now,kind:"save",actor:auditActor,summary:summarizeTreeActivity(t.tree?.nodes??[],v.nodes),guard:{sql:guard.sql,args:guard.binds}})[0]);
    }
    if(extra)statements.push(...extra.statements(guard));
    if(statements.length>90)throw Error(messages.externalLinksLimit);
    const committed=await db().batch(statements);
    if(!committed[1]?.meta?.changes)throw Error(messages.theTreeChangedWhilePreparingTheRequest);
}
export async function POST(request:Request) {
  try {
    safe(request);
    const actor=await user(request);
    if(!canWrite(actor))return fail(messages.signInAndChangeTemporaryPassword,401);
    const raw=await request.text();
    if(raw.length>450000)return fail(messages.externalLinksLimit);
    const body=JSON.parse(raw);
    if(body.action!=="preview"&&body.action!=="commit"&&body.action!=="targets")return fail(messages.externalLinksInvalid);
    const owner=actor!.id, plan=await prepareSourceLibrary(owner,body);
    if(body.action==="targets")return reply({targets:plan.targets.map(t=>({source:t.source,tree:t.tree?{...t.tree,nodeAudit:undefined}:null}))});
    const result=sourceLibraryPreview(plan);
    if(body.action==="preview")return reply(result);
    const terms=await termsRequired(actor!.id);if(terms)return terms;
    await commitSourceLibrary(actor!,body,plan);
    return reply(result);
  }catch(error){const message=error instanceof Error&&Object.values(messages).includes(error.message)?error.message:messages.sourceLibraryConflict;return fail(message,message===messages.theTreeChangedWhilePreparingTheRequest?409:400);}
}
