import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { catalog, dictionary, messages, legalCopy } from "../src/shared/i18n/translations.ts";

const languages = ["ar", "en", "de"];
for (const [key, copy] of Object.entries(catalog)) {
  for (const language of languages) {
    assert.ok(copy[language].trim(), `${key}: missing ${language}`);
    const args = (value) => [...value.matchAll(/\{(\d+)\}/g)].map((match) => match[1]).sort();
    assert.deepEqual(args(copy[language]), args(copy.ar), `${key}: ${language} has different parameters`);
  }
  assert.equal(messages[key], copy.ar, `${key}: legacy value changed`);
  assert.equal(dictionary[copy.ar], copy, `${key}: duplicate Arabic source message`);
}
assert.deepEqual(legalCopy.privacySections.map((section) => section.lang), languages);
assert.deepEqual(legalCopy.termsSections.map((section) => section.lang), languages);
for (const section of legalCopy.privacySections) {
  const content = section.items.flat().join(" ");
  for (const token of ["Brevo", "OpenAI", "Cloudflare", "D1", "R2", "Limited Use", "fadi.sle@gmail.com"])
    assert.ok(content.includes(token), `${section.lang}: missing current provider/processing disclosure ${token}`);
  assert.ok(section.items.every(([title, copy]) => title.trim() && copy.trim()));
}
for (const section of legalCopy.termsSections) {
  assert.ok(section.items.length >= 5 && section.items.every(([title, copy]) => title.trim() && copy.trim()));
  assert.ok(section.items.flat().join(" ").includes("fadi.sle@gmail.com"));
}
for (const page of ["app/privacy/page.tsx", "app/delete-account/page.tsx", "src/features/accounts/components/AccountDialog.tsx"]) {
  assert.ok(readFileSync(page, "utf8").includes('href="/terms"'), `${page}: terms page must remain findable`);
}
const termsPage = readFileSync("app/terms/page.tsx", "utf8");
assert.ok(termsPage.includes('href="/privacy"') && termsPage.includes('href="/delete-account"') && termsPage.includes('mailto:fadi.sle@gmail.com'));


function paths(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = join(dir, entry.name);
    return entry.isDirectory() ? paths(file) : /\.tsx?$/.test(file) ? [file] : [];
  });
}
const nonCopy = new Set([
  // Input aliases and punctuation are part of the import format, not UI copy.
  "الاسم", "اسم", "المعرف", "المعرّف", "الأصل", "الاصل", "التمثيل",
  "نوع", "الوصف", "اللون", "الصورة", "العمق", "المستوى", "، ", "مسار", "المسار", "المسار الكامل",
]);
function technicalImportToken(file, text, node) {
  return (file === "src/features/import/import-mapping.ts" && ts.isArrayLiteralExpression(node.parent) && nonCopy.has(text)) ||
    (file === "src/features/import/office.ts" && text === "المعرف") ||
    (file === "src/features/export/export-data.ts" && text === "، ");
}

// Authored install copy has a dedicated catalog shared by metadata and the banner.
const copyCatalogs = new Set(["src/shared/i18n/translations.ts", "src/shared/i18n/install-copy.ts", "src/features/app-management/interface-conditions.ts", "src/features/app-management/interface-desktop-conditions.ts", "src/features/app-management/interface-dialog-conditions.ts"]);
let references = 0;
for (const file of [...paths("app"), ...paths("src")].filter((file) => !copyCatalogs.has(file))) {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  function visit(node) {
    const line = () => `${file}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`;
    if (ts.isStringLiteral(node) || ts.isJsxText(node) || ts.isTemplateLiteralToken(node)) {
      if (/\p{Script=Arabic}/u.test(node.text)) {
        assert.ok(technicalImportToken(file, node.text, node), `${line()}: move authored copy to src/shared/i18n/translations.ts`);
      }
    }
    if (ts.isPropertyAccessExpression(node) && node.expression.getText(source) === "messages") {
      // Only count references to the imported catalog; other code can use a
      // variable named messages for actual user content.
      if (source.statements.some((s) => ts.isImportDeclaration(s) && /translations["']$/.test(s.moduleSpecifier.getText(source)))) {
        assert.ok(Object.hasOwn(catalog, node.name.text), `${line()}: unknown catalog key ${node.name.text}`);
        references++;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
assert.ok(references > 0);
console.log(`PASS translations: ${references} central references; ${Object.keys(catalog).length} complete AR/EN/DE entries`);
