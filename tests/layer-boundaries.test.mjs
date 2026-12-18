import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, posix } from "node:path";
import test from "node:test";
import ts from "typescript";
import { runViewChoice } from "../src/features/tree-editor/view-choice.ts";

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = posix.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (/\.[cm]?[jt]sx?$/.test(path) && !entry.name.startsWith("generated-")) yield path;
  }
}
function* localDependencies(path) {
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  function* walk(node) {
    const specifier =
      ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
        ? node.moduleSpecifier
        : ts.isCallExpression(node) &&
            (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
              (ts.isIdentifier(node.expression) && node.expression.text === "require"))
          ? node.arguments[0]
          : undefined;
    if (specifier && ts.isStringLiteralLike(specifier)) {
      if (specifier.text.startsWith(".")) {
        yield posix.normalize(posix.join(dirname(path), specifier.text));
      } else if (specifier.text.startsWith("@/")) {
        yield specifier.text.slice(2);
      }
    }
    const children = [];
    node.forEachChild((child) => { children.push(child); });
    for (const child of children) yield* walk(child);
  }
  yield* walk(source);
}
function violations(roots, forbidden) {
  return roots.flatMap((root) =>
    [...files(root)].flatMap((file) =>
      [...localDependencies(file)].filter((target) => forbidden.test(target))
        .map((target) => `${file} → ${target}`),
    ),
  );
}
test("screen and server layers depend on shared rules rather than each other", () => {
  assert.deepEqual(violations(["src/workspace", "src/features"], /^(?:src\/(?:application|infrastructure\/(?:cloudflare|ai|email))|app\/api|db|worker)\//), []);
  assert.deepEqual(violations(["src/application", "src/infrastructure/cloudflare", "src/infrastructure/ai", "src/infrastructure/email", "app/api", "app/mcp", "worker"], /^src\/(?:features|workspace|shared\/ui)\//), []);
  assert.deepEqual(violations(["src/domain"], /^src\/(?:features|workspace|application|infrastructure|shared\/ui)\//), []);
});
test("switching uses the same command everywhere; repeating a card view flips it", () => {
  const views = ["tree", "table", "grid", "slides"];
  for (const current of views) {
    for (const choice of views) {
      const events = [];
      runViewChoice(current, choice, (next) => events.push(next), () => events.push("flip"));
      const expected = current !== choice ? [choice] : ["grid", "slides"].includes(choice) ? ["flip"] : [];
      assert.deepEqual(events, expected, `${current} → ${choice}`);
    }
  }
});
