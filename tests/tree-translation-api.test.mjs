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
  CREATE TABLE trees (id TEXT PRIMARY KEY, owner TEXT);
  CREATE TABLE login_attempts (key TEXT PRIMARY KEY, count INTEGER, expires INTEGER);
  CREATE TABLE user_preferences (owner TEXT,key TEXT,value TEXT,updated INTEGER,PRIMARY KEY(owner,key));
  INSERT INTO user_preferences VALUES ('u1','language-pack:fr-CA','{}',0),
    ('u2','language-pack:es','{}',0);
  INSERT INTO users VALUES ('u1','owner@example.test','user',0,1),('u2','reset@example.test','user',1,1);
  INSERT INTO trees VALUES ('owned-by-u1','u1'),('owned-by-someone-else','other-user');
`);
globalThis.__env = {
  DB: { prepare: (sql) => ({ bind: (...args) => ({
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    run: async () => sqlite.prepare(sql).run(...args),
  }) }) },
  AUTH_PEPPER:'fake-local-pepper',
};
const { digest } = await import('../src/infrastructure/cloudflare/server.ts');
const { GET, POST } = await import('../app/api/translate-tree/route.ts');
const { messages } = await import('../src/shared/i18n/translations.ts');
const ownerToken = 'a'.repeat(64), resetToken = 'b'.repeat(64);
const expiry = Date.now() + 600_000;
sqlite.prepare('INSERT INTO sessions VALUES (?,?,?)').run(await digest(ownerToken),'u1',expiry);
sqlite.prepare('INSERT INTO sessions VALUES (?,?,?)').run(await digest(resetToken),'u2',expiry);
const endpoint = 'https://local.example.test/api/translate-tree';
function request(body, {token = ownerToken, origin = new URL(endpoint).origin, contentType = 'application/json', raw = false} = {}) {
  const headers = {origin,'content-type':contentType,...(token && {cookie:'tree_session=' + token})};
  return new Request(endpoint,{method:body === undefined?'GET':'POST',headers,body:raw?body:JSON.stringify(body)});
}
let fetches=0;
let replyMode='success';
const successRows = [
  {index:1,ar:'شكراً',en:'Thank you',de:'Danke'},
  {index:0,ar:'مرحبا',en:'Hello',de:'Hallo'},
];
globalThis.fetch = async (target, options) => {
  fetches++;
  assert.equal(target,'https://api.openai.com/v1/responses');
  assert.equal(options.redirect,'error');
  assert.equal(options.headers.Authorization,'Bearer test-only-key');
  assert.ok(options.signal instanceof AbortSignal);
  const payload = JSON.parse(options.body);
  assert.equal(payload.store,false);
  assert.equal(payload.model,'test-model');
  assert.ok(payload.text.format.strict);
  const data = JSON.parse(payload.input);
  assert.deepEqual(data.map(x => Object.keys(x).sort()),data.map(() => ['index','text']));
  assert.ok(!payload.input.includes('owned-by-u1') && !payload.input.includes('owner@example.test'));
  if(replyMode === 'service-error') return Response.json({sensitive:'not-returned'}, {status:503});
  if(replyMode === 'refusal') return Response.json({status:'completed',output:[{type:'message',content:[{type:'refusal',refusal:'not-returned'}]}]});
  const singleLanguage = payload.text.format.schema.properties.translations.items.required.includes('value');
  if (singleLanguage) {
    assert.match(payload.instructions,/BCP 47 code fr-CA/);
    const rows = replyMode === 'wrong-target-shape' ? successRows : [
      {index:1,value:'Merci'}, {index:0,value:'Bonjour'},
    ];
    return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({translations:rows})}]}]});
  }
  const rows = replyMode === 'duplicate' ? [{...successRows[0],index:0},successRows[1]]
    : replyMode === 'long' ? [{...successRows[0],en:'x'.repeat(10001)},successRows[1]]
    : replyMode === 'extra' ? [{...successRows[0],userEmail:'not-returned'},successRows[1]]
    : data.length === 2 ? successRows : [successRows[1]];
  return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({translations:rows})}]}]});
};
const input={treeId:'owned-by-u1',texts:['Hello','Danke']};
assert.equal((await GET(request(undefined,{token:''}))).status,401);
assert.equal((await POST(request(input,{token:''}))).status,401);
assert.equal((await POST(request(input,{token:resetToken}))).status,401);
assert.equal((await POST(request(input,{origin:'https://external.example.test'}))).status,403);
assert.equal((await POST(request({...input,treeId:'owned-by-someone-else'}))).status,403);
const availability = await GET(request());
assert.equal(availability.headers.get('cache-control'),'no-store');
assert.deepEqual(await availability.json(),{available:false});
const noProvider = await POST(request(input));
assert.equal(noProvider.status,503);
assert.deepEqual(await noProvider.json(),{error:messages.treeTranslateUnavailable});
assert.equal(fetches,0);
assert.deepEqual(sqlite.prepare('SELECT * FROM login_attempts').all(),[],
  'unauthorized or unconfigured calls do not consume quota');

globalThis.__env.OPENAI_API_KEY='test-only-key';
assert.deepEqual(await (await GET(request())).json(),{available:false},'key alone never activates unrelated paid translation');
assert.equal((await POST(request(input))).status,503);
assert.equal(fetches,0);
globalThis.__env.OPENAI_TREE_TRANSLATION_ENABLED='1';
globalThis.__env.OPENAI_MODEL='test-model';
assert.deepEqual(await (await GET(request())).json(),{available:true});
for (const payload of [
  {texts:[]}, {texts:[' ']}, {texts:[37]}, {texts:Array(25).fill('x')},
  {texts:['x'.repeat(10001)]}, {texts:['x'.repeat(10000),'a'.repeat(2001)]},
  {texts:['a'],treeId:23}, {texts:['a'],treeId:''}, {texts:['a'],unexpected:'123'},
]) {
  const result = await POST(request(payload));
  assert.equal(result.status,400);
  assert.deepEqual(await result.json(),{error:messages.treeTranslateInvalid});
}
assert.equal((await POST(request('{"texts":',{raw:true}))).status,400);
assert.equal((await POST(request('x'.repeat(80001),{raw:true}))).status,400,'stream limit without Content-Length');
assert.equal((await POST(request(input,{contentType:'text/plain'}))).status,400);
assert.equal((await POST(request({...input,target:'de'}))).status,400);
assert.equal((await POST(request({...input,target:'es'}))).status,404,'a pack belonging to another account does not qualify');
assert.equal((await POST(request({...input,target:'fr-CA',treeId:'owned-by-someone-else'}))).status,403);
assert.equal(fetches,0);
assert.deepEqual(sqlite.prepare('SELECT * FROM login_attempts').all(),[],
  'invalid calls do not consume quota');

const translated = await POST(request(input));
assert.equal(translated.status,200);
assert.deepEqual(await translated.json(),{translations:[
  {ar:'مرحبا',en:'Hello',de:'Hallo'},
  {ar:'شكراً',en:'Thank you',de:'Danke'},
]});
assert.equal((await POST(request({texts:['Hello']}))).status,200,'new trees do not need an ID');
for (replyMode of ['service-error','refusal','duplicate','long','extra']) {
  const refused = await POST(request(input));
  assert.equal(refused.status,502);
  assert.deepEqual(await refused.json(),{error:messages.treeTranslateFailed});
}
replyMode='success';
const privatePackTranslation=await POST(request({...input,target:'FR-ca'}));
assert.equal(privatePackTranslation.status,200);
assert.deepEqual(await privatePackTranslation.json(),{translations:[{value:'Bonjour'},{value:'Merci'}]});
replyMode='wrong-target-shape';
assert.equal((await POST(request({...input,target:'fr-CA'}))).status,502);

const rateKey = await digest('rate:tree-translation:u1');
assert.equal(sqlite.prepare('SELECT count FROM login_attempts WHERE key=?').get(rateKey).count,9,
  'only legitimate provider attempts consume account quota');
sqlite.prepare('UPDATE login_attempts SET count=30 WHERE key=?').run(rateKey);
assert.equal((await POST(request(input))).status,429);
assert.equal(fetches,9);
console.log('PASS tree translation: write authentication, origin and ownership, opt-in payload isolation, bounded validation, fallback, strict ordered output, and account rate limit');
