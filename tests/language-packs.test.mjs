import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'cloudflare:workers')
      return {url:'data:text/javascript,export const env=globalThis.__env',shortCircuit:true};
    if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
      const resolved = new URL(specifier + '.ts', context.parentURL);
      if (existsSync(fileURLToPath(resolved))) return {url:resolved.href,shortCircuit:true};
    }
    return next(specifier, context);
  },
});
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(`
  CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT, role TEXT, must_change INTEGER, email_verified INTEGER);
  CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id TEXT, expires INTEGER);
  CREATE TABLE user_preferences (owner TEXT,key TEXT,value TEXT,updated INTEGER,PRIMARY KEY(owner,key));
  INSERT INTO users VALUES ('u1','owner@example.test','user',0,1),('u2','second@example.test','user',0,1),
    ('u3','reset@example.test','user',1,1);
  INSERT INTO user_preferences VALUES ('u1','account:locale','"ar"',0),('u1','meta:library','{}',0);
`);
let beforeUpdate;
globalThis.__env = {
  DB: { batch: async statements => { sqlite.exec("BEGIN"); try { const results=[]; for (const statement of statements) results.push(await statement.run()); sqlite.exec("COMMIT"); return results; } catch (error) { sqlite.exec("ROLLBACK"); throw error; } }, prepare: (sql) => ({ bind: (...args) => ({
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    all: async () => ({results:sqlite.prepare(sql).all(...args)}),
    run: async () => {
      if(sql.startsWith('UPDATE user_preferences SET value=')) beforeUpdate?.();
      return {meta:sqlite.prepare(sql).run(...args)};
    },
  }) }) },
  AUTH_PEPPER:'fake-local-pepper',
};
const { digest } = await import('../src/infrastructure/cloudflare/server.ts');
const { GET, POST } = await import('../app/api/language-packs/route.ts');
const prefs = await import('../app/api/preferences/route.ts');
const { canonicalLanguagePackCode, validateLanguagePack, validateLanguagePackData } =
  await import('../src/shared/i18n/language-packs.ts');
const ownerToken = 'a'.repeat(64), otherToken = 'b'.repeat(64), resetToken = 'c'.repeat(64);
const expiry = Date.now()+600_000;
for (const [token,id] of [[ownerToken,'u1'],[otherToken,'u2'],[resetToken,'u3']])
  sqlite.prepare('INSERT INTO sessions VALUES (?,?,?)').run(await digest(token),id,expiry);

const origin = 'https://local.example.test';
function request(body, {token=ownerToken, site=origin, raw=false} = {}) {
  const headers={origin:site,'content-type':'application/json',...(token && {cookie:'tree_session='+token})};
  return new Request(origin+'/api/language-packs',{method:body===undefined?'GET':'POST',headers,body:raw?body:JSON.stringify(body)});
}
const french = {code:'FR-ca',name:'Français',direction:'ltr',messages:{quizExampleQuestionName:'Question {0}'},data:{'Hello':'Bonjour'}};
const install = (pack, params) => POST(request({action:'install',pack},params));
const remove = (code, params) => POST(request({action:'remove',code},params));
const update = (code, data, params) => POST(request({action:'data',code,data},params));
assert.equal(canonicalLanguagePackCode('iw'),'he');
assert.equal(canonicalLanguagePackCode('fr-latn-ca'),'fr-Latn-CA');
assert.equal(canonicalLanguagePackCode('FR_ca'),null);
for (const code of ['AR','en','de','__proto__','bad!code']) assert.equal(canonicalLanguagePackCode(code),null);
assert.equal(Object.getPrototypeOf(validateLanguagePack(french).messages),null);
assert.equal(Object.getPrototypeOf(validateLanguagePack(french).data),null);
assert.equal(validateLanguagePack({...french,messages:{quizExampleQuestionName:'Missing placeholder'}}),null);
assert.equal(validateLanguagePack({...french,messages:{quizExampleQuestionName:'Extra placeholder {0} {0}'}}),null);
assert.equal(validateLanguagePack({...french,messages:{unknownCatalogId:'Text'}}),null);
assert.equal(validateLanguagePack({...french,messages:JSON.parse('{"__proto__":"bad"}')}),null);
assert.equal(validateLanguagePackData(JSON.parse('{"constructor":"bad"}')),null);
assert.equal(validateLanguagePackData(Object.fromEntries(Array.from({length:401},(_,i)=>['source'+i,'result']))),null);
assert.equal(validateLanguagePackData(Object.fromEntries(Array.from({length:40},(_,i)=>['source'+i,'x'.repeat(10_000)]))),null);

assert.equal((await GET(request(undefined,{token:''}))).status,401);
assert.equal((await install(french,{token:''})).status,401);
assert.equal((await install(french,{token:resetToken})).status,401);
assert.equal((await install(french,{site:'https://outside.example.test'})).status,403);
assert.equal((await install({...french,code:'de'})).status,400);
assert.equal((await remove('en')).status,400);
assert.equal((await POST(request('x'.repeat(251_001),{raw:true}))).status,400);
assert.equal((await POST(request({action:'install',pack:french,owner:'u2'}))).status,400);
const saved = await install(french);
assert.equal(saved.status,200);
assert.deepEqual(await saved.json(),{ok:true,pack:{...french,code:'fr-CA'}});
assert.deepEqual(await (await GET(request(undefined,{token:otherToken}))).json(),{packs:[]});
assert.equal((await remove('fr-CA',{token:otherToken})).status,200);
assert.equal((await update('fr-CA',{'Hello':'wrong'},{token:otherToken})).status,404);
assert.deepEqual(await (await GET(request())).json(),{packs:[{...french,code:'fr-CA'}]});
assert.deepEqual(await (await prefs.GET(request())).json(),{owner:'u1',values:{'account:locale':'ar'}});
assert.equal((await prefs.POST(request({owner:'u1',action:'reset',selection:['locale']}))).status,200);
assert.deepEqual(await (await prefs.GET(request())).json(),{owner:'u1',values:{}});
assert.equal((await prefs.POST(request({owner:'u1',key:'language-pack:fr-CA',value:french}))).status,400);
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM user_preferences WHERE key='language-pack:fr-CA'").get().n,1);
assert.equal((await update('FR-ca',{'Hello':'Salut', ' exact ':' exact dans la traduction '})).status,200);
const only = (await (await GET(request())).json()).packs[0];
assert.deepEqual(only.messages,french.messages);
assert.deepEqual(only.data,{'Hello':'Salut',' exact ':' exact dans la traduction '});

for (const code of ['it','es','sv','fa','ja']) {
  assert.equal((await install({code,name:code,direction:code==='fa'?'rtl':'ltr',messages:{}})).status,200);
}
assert.equal((await install({code:'ko',name:'한국어',direction:'ltr',messages:{}})).status,409);
assert.equal((await install({...french,name:'FR2'})).status,200,'replacement works at the pack limit');
assert.equal((await (await GET(request())).json()).packs.length,6);
assert.equal((await remove('FR-ca')).status,200);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM user_preferences WHERE owner='u1' AND key='language-pack:fr-CA'").get().n,0);
assert.equal((await update('fr-CA',{'Hello':'Salut'})).status,404);
assert.equal((await install(french)).status,200);
beforeUpdate=()=>sqlite.exec("DELETE FROM user_preferences WHERE owner='u1' AND key='language-pack:fr-CA'");
assert.equal((await update('fr-CA',{'Hello':'no resurrection'})).status,404);
assert.equal((await (await GET(request())).json()).packs.length,5);
const available=await GET(request());
assert.equal(available.headers.get('cache-control'),'no-store');
console.log('PASS language packs: canonical private storage, reserved built-ins, validated prototypes/placeholders/limits, atomic count cap, owner-only removal and preference isolation');
