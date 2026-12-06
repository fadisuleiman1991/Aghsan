import { registerHooks } from "node:module";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import assert from "node:assert/strict";
import postcss from "postcss";
import React from "react";
import { act, create } from "react-test-renderer";
registerHooks({
  resolve(s, c, next) {
    if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
      for (const ext of [".tsx", ".ts"]) {
        const u = new URL(s + ext, c.parentURL);
        if (existsSync(fileURLToPath(u)))
          return { url: u.href, shortCircuit: true };
      }
    }
    return next(s, c);
  },
  load(url, c, next) {
    if (
      url.startsWith("file:") &&
      /\.tsx?$/.test(url) &&
      !url.includes("node_modules")
    ) {
      const file = fileURLToPath(url);
      return {
        format: "module",
        source: ts.transpileModule(readFileSync(file, "utf8"), {
          fileName: file,
          compilerOptions: {
            target: ts.ScriptTarget.ESNext,
            module: ts.ModuleKind.ESNext,
            jsx: ts.JsxEmit.ReactJSX,
          },
        }).outputText,
        shortCircuit: true,
      };
    }
    return next(url, c);
  },
});
const { getLocale, locales, localeCss, supportedLanguages, fontStacks } =
  await import("../app/lib/locales.ts");
const { translateText } = await import("../app/lib/i18n.ts");
const { dictionary, messages } = await import("../app/translations.ts");
const { Preferences, usePreferences, translate } =
  await import("../app/preferences.tsx");
for (const lang of supportedLanguages) {
  assert.equal(getLocale(lang), locales[lang]);
  assert(localeCss.includes(`html:lang(${lang})`));
  assert(localeCss.includes(getLocale(lang).fontStack));
  for (const entry of Object.values(dictionary))
    assert.equal(typeof entry[lang === "ar" ? "en" : lang], "string");
}
assert.equal(getLocale("unknown").direction, "rtl");
assert.equal(locales.en.direction, "ltr");
assert.equal(locales.de.direction, "ltr");
assert.notEqual(locales.ar.fontStack, locales.en.fontStack);
assert(localeCss.includes("unicode-range:U+0600-06FF"));
assert(localeCss.includes("unicode-range:U+0000-024F"));
assert(fontStacks.code.includes("Aghsan Arabic"));
assert.equal(
  translateText("تعذّر تنفيذ العملية.", "de"),
  dictionary["تعذّر تنفيذ العملية."].de,
);
assert.equal(translateText("Value {0}", "en", [0]), "Value 0");
assert.equal(translateText("Fallback", "de"), "Fallback");
assert.equal(translateText(messages.invalidEmail, "en"), "Invalid email address.");
assert.equal(translateText(messages.invalidEmail, "de"), "Ungültige E-Mail-Adresse.");
assert.equal(translateText(messages.invalidEmail, "ar"), messages.invalidEmail);
assert.equal(
  translateText(messages.spreadsheetParentMissing + "Node {0}", "en"),
  "Parent not found: Node {0}",
);

for (const file of readdirSync("app/styles").filter((f) =>
  f.endsWith(".css"),
)) {
  postcss.parse(readFileSync("app/styles/" + file, "utf8")).walkDecls((d) => {
    assert(
      !/^(?:left|right|(?:margin|padding|border)-(?:left|right))$/.test(d.prop),
      file + ": physical inline position " + d.prop,
    );
    if (d.prop === "text-align")
      assert(
        !["left", "right"].includes(d.value),
        file + ": physical text alignment",
      );
  });
}
for (const file of readdirSync("app/workspace/components").filter((f) =>
  f.endsWith(".tsx"),
)) {
  const code = readFileSync("app/workspace/components/" + file, "utf8");
  assert(
    !code.includes('dir="auto"'),
    file + ": content-driven block alignment",
  );
  assert(
    !/language\s*===\s*["'](?:en|de|ar)["']/.test(code),
    file + ": per-component language branch",
  );
  assert(
    !/\bt\(\s*["'][^]*?,\s*["'][^]*?,\s*["']/.test(code),
    file + ": local translation triplets",
  );
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const memory = new Map([["aghsan-language", "en"]]);
globalThis.localStorage = {
  getItem: (k) => memory.get(k) || null,
  setItem: (k, v) => memory.set(k, v),
};
globalThis.document = {
  documentElement: { lang: "ar", dir: "rtl", dataset: {} },
  title: "",
};
let preferences;
function Probe() {
  preferences = usePreferences();
  return null;
}
let instance;
await act(async () => {
  instance = create(
    React.createElement(Preferences, null, React.createElement(Probe)),
  );
});
assert.equal(document.documentElement.lang, "en");
assert.equal(document.documentElement.dir, "ltr");
assert.equal(document.title, locales.en.title);
assert.equal(preferences.t(messages.name), dictionary["الاسم"].en);
await act(async () => preferences.setLanguage("de"));
assert.equal(document.documentElement.dir, "ltr");
assert.equal(document.title, locales.de.title);
assert.equal(memory.get("aghsan-language"), "de");
assert.equal(translate(messages.name), dictionary["الاسم"].de);
await act(async () => preferences.setLanguage("ar"));
assert.equal(document.documentElement.dir, "rtl");
assert.equal(preferences.t(messages.name), "الاسم");
assert.equal(document.title, locales.ar.title);
await act(async () => instance.unmount());
delete globalThis.document;
delete globalThis.localStorage;
console.log(
  "PASS locales: centralized messages/config, Arabic/Latin glyph fallback, logical CSS, no component language branches, live EN/DE/AR direction/title/translation switching and persisted preference",
);
