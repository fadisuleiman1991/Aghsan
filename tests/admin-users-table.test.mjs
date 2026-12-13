import { registerHooks } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

registerHooks({
  resolve(s, c, next) {
    if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
      for (const ext of [".tsx", ".ts"]) {
        const url = new URL(s + ext, c.parentURL);
        if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
      }
    }
    return next(s, c);
  },
  load(url, c, next) {
    if (url.startsWith("file:") && /\.tsx?$/.test(url) && !url.includes("node_modules")) {
      const file = fileURLToPath(url);
      const source = ts.transpileModule(readFileSync(file, "utf8"), {
        fileName: file,
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
      }).outputText;
      return { format: "module", source, shortCircuit: true };
    }
    return next(url, c);
  },
});
const { AdminUserCards, AdminUsersTable } = await import("../src/features/accounts/components/AdminUsersDialog.tsx");
const { translateText } = await import("../src/shared/i18n/i18n.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");
const created = Date.UTC(2026, 11, 11);
const example = { id:"member", displayName:"Demo Person", arabicName:"عضو تجريبي", email:"test@example.test",
  role:"user", emailVerified:true, created, suspended:false, protected:false,
  recovery:{requestedAt:created, linkActive:false, needsAttention:true} };
const build = (accounts, language = "ar", emailEnabled = true, busy = false) => renderToStaticMarkup(React.createElement(AdminUsersTable, {
  accounts, language, emailEnabled, busy, onManage: () => assert.fail("render must not mutate"),
  dates:new Intl.DateTimeFormat(language, {dateStyle:"medium", timeZone:"UTC"}),
  translate: message => translateText(message, language),
}));
const html = build([example]);
const headingsOf = source => [...source.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(match=>match[1]);
assert.deepEqual(headingsOf(html), ["الاسم","البريد الإلكتروني","الدور","تاريخ التسجيل","معلومات أخرى","العمليات"]);
assert.deepEqual(headingsOf(build([example],"de")), ["Name","E-Mail-Adresse","Rolle","Registriert am","Weitere Informationen","Aktionen"]);
assert.match(html, /role="region" aria-label="إدارة المستخدمين" tabindex="0"/i);
assert.match(html, /<tbody><tr[^>]*><td class="admin-account-name"><bdi>عضو تجريبي<\/bdi><\/td><td class="admin-account-email"><bdi dir="ltr">test@example\.test/);
assert.match(html, /2026-12-11T00:00:00\.000Z/);
assert.match(html, /البريد مؤكّد[\s\S]*طلب استعادة كلمة المرور قيد الانتظار[\s\S]*إرسال رابط إعادة ضبط كلمة المرور/);
assert.equal((html.match(/<td[ >]/g) || []).length,6);
const manual = build([example], "ar", false);
assert.match(manual, /إنشاء رابط استعادة للمشاركة يدويًا/);
assert.match(manual, /<button[^>]*type="button"[^>]*class="action-button button primary"[^>]*>/);
assert.doesNotMatch(manual, /إرسال رابط إعادة ضبط كلمة المرور/);
const manualLive = build([{...example, recovery:{requestedAt:created,linkActive:true,manual:true,needsAttention:false}}], "ar", false);
assert.match(manualLive, /أُنشئ رابط يدوي صالح ولم يُرسل بالبريد/);
assert.doesNotMatch(manualLive, /<button[^>]*disabled=""[^>]*class="action-button button primary"/);
assert.doesNotMatch(build([{...example, recovery:{requestedAt:created,linkActive:true,needsAttention:false}}]), /<button[^>]*disabled=""[^>]*class="action-button button primary"/);
assert.match(html, /<tr data-recovery-pending="true"/);
assert.doesNotMatch(manualLive, /data-recovery-pending/);
assert.match(build([{...example,recovery:undefined}],"ar",false), /إنشاء رابط استعادة للمشاركة يدويًا/);
assert.doesNotMatch(build([{...example,recovery:undefined}],"ar",false), /data-recovery-pending/);
assert.match(build([{...example, suspended:true}]), /إعادة تفعيل الحساب/);
assert.doesNotMatch(build([{...example, suspended:true}]), /إنهاء الجلسات|إيقاف الحساب/);
const protectedHtml = build([{...example,protected:true,role:"admin"}]);
assert.equal((protectedHtml.match(/<td[ >]/g) || []).length,6);
assert(!protectedHtml.includes("<button"));
assert(protectedHtml.includes(messages.adminUserProtected));
assert.doesNotMatch(html, /<input/);
const css = readFileSync(new URL("../src/features/accounts/styles/admin-users.css", import.meta.url), "utf8");
assert.match(css, /\.admin-accounts-table-scroll\s*\{[^}]*max-inline-size:\s*100%[^}]*overflow-x:\s*auto/);
console.log("PASS semantic user-management table: localized headers and cells, accessible narrow-screen region, protected actions and recovery guards");


const cards = (accounts, emailEnabled = false, language = "ar") => renderToStaticMarkup(React.createElement(AdminUserCards, {
  accounts, language, emailEnabled, busy: false, onManage: () => assert.fail("render must not mutate"),
  dates: new Intl.DateTimeFormat(language, {dateStyle:"medium", timeZone:"UTC"}),
  translate: message => translateText(message, language),
}));
const compact = cards([example]);
assert.doesNotMatch(compact, /<table|<th[ >]/);
assert.match(compact, /<ul[^>]+role="list"[^>]+aria-label="إدارة المستخدمين"/);
assert.match(compact, /عضو تجريبي[\s\S]*test@example\.test[\s\S]*تاريخ التسجيل/);
assert.match(compact, /البريد مؤكّد[\s\S]*إنشاء رابط استعادة للمشاركة يدويًا/);
assert.doesNotMatch(cards([{...example,protected:true,role:"admin"}]), /<button/);
assert.match(cards([{...example,suspended:true}]), /إعادة تفعيل الحساب/);
assert.doesNotMatch(cards([{...example,suspended:true}]), /إنهاء الجلسات|إيقاف الحساب/);
assert.match(cards([example],true,"de"), /Demo Person[\s\S]*Registriert am[\s\S]*Link zum Zurücksetzen des Passworts senden/);
console.log("PASS compact accounts cards: no horizontal table, bilingual profile, and same protected/recovery actions");
