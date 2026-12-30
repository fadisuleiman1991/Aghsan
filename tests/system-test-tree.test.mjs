import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";

registerHooks({ resolve(s, c, next) {
  if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
    const file = new URL(s + ".ts", c.parentURL);
    if (existsSync(fileURLToPath(file))) return { url: file.href, shortCircuit: true };
  }
  return next(s, c);
} });
const { makeSystemTree } = await import("../src/features/app-management/system-tree-model.ts");
const { catalog, dictionary } = await import("../src/shared/i18n/translations.ts");
const { defaultManagementConfig } = await import("../src/shared/preferences/management-config.ts");
const { knownSystemCodePath } = await import("../src/features/app-management/system-code-catalog.ts");
const { systemSourcePath } = await import("../src/features/app-management/system-source-ref.ts");
const { discoverTests, generateCatalog } = await import("../scripts/generate-test-tree.mjs");
const inventory = JSON.parse(readFileSync(new URL("../src/features/app-management/generated-test-tree.json", import.meta.url), "utf8"));

test("test catalog matches every actual test file and declared case", () => {
  assert.deepEqual(inventory, generateCatalog());
  const suites = inventory.flatMap(domain => domain.suites);
  const discovered = discoverTests();
  assert.equal(suites.length, discovered.length);
  for (const file of discovered) {
    const suite = suites.find(item => item.path === file.path);
    assert.ok(suite, file.path);
    assert.deepEqual(suite.tests.map(item => item.title?.en ?? null), file.names.length ? file.names : [null]);
  }
});

test("test tree contains localized functional groups, suites and individual cases", () => {
  let ids;
  for (const locale of ["ar", "en", "de"]) {
    const t = (message, ...args) => (dictionary[message]?.[locale] ?? message).replace(/\{(\d+)\}/g, (_, i) => args[i] ?? "");
    const { tree } = makeSystemTree("tests", t, defaultManagementConfig(), {}, false, "desktop", locale);
    assert.equal(tree.name, catalog.manageTests[locale]);
    const currentIds = tree.nodes.map(node => node.id);
    assert.equal(new Set(currentIds).size, currentIds.length);
    if (ids) assert.deepEqual(currentIds, ids);
    ids = currentIds;
    for (const domain of inventory) {
      assert.equal(tree.nodes.find(node => node.id === "test-group-" + domain.id)?.name, domain.title[locale]);
      for (const suite of domain.suites) {
        const node = tree.nodes.find(node => node.id === suite.id);
        assert.equal(node?.name, suite.title[locale]);
        for (const item of suite.tests) assert.equal(tree.nodes.find(node => node.id === item.id)?.name, item.title?.[locale] ?? catalog.systemTestLegacy[locale]);
      }
    }
  }
});

test("test tree is read-only and reuses the guarded source browser", async () => {
  const ordinary = makeSystemTree("tests", s => s, defaultManagementConfig());
  const admin = makeSystemTree("tests", s => s, defaultManagementConfig(), {}, true);
  assert.equal(ordinary.tree.id, "system-tests");
  assert.ok(ordinary.tree.nodes.every(node => !node.image));
  assert.ok([...admin.entries.values()].every(entry => !entry.binding));
  assert.ok(admin.tree.propertyDefinitions.every(property => property.readOnly));
  for (const node of admin.tree.nodes) {
    const path = admin.entries.get(node.id).path;
    if (path) {
      assert.ok(knownSystemCodePath(path));
      assert.equal(systemSourcePath(node.image), path);
    } else assert.equal(node.image, "");
  }
  const { visibleSystemTreeOptions } = await import("../src/features/app-management/system-tree-options.ts");
  const testsOption = visibleSystemTreeOptions(false).find(option => option.id === "tests");
  assert.equal(testsOption?.label, catalog.manageTests.ar);
  assert.equal(testsOption?.section, "technical");
  const workspace = readFileSync(new URL("../src/features/app-management/SystemTreeWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const editLayout = kind === "interface" \|\| kind === "operations"/);
});
