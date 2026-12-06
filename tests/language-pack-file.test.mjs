import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
registerHooks({ resolve(s, c, next) {
  if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
    const u = new URL(s + ".ts", c.parentURL);
    if (existsSync(fileURLToPath(u))) return { url: u.href, shortCircuit: true };
  }
  return next(s, c);
}});
const { languagePackTemplate, readLanguagePackFile } = await import("../src/features/preferences/language-pack-file.ts");
const { languagePackLimits } = await import("../src/features/preferences/language-packs.ts");
const { catalog, messages } = await import("../src/shared/i18n/translations.ts");
const asFile = (data) => new File([JSON.stringify(data)], "language.json", { type: "application/json" });

test("downloadable template covers the catalog and imports without editing", async () => {
  const template = languagePackTemplate();
  const result = await readLanguagePackFile(asFile(template));
  assert.equal(result.code, template.code);
  assert.equal(result.direction, template.direction);
  assert.deepEqual(Object.keys(result.messages).sort(), Object.keys(catalog).sort());
  assert.equal(result.messages.workspace, catalog.workspace.en);
  assert.equal(Object.keys(result.data).length, 0);
});

test("supports UTF-8 BOM, normalized locale tags, and optional translations for original data", async () => {
  const candidate = { code: "fr-ca", name: "Français canadien", direction: "ltr",
    messages: { workspace: "Espace de travail" }, data: { "My old tree": "Mon ancien arbre" } };
  const file = new File(["\uFEFF" + JSON.stringify(candidate)], "fr-ca.json");
  const parsed = await readLanguagePackFile(file);
  assert.equal(parsed.code, "fr-CA");
  assert.equal(parsed.messages.workspace, "Espace de travail");
  assert.equal(parsed.data["My old tree"], "Mon ancien arbre");
});

test("rejects malformed, oversized, unrecognized or built-in pack files", async () => {
  await assert.rejects(readLanguagePackFile(new Blob(["{bad"])), { message: messages.languagePackFileInvalid });
  await assert.rejects(readLanguagePackFile(new Blob(["z".repeat(languagePackLimits.bytes + 1)])), {
    message: messages.languagePackFileLarge,
  });
  const template = languagePackTemplate();
  for (const bad of [{ ...template, code: "EN" }, { ...template, direction: "auto" },
    { ...template, messages: { wrongKey: "Translation" } },
    { ...template, messages: { workspace: "{0}" } }]) {
    await assert.rejects(readLanguagePackFile(asFile(bad)), { message: messages.languagePackInvalid });
  }
});
