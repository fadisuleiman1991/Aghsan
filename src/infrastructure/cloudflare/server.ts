import { messages } from "../../shared/i18n/translations";
import {resolveProperties} from '../../domain/properties/tree-properties';
import {env} from 'cloudflare:workers';
export const db=()=>env.DB!;
export const config=()=>env as any;
export const fail=(message:string,status=400)=>Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
export const reply=(data:unknown,status=200,headers:Record<string,string>={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store',...headers}});
export function safe(request:Request){if(Number(request.headers.get('content-length')||0)>18000000)throw Error(messages.requestTooLarge);const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)throw Error(messages.requestOriginForbidden);if(!request.headers.get('content-type')?.includes('application/json'))throw Error(messages.jsonRequestRequired);}
export const hex=(v:ArrayBuffer)=>Array.from(new Uint8Array(v),b=>b.toString(16).padStart(2,'0')).join('');
export const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
export async function hashPassword(password:string,salt:string){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:100000,hash:'SHA-256'},key,256));}
export async function digest(token:string){return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token+config().AUTH_PEPPER)));}
export async function ensureAdmin(){const e=config();if(!e.ADMIN_EMAIL||!e.ADMIN_PASSWORD_HASH)throw Error(messages.adminSetupIncomplete);await db().prepare("INSERT OR IGNORE INTO users (id,email,salt,hash,role,must_change,created) VALUES (?,?,?,?, 'admin',1,?)").bind('administrator',e.ADMIN_EMAIL.toLowerCase(),e.ADMIN_PASSWORD_SALT,e.ADMIN_PASSWORD_HASH,Date.now()).run();}
export type User={id:string;email:string;role:string;must_change:number;email_verified:number};
export async function user(request:Request):Promise<User|null>{const token=request.headers.get('cookie')?.match(/(?:^|; )tree_session=([a-f0-9]{64})/)?.[1];if(!token)return null;return db().prepare('SELECT u.id,u.email,u.role,u.must_change,u.email_verified FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?').bind(await digest(token),Date.now()).first<User>();}
export async function session(uid:string){const token=random();await db().prepare('INSERT INTO sessions(token,user_id,expires) VALUES (?,?,?)').bind(await digest(token),uid,Date.now()+7*86400000).run();return `tree_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`;}
export function canWrite(u:User|null){return !!u&&!u.must_change;}
export async function readTree(id:string,u:User|null){const t=await db().prepare('SELECT * FROM trees WHERE id=?').bind(id).first<any>();if(!t||!(t.visibility==='public'||t.owner===u?.id||(u?.role==='admin'&&t.pending)))return null;return t;}
export async function readNodes(t:any){
 if(!t.data.startsWith('@chunks:'))return JSON.parse(t.data);
 const revision=t.data.slice(8);const rows=await db().prepare('SELECT content FROM tree_chunks WHERE tree_id=? AND revision=? ORDER BY position').bind(t.id,revision).all<any>();
 if(!rows.results.length)throw Error(messages.treeContentUnavailable);return JSON.parse(rows.results.map((c:any)=>c.content).join(''));
}
export async function storeNodes(treeId:string,nodes:any[]){
 const data=JSON.stringify(nodes),bytes=new TextEncoder().encode(data);if(bytes.byteLength>12000000)throw Error(messages.thisTreeExceeds12MbSplitIt);
 const revision=crypto.randomUUID();const statements=[];let index=0;
 for(let start=0;start<bytes.length;){let end=Math.min(start+350000,bytes.length);while(end<bytes.length&&(bytes[end]&0xc0)===0x80)end--;const chunk=new TextDecoder().decode(bytes.subarray(start,end));const position=index++;statements.push(db().prepare('INSERT INTO tree_chunks(id,tree_id,revision,position,content,created) VALUES (?,?,?,?,?,?)').bind(revision+':'+position,treeId,revision,position,chunk,Date.now()));start=end;}
 await db().batch(statements);return {data:'@chunks:'+revision,mediaRefs:JSON.stringify([...new Set(nodes.map(n=>n.image?.match(/^\/api\/media\?id=([a-f0-9-]+)$/)?.[1]).filter(Boolean))])};
}
export const treeJson=async(t:any)=>({...t,...resolveProperties(t,await readNodes(t)),data:undefined,media_refs:undefined,property_schema:undefined});
export async function ownerTree(id:string,u:User|null){if(!canWrite(u))return null;const t=await db().prepare('SELECT * FROM trees WHERE id=? AND owner=?').bind(id,u!.id).first<any>();return t;}
