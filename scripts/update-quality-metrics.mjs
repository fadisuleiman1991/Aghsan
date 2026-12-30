// The published test count is measured by the test runner, not estimated from source.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { discoverTests } from "./generate-test-tree.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const manifestPath = "docs/user-guide/verified-quality.json";
const version = read("src/shared/app-release.ts").match(/appVersion = "(\d+\.\d+\.\d+)"/)?.[1];
if (!version) throw Error("Cannot determine release version");
const files = discoverTests();
const fingerprint = createHash("sha256");
for (const file of files) fingerprint.update(file.path + "\0" + read(file.path) + "\0");
const testFingerprint = fingerprint.digest("hex");
const summary = (s, key) => {
  const match = s.match(new RegExp("^ℹ " + key + "\\s+(\\d+)\\s*$", "m"));
  if (!match) throw Error("Missing test summary: " + key);
  return Number(match[1]);
};

export function updateQualityMetrics() {
  let snapshot;
  try { snapshot = JSON.parse(read(manifestPath)); } catch {}
  if (!snapshot || snapshot.version !== version || snapshot.testFingerprint !== testFingerprint || snapshot.testFiles !== files.length || !Number.isInteger(snapshot.tests) || snapshot.tests < 1) {
    // The source endpoint test checks its generated archive against current source.
    const generated = spawnSync(process.execPath, ["scripts/generate-code-tree.mjs"], {cwd:root,stdio:"inherit"});
    if(generated.error) throw generated.error;
    if(generated.status!==0) throw Error("Source archive generation failed");
    const run = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=spec", ...files.map(f=>f.path)], {
      cwd:root, encoding:"utf8", maxBuffer:32*1024*1024,
      env:{...process.env, FORCE_COLOR:"0"},
    });
    if (run.error) throw run.error;
    if (run.status !== 0) {
      process.stderr.write((run.stdout||"") + (run.stderr||""));
      throw Error("Full test verification failed; quality metrics were not updated");
    }
    const tests = summary(run.stdout,"tests");
    if (tests < 1 || summary(run.stdout,"pass") !== tests || summary(run.stdout,"fail") !== 0) {
      throw Error("Only a complete passing run may update the published quality metrics");
    }
    snapshot = { version, testFingerprint, tests, testFiles:files.length, reviewedAt:new Date().toISOString() };
  }
  const {tests,testFiles,reviewedAt}=snapshot;
  const date = new Date(reviewedAt);
  const localDate = (locale) => new Intl.DateTimeFormat(locale,{dateStyle:"long",timeZone:"Europe/Berlin"}).format(date);
  const audit = {
    ar:`في مراجعة ${localDate("ar-u-nu-arab")} للإصدار ${version} اجتاز ${tests} من ${tests} اختباراً آلياً موزعة على ${testFiles} ملف اختبار، تشمل منطق البيانات والواجهة والخدمات والصلاحيات والاستيراد والتصدير والنسخ الاحتياطي.`,
    en:`In the ${localDate("en-US")} verification of version ${version}, all ${tests} automated tests passed across ${testFiles} test files, covering data logic, UI, APIs, permissions, import/export and backups.`,
    de:`Bei der Prüfung von Version ${version} am ${localDate("de-DE")} bestanden alle ${tests} automatisierten Tests in ${testFiles} Testdateien, darunter Datenlogik, Oberfläche, APIs, Berechtigungen, Import/Export und Sicherungen.`,
  };
  const path = "src/shared/i18n/translations.ts";
  const original = read(path);
  const replacement = /^  aboutQualityAudit: .*,$/m;
  if (!replacement.test(original)) throw Error("Quality metrics translation missing");
  const compactAudit = {
    ar: `${tests} اختباراً آلياً ناجحاً من أصل ${tests}، موزعة على ${testFiles} ملف اختبار.`,
    en: `${tests} automated tests passed out of ${tests}, across ${testFiles} test files.`,
    de: `${tests} von ${tests} automatisierten Tests bestanden, verteilt auf ${testFiles} Testdateien.`,
  };
  const revised = original.replace(replacement, "  aboutQualityAudit: "+JSON.stringify(compactAudit)+",");
  let changed = revised !== original;
  if (changed) writeFileSync(join(root,path),revised);
  for(const [language, sentence] of Object.entries(audit)) {
    const md = `docs/user-guide/Aghsan-User-Guide-${language.toUpperCase()}.md`;
    const content = read(md);
    const pattern = {ar:/^- في مراجعة .*اختبار.*$/m,en:/^- In the .*verification of version .*automated tests.*$/m,de:/^- Bei der Prüfung von Version .*automatisierten Tests.*$/m}[language];
    if (!pattern.test(content)) throw Error("Quality metrics guide section missing: "+md);
    const updated = content.replace(pattern, "- "+sentence);
    if(updated!==content) {
      writeFileSync(join(root,md),updated);
      changed=true;
    }
  }
  const data = JSON.stringify(snapshot,null,2)+"\n";
  const manifestChanged = !existsSync(join(root,manifestPath)) || read(manifestPath)!==data;
  if(changed || manifestChanged) {
    const rendered = spawnSync("python",["scripts/render-user-guides.py"],{cwd:root,stdio:"inherit"});
    if(rendered.error) throw rendered.error;
    if(rendered.status!==0) throw Error("PDF rendering failed; release blocked");
    writeFileSync(join(root,manifestPath),data);
  }
  console.log(`Verified quality: ${tests}/${tests} tests, ${testFiles} files, version ${version}`);
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) updateQualityMetrics();
