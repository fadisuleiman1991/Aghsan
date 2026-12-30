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
// Unrelated route fixtures represent users who have already accepted the current conduct terms.
const {termsVersion:fixtureTermsVersion}=await import("../src/shared/accounts/moderation.ts");
sqlite.exec(`CREATE TRIGGER test_fixture_accept_terms AFTER INSERT ON users BEGIN INSERT OR IGNORE INTO accepted_terms(user_id,version,accepted_at) VALUES (NEW.id,'${fixtureTermsVersion}',0); END`);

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
assert.equal((await q(ava,"bo")).data.people[0].id,"bo");
assert.equal((await q(ava,"bõ")).data.people[0].id,"bo");
assert.equal((await q(cec,"apf")).data.people[0].id,"ava");
put.run("bo","account:displayProfile",JSON.stringify({primaryName:"Ação",arabicName:"أَمَل",followLanguage:true}),2);
for(const query of ["acao","امل","إمل"])assert.equal((await q(ava,query)).data.people[0].id,"bo",query);
assert.equal((await q(ava,"acao")).data.people[0].displayName,"Ação");
put.run("bo","account:displayProfile",JSON.stringify({primaryName:"Bö Example",arabicName:"تجريبي",followLanguage:true}),3);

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
assert.equal((await preferences.POST(request(ava,"",{owner:"ava",action:"reset",selection:(await import("../src/shared/preferences/reset-preferences.ts")).preferenceResetItems}))).status,200);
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

// A private handle is distinct from the existing display name and login email;
// reject reserved names/confusables, prevent concurrent duplicate claims, and
// preserve all profile fields when an attempted claim conflicts.
const claim=(cookie,owner,name,primaryName="Identical Real Name",lang="en")=>call(cookie,"lang="+lang,{action:"profile",owner,profile:{primaryName,arabicName:"",followLanguage:false},username:name});
assert.equal((await claim(ava,"bo","someone_else")).status,409);
assert.equal((await claim(restricted,"must-change","valid_handle")).status,401);
assert.equal((await claim(ava,"ava"," ADMIN ")).status,409);
assert.equal((await claim(ava,"ava","system_agent")).status,409);
assert.equal((await claim(ava,"ava","ａｄｍｉｎ")).status,400);
assert.equal((await claim(ava,"ava","xy")).status,400);
assert.equal((await claim(ava,"ava","a.b")).status,400);
assert.equal((await claim(ava,"ava"," FaDi_123 ")).status,200);
assert.equal((await call(ava)).data.username,"fadi_123");
const originalBo=sqlite.prepare("SELECT value FROM user_preferences WHERE owner='bo' AND key='account:displayProfile'").get().value;
const collision=await claim(bo,"bo","FADI_123","Must not replace","de");
assert.equal(collision.status,409);assert.equal(collision.data.error,"Dieser Benutzername ist nicht verfügbar.");
assert.equal(sqlite.prepare("SELECT value FROM user_preferences WHERE owner='bo' AND key='account:displayProfile'").get().value,originalBo);
assert.equal((await claim(bo,"bo","another_handle")).status,200);
assert.equal(JSON.parse(sqlite.prepare("SELECT value FROM user_preferences WHERE owner='bo' AND key='account:displayProfile'").get().value).primaryName,"Identical Real Name");
assert.equal(sqlite.prepare("SELECT email FROM users WHERE id='ava'").get().email,"ava@private.example.test");
assert.equal((await call(bo)).data.username,"another_handle");
const publicPeople=await q(cec,"Identical Real Name");assert.equal(publicPeople.data.people.length,2);
assert.equal(JSON.stringify(publicPeople.data).includes("fadi_123"),false);
assert.equal(JSON.stringify(publicPeople.data).includes("another_handle"),false);
assert.equal((await q(cec,"fadi_123")).data.people.length,0);
const raced=await Promise.all([claim(ava,"ava","Racing_Handle"),claim(bo,"bo","racing_handle")]);
assert.deepEqual(raced.map(r=>r.status).sort(),[200,409]);
assert.equal(sqlite.prepare("SELECT count(*) n FROM users WHERE username='racing_handle'").get().n,1);
assert.throws(()=>sqlite.prepare("UPDATE users SET username='admin' WHERE id='cec'").run(),/reserved username/);
assert.throws(()=>sqlite.prepare("UPDATE users SET username='UPPER' WHERE id='cec'").run(),/reserved username/);
assert.equal((await claim(ava,"ava"," ")).status,200);
assert.equal((await call(ava)).data.username,undefined);
assert.equal(sqlite.prepare("SELECT username FROM users WHERE id='ava'").get().username,null);
assert.ok((await call(bo)).data.username);
console.log("PASS community: private opt-in photos and directory, name-only German search, mutual request and two-way messages, no unrelated access, suspension and preference isolation");

// Release-safety exercises have deliberately *not* accepted terms by fixture.
const moderation=await import("../app/api/moderation/route.ts");
const treesRoute=await import("../app/api/trees/route.ts");
const workspaceRoute=await import("../app/api/workspace/route.ts");
const mediaRoute=await import("../app/api/media/route.ts");
for(const [id,role] of [["safety-a","user"],["safety-b","user"],["safety-private","user"],["safety-admin","admin"]]){
  seed.run(id,id+"@private.example.test","salt","hash",role,0,1,1);
  sqlite.prepare("DELETE FROM accepted_terms WHERE user_id=?").run(id);
  put.run(id,"account:displayProfile",JSON.stringify({primaryName:id,arabicName:"",followLanguage:false}),1);
}
const [sa,sb,sp,sm]=await Promise.all(["safety-a","safety-b","safety-private","safety-admin"].map(async id=>(await session(id)).split(";")[0]));
function general(cookie,route,body,params="",method=body===undefined?"GET":"POST",origin=base){
  return new Request(base+route+(params?"?"+params:""),{method,headers:{Origin:origin,Cookie:cookie,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
}
async function moderate(cookie,body,query=""){
 const r=await moderation[body===undefined?"GET":"POST"](general(cookie,"/api/moderation",body,query));return {status:r.status,data:await r.json()};
}
const agree=cookie=>moderate(cookie,{action:"acceptTerms",version:fixtureTermsVersion,confirm:true});
assert.equal((await moderate(sa,undefined)).data.accepted,false);
assert.equal((await moderate(sa,{action:"acceptTerms",version:"old-version",confirm:true})).status,400);
assert.equal((await moderate(sa,{action:"acceptTerms",version:fixtureTermsVersion,confirm:false})).status,400);
assert.equal((await moderate(sa,{action:"acceptTerms",version:fixtureTermsVersion,confirm:true,owner:"safety-b"})).status,400);
assert.equal((await visible(sa)).status,428);
assert.equal((await treesRoute.POST(general(sa,"/api/trees",{name:"New test tree",type:"content",nodes:[]}))).status,428);
assert.equal((await mediaRoute.POST(general(sa,"/api/media",{}))).status,428);
// Guests and signed-in people can still read older public data without accepting.
sqlite.exec("INSERT INTO trees(id,owner,name,type,data,visibility,updated) VALUES ('safety-public','safety-b','Public report target','content','[]','public',1),('safety-private-tree','safety-private','Must not be leaked','content','[]','private',1)");
const readTree=(cookie,id)=>treesRoute.GET(general(cookie,"/api/trees",undefined,"id="+id));
const library=async cookie=>(await (await workspaceRoute.GET(general(cookie,"/api/workspace",undefined))).json()).trees;
assert.equal((await readTree(sa,"safety-public")).status,200);
assert.equal((await readTree("","safety-public")).status,200);
assert.equal((await readTree(sa,"safety-private-tree")).status,404);
assert.equal((await moderate(sa,{action:"report",kind:"tree",target:"safety-private-tree",reason:"abuse"})).status,404);
assert.equal((await moderate(sa,{action:"report",kind:"user",target:"safety-private",reason:"abuse"})).status,404);
assert.equal((await moderate(sa,{action:"report",kind:"tree",target:"safety-public",reason:"privacy",content:"do not collect"})).status,400);
assert.equal((await moderate(sa,{action:"report",kind:"tree",target:"safety-public",reason:"privacy"})).status,200,"reporting doesn't require agreeing to terms");
assert.equal((await moderate(sa,{action:"report",kind:"tree",target:"safety-public",reason:"privacy"})).status,200,"repeat report idempotent");
assert.equal((await moderate(sa,{action:"report",kind:"user",target:"safety-b",reason:"harassment"})).status,200);
assert.equal((await moderate(sa,undefined,"review=1")).status,403);
const moderator=await moderate(sm,undefined,"review=1");assert.equal(moderator.status,200);assert.equal(moderator.data.reports.length,2);
assert.doesNotMatch(JSON.stringify(moderator.data),/safety-a|private\.example|Must not be leaked|do not collect/);
const report=moderator.data.reports.find(r=>r.kind==="tree");
assert.equal(report.publicTitle,"Public report target");
assert.equal((await moderate(sa,{action:"review",report:report.id,status:"reviewed"})).status,403);
assert.equal((await moderate(sm,{action:"review",report:report.id,status:"reviewed"})).status,200);
assert.equal((await agree(sa)).status,200);assert.equal((await moderate(sa,undefined)).data.accepted,true);
assert.equal((await agree(sa)).status,200);assert.equal(sqlite.prepare("SELECT count(*) n FROM accepted_terms WHERE user_id='safety-a'").get().n,1);
assert.equal((await agree(sb)).status,200);
assert.equal((await treesRoute.POST(general(sa,"/api/trees",{name:"New test tree",type:"content",nodes:[]}))).status,201);
assert.equal((await visible(sa)).status,200);assert.equal((await visible(sb)).status,200);
assert.equal((await contact(sa,"request","safety-b")).status,200);
assert.equal((await contact(sb,"accept","safety-a")).status,200);
assert.equal((await contact(sb,"message","safety-a","existing message")).status,200);
assert.equal((await moderate(sa,{action:"block",target:"safety-private"})).status,404);
assert.equal((await moderate(sa,{action:"block",target:"safety-b"})).status,200);
assert.equal((await moderate(sb,undefined)).data.blocks.length,0,"recipient cannot see who blocked them");
assert.equal((await moderate(sa,undefined)).data.blocks[0].id,"safety-b");
assert.equal((await readTree(sa,"safety-public")).status,404);
assert.ok(!(await library(sa)).some(t=>t.id==="safety-public"));
assert.equal((await readTree(sp,"safety-public")).status,200,"unrelated viewers unaffected");
assert.equal((await call(sa,"peer=safety-b")).status,404);assert.equal((await call(sb,"peer=safety-a")).status,404);
assert.deepEqual((await call(sa,"inbox=1")).data.contacts,[]);assert.deepEqual((await call(sb,"inbox=1")).data.contacts,[]);
assert.equal((await contact(sa,"message","safety-b","blocked")).status,404);assert.equal((await contact(sb,"message","safety-a","blocked")).status,404);
assert.deepEqual((await q(sa,"safety-b")).data.people,[]);
assert.equal((await moderate(sb,{action:"unblock",target:"safety-a"})).status,200);
assert.equal((await readTree(sa,"safety-public")).status,404,"only original blocker can unblock");
assert.equal((await moderate(sa,{action:"unblock",target:"safety-b"})).status,200);
assert.equal((await readTree(sa,"safety-public")).status,200);
assert.equal((await call(sa,"peer=safety-b")).data.messages.length,1,"blocking preserved existing data");
console.log("PASS moderation: explicit versioned terms, safe reports and admin review, private relationship block/unblock and public-content masking");
