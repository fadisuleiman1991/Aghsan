import { catalog, messages as m } from "../../shared/i18n/translations";
import type { Translate } from "../../workspace/contracts";
import type { SystemTreeBuilder } from "./system-tree-builder";
import { knownSystemCodePath } from "./system-code-catalog";
import testCatalog from "./generated-test-tree.json" with { type: "json" };

type Language = "ar" | "de" | "en";
function languageOf(t: Translate, language?: string): Language {
  if (language === "ar" || language === "en" || language === "de") return language;
  const title = t(m.manageTests);
  return title === catalog.manageTests.de ? "de" : title === catalog.manageTests.en ? "en" : "ar";
}

export function buildTestTree({ category, put }: SystemTreeBuilder, t: Translate, displayLanguage?: string) {
  const language = languageOf(t, displayLanguage);
  const root = category("test-catalog", null, m.manageTests, m.systemTestCatalog, "ListChecks");
  for (const domain of testCatalog) {
    const group = put("test-group-" + domain.id, root, true, domain.title[language], "", "Folder");
    for (const suite of domain.suites) {
      // The inventory is complete even if the source browser independently excludes a file.
      const options = knownSystemCodePath(suite.path) ? { path: suite.path } : {};
      const parent = put(suite.id, group, true, suite.title[language], t(m.systemTestSuite, suite.path), "FileCode2", options);
      for (const test of suite.tests) {
        const name = test.title ? test.title[language] : t(m.systemTestLegacy);
        const description = test.title ? t(m.systemTestCase, test.title.en) : t(m.systemTestSuite, suite.path);
        put(test.id, parent, false, name, description, "ListChecks", options);
      }
    }
  }
}
