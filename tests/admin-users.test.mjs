import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

registerHooks({resolve(specifier, context, next) {
  if (specifier === "cloudflare:workers") return {url:"data:text/javascript,export const env=globalThis.__env",shortCircuit:true};
  if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
    const url = new URL(specifier + ".ts", context.parentURL);
    if (existsSync(fileURLToPath(url))) return {url:url.href,shortCircuit:true};
  }
  return next(specifier, context);
}});
const sqlite = new DatabaseSync(":memory:");
for (const file of readdirSync("drizzle").filter(name => name.endsWith(".sql")).sort())
  sqlite.exec(readFileSync("drizzle/" + file, "utf8"));

class Statement {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...args) { return new Statement(this.sql, args); }
  async all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
  async first() { return sqlite.prepare(this.sql).get(...this.args) ?? null; }
  runSync() {
    if (/^SELECT\b/.test(this.sql)) return { results: sqlite.prepare(this.sql).all(...this.args) };
    return { meta: sqlite.prepare(this.sql).run(...this.args) };
  }
  async run() { return this.runSync(); }
}
globalThis.__env = {
  DB: {
    prepare: sql => new Statement(sql),
    async batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(statement.runSync());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  },
  ADMIN_EMAIL: "admin@example.test",
  ADMIN_PASSWORD_SALT: "test-salt",
  ADMIN_PASSWORD_HASH: "placeholder",
  AUTH_PEPPER: "local-test-pepper",
};

const auth = await import("../app/api/auth/route.ts");
const prefs = await import("../app/api/preferences/route.ts");
const admins = await import("../app/api/admin-users/route.ts");
const { session, hashPassword, digest } = await import("../src/infrastructure/cloudflare/server.ts");
const { suspensionKey } = await import("../src/infrastructure/cloudflare/account-access.ts");
const password = "strong-test-password";
const salt = "user-test-salt";
const hash = await hashPassword(password, salt);
const seed = sqlite.prepare("INSERT INTO users (id,email,salt,hash,role,must_change,created,email_verified) VALUES (?,?,?,?,?,?,?,?)");
seed.run("administrator", "admin@example.test", salt, hash, "admin", 0, 100, 1);
seed.run("needs-change", "needs-change@example.test", salt, hash, "admin", 1, 200, 1);
seed.run("target", "target@example.test", salt, hash, "user", 0, 300, 1);
for (let index = 0; index < 31; index++) seed.run("user-" + index, "u" + index + "@example.test", salt, hash, "user", 0, 500 + index, 0);
sqlite.prepare("INSERT INTO user_preferences (owner,key,value,updated) VALUES (?,?,?,?)")
  .run("target", "account:displayProfile", JSON.stringify({primaryName:"Name Example",arabicName:"اسم تجريبي",followLanguage:true}), 300);
const admin = (await session("administrator")).split(";")[0];
let target = (await session("target")).split(";")[0];
const needsChange = (await session("needs-change")).split(";")[0];
const makeRequest = (url, method, cookie, body) => new Request("https://local.example.test" + url, {
  method,
  headers: { "Content-Type":"application/json", Origin:"https://local.example.test", ...(cookie ? { Cookie:cookie } : {}) },
  body: body === undefined ? undefined : JSON.stringify(body),
});
async function call(module, method, cookie = "", body, url = "/") {
  const response = await module[method](makeRequest(url, method, cookie, body));
  return { status:response.status, result:await response.json(), cookie:response.headers.get("set-cookie")?.split(";")[0] };
}
assert.equal((await call(admins, "GET")).status, 403);
assert.equal((await call(admins, "GET", target)).status, 403);
assert.equal((await call(admins, "GET", needsChange)).status, 403);
assert.equal((await call(admins, "POST", target, { id:"target", action:"suspend" })).status, 403);
assert.equal((await call(admins, "POST", admin, { id:"administrator", action:"suspend" })).status, 403);
assert.equal((await call(admins, "POST", admin, { id:"needs-change", action:"revoke" })).status, 403);
assert.equal((await call(admins, "POST", admin, { id:"missing", action:"suspend" })).status, 404);
for (const input of [{ id:"target", action:["suspend"] }, { id:"target", action:"delete" }, null])
  assert.equal((await call(admins,"POST",admin,input)).status, 400);

const first = await call(admins, "GET", admin);
const second = await call(admins, "GET", admin, undefined, "/?page=2");
assert.equal(first.result.total, 34);
assert.equal(first.result.users.length, 25);
assert.equal(second.result.users.length, 9);
assert.equal(new Set([...first.result.users,...second.result.users].map(user=>user.id)).size, 34);
assert.equal((await call(admins, "GET", admin, undefined, "/?page=-1")).status, 400);
const find = query => call(admins,"GET",admin,undefined,"/?q=" + encodeURIComponent(query));
assert.equal((await find("TARGET@")).result.users[0].id, "target");
const name = (await find("اسم تجريبي")).result.users[0];
assert.deepEqual(name, {id:"target",displayName:"Name Example",arabicName:"اسم تجريبي",email:"target@example.test",role:"user",emailVerified:true,created:300,suspended:false,protected:false});
assert.equal((await find("Name Exam")).result.users.length, 1);
// Actual SQL endpoint: canonical accents and decomposed marks, not profile mutation.
sqlite.prepare("UPDATE user_preferences SET value=? WHERE owner=? AND key=?").run(JSON.stringify({primaryName:"Mädchen Ação",arabicName:"أَمَل",followLanguage:true}),"target","account:displayProfile");
for(const query of ["Madchen","MÄDCHEN","ACAO","أمل","امل","إمل"])assert.equal((await find(query)).result.users[0].id,"target",query);
assert.equal((await find("Madchen")).result.users[0].displayName,"Mädchen Ação");
sqlite.prepare("UPDATE user_preferences SET value=? WHERE owner=? AND key=?").run(JSON.stringify({primaryName:"Name Example",arabicName:"اسم تجريبي",followLanguage:true}),"target","account:displayProfile");

assert.equal((await find("%")).result.users.length, 0);
assert.equal((await find("\u0301")).result.total,0,"a marks-only query is not an empty directory request");
assert(!JSON.stringify(first.result).includes(hash));

const act = action => call(admins, "POST", admin, { id:"target", action });
assert.equal((await act("revoke")).status, 200);
assert.equal((await call(auth,"GET",target)).result.user, null);
const credentials = { action:"login", email:"target@example.test", password };
const login = await call(auth,"POST","",credentials);
assert.equal(login.status,200);
target = login.cookie;
assert.equal((await act("suspend")).status, 200);
assert.equal((await find("target")).result.users[0].suspended,true);
assert.equal((await call(auth,"GET",target)).result.user, null);
assert.equal((await call(auth,"POST","",credentials)).status,403);
assert.equal((await call(auth,"POST","",{...credentials,password:"incorrect-passphrase"})).status,401);
assert.equal((await call(prefs,"POST",target,{action:"reset",owner:"target"})).status,401);
await assert.rejects(() => session("target"));
// A session accidentally issued elsewhere also cannot bypass suspension.
const accidentalToken = "a".repeat(64);
sqlite.prepare("INSERT INTO sessions(token,user_id,expires) VALUES (?,?,?)")
  .run(await digest(accidentalToken), "target", Date.now() + 100000);
assert.equal((await call(auth,"GET","tree_session=" + accidentalToken)).result.user,null);
assert.equal((await act("suspend")).status,200);
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id='target'").get().n,0);
assert.equal((await act("reactivate")).status, 200);
assert.equal((await find("target")).result.users[0].suspended,false);
assert.equal((await call(auth,"POST","",credentials)).status,200);
assert.equal((await call(auth,"GET",target)).result.user,null);
const foreign = new Request("https://local.example.test/",{
  method:"POST", headers:{ Origin:"https://other.example.test", Cookie:admin,"Content-Type":"application/json" },
  body:JSON.stringify({id:"target",action:"suspend"}),
});
assert.equal((await admins.POST(foreign)).status,400);
assert.equal((await call(prefs,"POST",admin,{owner:"administrator",key:suspensionKey,value:true})).status,400);
console.log("PASS admin users: private pagination and lookup, role and password guards, irreversible actions rejected, revocation and suspension enforced");

const accounts = await import("../app/api/account/route.ts");
const { recoveryRequestKey } = await import("../src/infrastructure/cloudflare/recovery-settings.ts");
const recover = (email, language = "de") => call(accounts,"POST","",{action:"forgotPassword",email,language});
const sendRecovery = (id = "target", cookie = admin, extra = {}) => call(admins,"POST",cookie,{id,action:"sendRecovery",...extra});
const adminSummary = () => call(admins,"GET",admin,undefined,"/?summary=1");
const latestTarget = () => find("target").then(result => result.result.users[0]);
const unknown = await recover("missing@example.test");
const requested = await recover("target@example.test");
assert.deepEqual(requested.result, unknown.result);
assert.equal(requested.status, 200);
assert.equal((await adminSummary()).result.recoveryRequests, 1);
assert.deepEqual(await call(admins,"GET",target,undefined,"/?summary=1").then(result => result.status),403);
assert.equal((await latestTarget()).recovery.linkActive,false);
assert.equal((await sendRecovery()).status, 503);
assert.equal((await sendRecovery("administrator")).status,403);
assert.equal((await sendRecovery("user-0")).status,503);
const loggedInTarget = (await call(auth,"POST","",credentials)).cookie;
const prefsBefore = await call(prefs,"GET",loggedInTarget);
assert.equal(prefsBefore.result.values[recoveryRequestKey],undefined);
assert.equal((await call(prefs,"POST",loggedInTarget,{owner:"target",action:"reset",selection:(await import("../src/shared/preferences/reset-preferences.ts")).preferenceResetItems})).status,200);
assert.equal((await adminSummary()).result.recoveryRequests,1);
assert.equal((await sendRecovery("target",loggedInTarget)).status,403);

const delivered = [];
const fetchBefore = globalThis.fetch;
globalThis.__env.MAIL_API_KEY = "mail-token-for-test-only";
globalThis.__env.MAIL_FROM = "noreply@example.test";
let acceptMail = false;
globalThis.fetch = async (url, options) => {
  assert.equal(url, "https://api.resend.com/emails");
  delivered.push(JSON.parse(options.body));
  return new Response(null, { status:acceptMail ? 200 : 503 });
};
try {
  assert.equal((await sendRecovery()).status,502,"provider failures leave request retryable");
  assert.equal((await latestTarget()).recovery.linkActive,false);
  assert.equal((await sendRecovery()).status,429,"rapid repeat does not email again");
  const marker = sqlite.prepare("SELECT value FROM user_preferences WHERE owner=? AND key=?").get("target", recoveryRequestKey);
  const old = { ...JSON.parse(marker.value), lastAttemptedAt: Date.now() - 70_000 };
  sqlite.prepare("UPDATE user_preferences SET value=? WHERE owner=? AND key=?").run(JSON.stringify(old), "target", recoveryRequestKey);
  acceptMail = true;
  const sent = await sendRecovery("target",admin,{ email:"untrusted-address@example.test" });
  assert.equal(sent.status,200);
  assert.deepEqual(sent.result,{ok:true});
  assert.deepEqual(delivered.at(-1).to,["target@example.test"]);
  assert.match(delivered.at(-1).subject,/Passwort/);
  const time = sqlite.prepare("SELECT expires FROM account_tokens WHERE user_id='target' AND purpose='reset'").get().expires;
  assert(time > Date.now() && time <= Date.now() + 30*60_000);
  const link = delivered.at(-1).text.match(/#reset=([a-f0-9]{64})/)[1];
  assert.equal((await latestTarget()).recovery.linkActive,true);
  assert.equal((await latestTarget()).recovery.needsAttention,false);
  assert.equal((await adminSummary()).result.recoveryRequests,0);
  assert(!JSON.stringify(await find("target")).includes(link));
  const deliveredCount = delivered.length;
  assert.equal((await recover("target@example.test")).status,200);
  assert.equal(delivered.length,deliveredCount,"a live link is not replaced when requested publicly again");
  assert.equal((await latestTarget()).recovery.needsAttention,true,"a new request is highlighted");
  const newPassword = "a-new-password-only-the-user-knows";
  assert.equal((await call(accounts,"POST","",{action:"reset",token:link,password:newPassword})).status,200);
  assert.equal((await call(accounts,"POST","",{action:"reset",token:link,password:newPassword})).status,410);
  assert.equal((await adminSummary()).result.recoveryRequests,0);
  assert.equal((await call(auth,"GET",loggedInTarget)).result.user,null,"reset revokes old sessions");
  assert.equal((await call(auth,"POST","",{...credentials,password:newPassword})).status,200);

  const selfService = await recover("u0@example.test");
  assert.deepEqual(selfService.result,unknown.result);
  assert.deepEqual(delivered.at(-1).to,["u0@example.test"]);
  assert.equal((await adminSummary()).result.recoveryRequests,0,"auto-sent requests need no administrator action");
  assert.equal((await find("u0@")).result.users[0].recovery.linkActive,true);
  assert.equal((await sendRecovery("user-1", admin, {language:"de"})).status,200,"can send without a pending request");
  const firstIssued = delivered.at(-1).text.match(/#reset=([a-f0-9]{64})/)[1];
  assert.equal((await sendRecovery("user-1")).status,200,"can reissue after a successful send");
  const latestIssued = delivered.at(-1).text.match(/#reset=([a-f0-9]{64})/)[1];
  const remaining = sqlite.prepare("SELECT token FROM account_tokens WHERE user_id='user-1' AND used IS NULL").all().map(row=>row.token);
  assert.deepEqual(remaining,[await digest(latestIssued)]);
  assert(!remaining.includes(await digest(firstIssued)));
  acceptMail = false;
  assert.equal((await sendRecovery("user-1")).status,502,"a delivery failure does not invalidate the previous link");
  assert.deepEqual(sqlite.prepare("SELECT token FROM account_tokens WHERE user_id='user-1' AND used IS NULL").all().map(row=>row.token),remaining);
} finally {
  globalThis.fetch = fetchBefore;
}
console.log("PASS password recovery: generic responses, pending with no provider, admin-only status and action, safe provider retry, one-use link, preserved self-service and session revocation");

const manualRecovery = (id, cookie=admin, identityVerified=true) =>
  call(admins,"POST",cookie,{ id, action:"manualRecovery", identityVerified });
assert.equal((await manualRecovery("user-0")).status,409,"manual disallowed with working configured email");
delete globalThis.__env.MAIL_API_KEY;
let manualMailCalls = 0;
globalThis.fetch = async () => { manualMailCalls++; throw new Error("Manual recovery must not send email"); };
try {
  assert.equal((await manualRecovery("user-1",needsChange)).status,403);
  assert.equal((await manualRecovery("administrator")).status,403);
  assert.equal((await manualRecovery("user-4")).status,200,"no pending request is required for a regular active account");
  assert.equal((await adminSummary()).result.recoveryRequests,0);
  assert.equal((await recover("u2@example.test")).status,200);
  assert.equal((await adminSummary()).result.recoveryRequests,1);
  assert.equal((await manualRecovery("user-2",admin,false)).status,400,"explicit identity confirmation required");
  const userTwoSession = (await session("user-2")).split(";")[0];
  assert.equal((await manualRecovery("user-2",userTwoSession)).status,403);
  assert.equal((await call(admins,"POST",admin,{id:"user-2",action:"suspend"})).status,200);
  assert.equal((await manualRecovery("user-2")).status,409);
  assert.equal((await call(admins,"POST",admin,{id:"user-2",action:"reactivate"})).status,200);
  const oldUserTwoSession = (await session("user-2")).split(";")[0];
  const response = await admins.POST(makeRequest("/", "POST", admin, {id:"user-2",action:"manualRecovery",identityVerified:true}));
  const issued = await response.json();
  assert.equal(response.status,200);
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  const token = issued.recoveryLink.match(/^https:\/\/local\.example\.test\/#reset=([a-f0-9]{64})$/)[1];
  assert(issued.expires > Date.now() && issued.expires <= Date.now() + 30*60_000);
  const stored = sqlite.prepare("SELECT token,expires FROM account_tokens WHERE user_id='user-2'").all();
  assert.deepEqual(stored.map(row=>[row.token,row.expires]),[[await digest(token),issued.expires]]);
  assert(!JSON.stringify(sqlite.prepare("SELECT value FROM user_preferences WHERE owner='user-2' AND key=?").all(recoveryRequestKey)).includes(token));
  const pending = (await find("u2@")).result.users[0];
  assert.equal(pending.recovery.manual,true);
  assert.equal(pending.recovery.linkActive,true);
  assert(!JSON.stringify(pending).includes(token));
  assert.equal(pending.recovery.needsAttention,false);
  assert.equal((await adminSummary()).result.recoveryRequests,0,"creating a link clears the request highlight");
  const userTwoCredentials = {action:"login",email:"u2@example.test",password};
  assert.equal((await call(auth,"POST","",userTwoCredentials)).status,200,"creation does not change the old password");
  assert.equal((await call(auth,"GET",oldUserTwoSession)).result.user?.id,"user-2","creation keeps existing sessions");
  const replacement = await manualRecovery("user-2");
  assert.equal(replacement.status,200,"can reopen after closing without copying");
  const replacementToken = replacement.result.recoveryLink.match(/#reset=([a-f0-9]{64})/)[1];
  assert.notEqual(replacementToken,token);
  assert.equal((await call(accounts,"POST","",{action:"reset",token,password:"invalidated-password"})).status,410);
  assert.equal((await call(auth,"POST","",userTwoCredentials)).status,200,"regeneration still keeps the old password");
  assert.equal((await call(accounts,"POST","",{action:"reset",token:replacementToken,password:"private-user-two-password"})).status,200);
  assert.equal((await call(accounts,"POST","",{action:"reset",token:replacementToken,password:"ignored-password-repeat"})).status,410);
  assert.equal((await call(auth,"POST","",userTwoCredentials)).status,401,"the old password stops working after actual reset");
  assert.equal((await call(auth,"POST","",{...userTwoCredentials,password:"private-user-two-password"})).status,200);
  assert.equal((await call(auth,"GET",oldUserTwoSession)).result.user,null);
  assert.equal((await find("u2@")).result.users[0].recovery,undefined);
  assert.equal((await recover("u3@example.test")).status,200);
  const parallel = await Promise.all([manualRecovery("user-3"), manualRecovery("user-3")]);
  assert.equal(parallel.filter(result => result.status === 200 && result.result.recoveryLink).length,1);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM account_tokens WHERE user_id='user-3'").get().n,1);
  const winner = parallel.find(result => result.status === 200 && result.result.recoveryLink);
  const winningToken = winner.result.recoveryLink.match(/#reset=([a-f0-9]{64})/)[1];
  const winningHash = await digest(winningToken);
  assert.equal(sqlite.prepare("SELECT token FROM account_tokens WHERE user_id='user-3'").get().token,winningHash);
  // A delayed concurrent request reaches the eligibility read after the winner
  // committed; it must not rotate the returned link. A normal later request
  // may deliberately rotate it (covered by user-2 above).
  const {prepareManualRecoveryLink} = await import('../src/application/accounts/password-recovery.ts');
  const record=JSON.parse(sqlite.prepare("SELECT value FROM user_preferences WHERE owner='user-3' AND key=?").get(recoveryRequestKey).value);
  const delayed=await prepareManualRecoveryLink('user-3','https://local.example.test',record.lastAttemptedAt-1);
  assert.equal(delayed.status,'busy');
  assert.equal(sqlite.prepare("SELECT token FROM account_tokens WHERE user_id='user-3'").get().token,winningHash);
  assert.equal(manualMailCalls,0,"manual creation never calls the email provider");
} finally {
  globalThis.fetch = fetchBefore;
}
console.log("PASS manual recovery: email configuration gate, explicit confirmation, active target regardless of pending request, rotation without changing password, hashed/one-time/expiring token, protected API and no mail");
