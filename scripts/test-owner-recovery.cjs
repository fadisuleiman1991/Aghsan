const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),assert=require('node:assert/strict');
let writes=[],reads=[];
const database={prepare(sql){return {bind(...args){return {async first(){reads.push({sql,args});return {id:'administrator'};},sql,args};}};},async batch(items){writes.push(...items);}};
const mock={config:()=>({ADMIN_EMAIL:'owner@example.com'}),reply:(data,status=200)=>Response.json(data,{status}),db:()=>database,random:()=> 'a'.repeat(64),digest:async()=> 'hashed-token'};
const moduleResult={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/mcp/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:moduleResult.exports,require:n=>n==='../../src/infrastructure/cloudflare/server'?mock:{},Response,URL,Date});
async function call(headers){return moduleResult.exports.POST(new Request('https://example.com/mcp',{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'owner_password_recovery',arguments:{email:'other@example.com'}}})}));}
(async()=>{
assert.equal((await call({})).status,403);
assert.equal((await call({'oai-authenticated-user-id':'viewer','oai-authenticated-user-email':'other@example.com'})).status,403);assert.equal(writes.length,0);
const before=Date.now();const result=await (await call({'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'OWNER@example.com'})).json();const data=JSON.parse(result.result.content[0].text);
assert.equal(data.resetUrl,'https://example.com/#reset='+'a'.repeat(64));assert.equal(data.singleUse,true);assert.ok(Date.parse(data.expiresAt)>=before+1799000);assert.ok(Date.parse(data.expiresAt)<=Date.now()+1800000);
assert.deepEqual(reads[0].args,['owner@example.com']);assert.match(reads[0].sql,/role='admin'/);assert.equal(writes.length,2);assert.equal(writes[1].args[0],'hashed-token');assert.equal(writes[1].args[1],'administrator');assert.ok(!writes.some(x=>/UPDATE users|sessions|trees/.test(x.sql)));
console.log('PASS owner recovery: denies anonymous/non-owner, ignores arbitrary target, admin-only lookup, hashed short-lived token, no password/role/tree mutations');
})().catch(e=>{console.error(e);process.exit(1);});
