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

const community = await import("../app/api/community/route.ts");
const preferences = await import("../app/api/preferences/route.ts");
const { session } = await import("../src/infrastructure/cloudflare/server.ts");
const { suspensionKey } = await import("../src/infrastructure/cloudflare/account-access.ts");
const { communityContactPrefix, communityPhotoKey, communityVisibilityKey } = await import("../src/infrastructure/cloudflare/community-settings.ts");
const seed = sqlite.prepare("INSERT INTO users (id,email,salt,hash,role,must_change,created,email_verified) VALUES (?,?,?,?,?,?,?,?)");
const put = sqlite.prepare("INSERT INTO user_preferences (owner,key,value,updated) VALUES (?,?,?,?) ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value");
for (const id of ["ava", "bo", "cec", "no-name", "must-change"])
  seed.run(id, id + "@private.example.test", "salt", "hash", "user", Number(id === "must-change"), 1, 0);
for (const [id,name] of [["ava","Anna Äpfel"],["bo","Bö Example"],["cec","Cec Hidden"],["must-change","Restricted Account"]])
  put.run(id,"account:displayProfile",JSON.stringify({primaryName:name,arabicName:"تجريبي",followLanguage:true}),1);
const [ava,bo,cec,unnamed,restricted] = await Promise.all(["ava","bo","cec","no-name","must-change"]
  .map(async id => (await session(id)).split(";")[0]));
const base = "https://local.example.test";
function request(cookie, params="", body, origin=base) {
  return new Request(base + "/api/community" + (params ? "?" + params : ""), {
    method: body === undefined ? "GET" : "POST", headers:{ Origin:origin, Cookie:cookie, "Content-Type":"application/json" },
    body:body === undefined ? undefined : JSON.stringify(body),
  });
}
async function call(cookie, params="", body) {
  const response = await community[body === undefined ? "GET" : "POST"](request(cookie, params, body));
  return { status:response.status, data:await response.json(), cache:response.headers.get("Cache-Control") };
}
const q = (cookie, name) => call(cookie, "q=" + encodeURIComponent(name));
const visible = (cookie, enabled = true) => call(cookie, "", { action:"visibility", enabled });
const contact = (cookie, action, peer, text) => call(cookie, "", {action, peer, ...(text !== undefined ? {text} : {})});
assert.equal((await q("", "Example")).status,401);
assert.equal((await q(restricted, "Example")).status,401);
assert.equal((await visible(restricted)).status,401);
assert.equal((await visible(unnamed)).status,400);
assert.deepEqual((await call(bo)).data,{visible:false,photo:false});
assert.deepEqual((await q(ava,"Bö")).data,{people:[]});
assert.deepEqual((await q(ava,"a")).data,{people:[]});
assert.equal((await contact(ava, "request", "bo")).status,404);
assert.equal((await community.POST(request(ava,"", {action:"visibility",enabled:true}, "https://outside.test"))).status,400);
assert.equal((await visible(bo)).status,200);
assert.equal((await visible(ava)).status,200);
const found = await q(ava,"BÖ");
assert.deepEqual(found.data,{people:[{id:"bo",displayName:"Bö Example",arabicName:"تجريبي",photo:false}]});
assert.match(found.cache,/no-store/);
assert.equal((await q(cec,"äPf")).data.people[0].id,"ava");
assert(!JSON.stringify(found.data).includes("@private.example.test"));
assert.deepEqual((await q(cec,"@private.example.test")).data,{people:[]});
assert.equal((await contact(cec,"request","bo")).status,404,"private user must opt in to contact");
assert.equal((await contact(ava,"request","cec")).status,404,"hidden target cannot be reached");

const photo = readFileSync(new URL("./fixtures/avatar-test.jpg", import.meta.url)).toString("base64");
assert.equal((await call(bo,"",{action:"photo",base64:"not-an-image"})).status,400);
assert.equal((await call(bo,"",{action:"photo",base64:photo})).status,200);
assert.equal((await q(ava,"Bö")).data.people[0].photo,true);
const publicPortrait = await community.GET(request(ava,"photo=bo"));
assert.equal(publicPortrait.status,200);
assert.equal(publicPortrait.headers.get("Content-Type"),"image/jpeg");
assert.equal(publicPortrait.headers.get("X-Content-Type-Options"),"nosniff");
assert.match(publicPortrait.headers.get("Cache-Control"),/private, no-store/);
assert.equal((await community.GET(request("","photo=bo"))).status,401);

assert.equal((await contact(ava,"request","bo")).status,200);
assert.equal((await contact(ava,"accept","bo")).status,403,"initiator may not accept own request");
assert.equal((await contact(cec,"accept","bo")).status,404);
assert.equal((await contact(ava,"message","bo","before permission")).status,403);
assert.deepEqual((await call(bo,"inbox=1")).data.contacts.map(({id,state,outgoing})=>[id,state,outgoing]),[["ava","pending",false]]);
assert.deepEqual((await call(ava,"inbox=1")).data.contacts.map(({id,state,outgoing})=>[id,state,outgoing]),[["bo","pending",true]]);
assert.deepEqual((await call(cec,"inbox=1")).data,{contacts:[]});
assert.equal((await contact(bo,"accept","ava")).status,200);
assert.equal((await contact(ava,"message","bo","plain <script> text")).status,200);
assert.equal((await contact(bo,"message","ava","reply")).status,200);
assert.equal((await contact(bo,"message","ava"," ".repeat(1201))).status,400);
assert.deepEqual((await call(bo,"peer=ava")).data.messages.map(({text,mine})=>[text,mine]),[["plain <script> text",false],["reply",true]]);
assert.equal((await call(cec,"peer=bo")).status,404);
const prefsRead = await preferences.GET(request(ava));
assert(!JSON.stringify(await prefsRead.json()).includes(communityContactPrefix));
assert.equal((await preferences.POST(request(ava,"",{owner:"ava",key:communityVisibilityKey,value:false}))).status,400);
assert.equal((await preferences.POST(request(ava,"",{owner:"ava",action:"reset"}))).status,200);
assert.equal((await call(ava,"peer=bo")).data.messages.length,2);
assert.equal((await call(ava)).data.visible,true);
assert.equal((await visible(bo,false)).status,200);
assert.deepEqual((await q(ava,"Bö")).data,{people:[]});
assert.equal((await community.GET(request(ava,"photo=bo"))).status,404);
assert.equal((await community.GET(request(bo,"photo=bo"))).status,200);
assert.equal((await call(ava,"peer=bo")).data.messages.length,2,"existing mutually accepted conversation remains available");
assert.equal((await call(bo,"",{action:"photo",base64:null})).status,200);
assert.equal(sqlite.prepare("SELECT value FROM user_preferences WHERE owner='bo' AND key=?").get(communityPhotoKey),undefined);
put.run("bo", suspensionKey,"true",1);
assert.equal((await community.GET(request(bo))).status,401);
assert.equal((await call(ava,"peer=bo")).status,404);
assert.equal((await contact(ava,"message","bo","suspended")).status,404);
sqlite.prepare("DELETE FROM user_preferences WHERE owner='bo' AND key=?").run(suspensionKey);
assert.equal((await contact(bo,"close","ava")).status,200);
assert.equal((await call(ava,"peer=bo")).status,404);
assert.equal((await call(bo,"inbox=1")).data.contacts.length,0);
assert.deepEqual(JSON.parse(sqlite.prepare("SELECT value FROM user_preferences WHERE owner='ava' AND key=?").get(communityContactPrefix + "bo").value).messages,[]);
assert.equal((await visible(bo)).status,200);
assert.equal((await contact(ava,"request","bo")).status,409,"ended contact blocks repeat requests");
// Save display name, image, and discoverability together for a previously unnamed account.
const profile = { primaryName: "Unique Legacy Name", arabicName: "", followLanguage: false };
const saveProfile = (cookie, values = {}) => call(cookie, "", {
  action: "profile", owner: "no-name", profile, enabled: true, base64: photo, ...values,
});
assert.equal((await saveProfile("", {})).status, 401);
assert.equal((await saveProfile(restricted)).status, 401);
assert.equal((await saveProfile(unnamed, { owner: "ava" })).status, 409);
assert.equal((await saveProfile(unnamed, { base64: "invalid" })).status, 400);
assert.deepEqual((await call(unnamed)).data, {visible:false,photo:false});
assert.equal(sqlite.prepare("SELECT value FROM user_preferences WHERE owner=? AND key=?").get("no-name", "account:displayProfile"), undefined);
assert.equal((await saveProfile(unnamed)).status, 200);
assert.deepEqual((await q(ava, "Unique Legacy")).data.people.map(({id, photo}) => ({id, photo})), [{id:"no-name",photo:true}]);
assert.equal((await saveProfile(unnamed, { enabled: false, base64: null })).status, 200);
assert.deepEqual((await q(ava, "Unique Legacy")).data.people, []);
assert.deepEqual((await call(unnamed)).data, {visible:false,photo:false});
console.log("PASS community: private opt-in photos and directory, name-only German search, mutual request and two-way messages, no unrelated access, suspension and preference isolation");
