import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const json = path => JSON.parse(readFileSync(join(root, path), "utf8"));
const stableId = (prefix, value) => prefix + createHash("sha256").update(value).digest("hex").slice(0, 20);
const localized = (ar, de, en) => ({ ar, de, en });

export function discoverTests() {
  const directory = join(root, "tests");
  return readdirSync(directory).filter(name => name.endsWith(".test.mjs")).sort().map(name => {
    const path = "tests/" + name;
    const source = ts.createSourceFile(path, readFileSync(join(root, path), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const aliases = new Set();
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || statement.moduleSpecifier.text !== "node:test") continue;
      const clause = statement.importClause;
      if (clause?.name) aliases.add(clause.name.text);
      if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings))
        for (const specifier of clause.namedBindings.elements)
          if (["test", "it"].includes((specifier.propertyName ?? specifier.name).text)) aliases.add(specifier.name.text);
    }
    const names = [];
    function visit(node) {
      if (ts.isCallExpression(node)) {
        const expression = node.expression;
        const identifier = ts.isIdentifier(expression) ? expression : ts.isPropertyAccessExpression(expression) ? expression.expression : undefined;
        if (identifier && ts.isIdentifier(identifier) && aliases.has(identifier.text)) {
          const label = node.arguments[0];
          if (!label || !ts.isStringLiteralLike(label))
            throw Error(path + ": test requires a static title for catalog coverage");
          names.push(label.text);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    if (new Set(names).size !== names.length) throw Error(path + ": duplicate test title");
    return { name: name.replace(/\.test\.mjs$/, ""), path, names };
  });
}
export function generateCatalog() {
  const domainLabels = json("scripts/test-suite-labels.json");
  const translations = json("scripts/test-case-labels.json");
  const files = discoverTests();
  const actual = new Map(files.map(file => [file.name, file]));
  const seen = new Set();
  const used = new Set();
  const domains = domainLabels.map(({ id, title, suites }) => ({
    id, title, suites: suites.map(([name, ar, de, en]) => {
      const suite = actual.get(name);
      if (!suite || seen.has(name)) throw Error("Unknown or duplicate test suite: " + name);
      seen.add(name);
      const tests = suite.names.map(english => {
        const translated = translations[english];
        if (!translated || translated.length !== 2 || !translated.every(value => typeof value === "string" && value.trim()))
          throw Error("Missing test translation: " + suite.path + " — " + english);
        used.add(english);
        return { id: stableId("test-case-", suite.path + ":" + english), title: localized(...translated, english) };
      });
      if (!tests.length) tests.push({ id: stableId("test-suite-case-", suite.path), title: null });
      return { id: stableId("test-file-", suite.path), title: localized(ar, de, en), path: suite.path, tests };
    })
  }));
  for (const name of actual.keys()) if (!seen.has(name)) throw Error("Unclassified test suite: " + name);
  for (const title of Object.keys(translations)) if (!used.has(title)) throw Error("Obsolete test translation: " + title);
  return domains;
}
export function verifyCatalog() {
  const output = JSON.stringify(generateCatalog(), null, 2) + "\n";
  const path = join(root, "src/features/app-management/generated-test-tree.json");
  if (process.argv.includes("--check")) {
    if (readFileSync(path, "utf8") !== output) throw Error("Test tree catalog is stale");
  } else {
    let existing;
    try { existing = readFileSync(path, "utf8"); } catch {}
    if (existing !== output) writeFileSync(path, output);
  }
  return output;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) verifyCatalog();
