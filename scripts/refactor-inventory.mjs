import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const files = execFileSync(
  "git",
  ["ls-files", "-z", "--", "app", "src", "apps/android", "worker", "db", "scripts", "tests"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter((file) => /\.(?:[cm]?[jt]sx?|css|scss|java|kt|sql)$/.test(file));
const modules = new Set(files.filter((file) => /\.[jt]sx?$/.test(file)));
const report = new Map(),
  runtimeEdges = new Map();
for (const file of files) {
  const source = readFileSync(file, "utf8");
  const area = file.startsWith("src/") ? file.split("/").slice(0, 2).join("/") : file.split("/")[0];
  const bucket = report.get(area) ?? [];
  bucket.push({ file, lines: source.split("\n").length });
  report.set(area, bucket);
  if (!modules.has(file)) continue;
  const root = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  const links = runtimeEdges.get(file) ?? [];
  for (const statement of root.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    if (statement.isTypeOnly || statement.importClause?.isTypeOnly) continue;
    const relative = statement.moduleSpecifier?.text;
    if (!relative?.startsWith(".")) continue;
    const base = path.posix.normalize(path.posix.join(path.posix.dirname(file), relative));
    const target = [
      base,
      base + ".ts",
      base + ".tsx",
      base + "/index.ts",
      base + "/index.tsx",
    ].find((candidate) => modules.has(candidate) && existsSync(candidate));
    if (target) links.push(target);
  }
  runtimeEdges.set(file, links);
}
for (const [area, entries] of report) {
  const size = entries.reduce((sum, entry) => sum + entry.lines, 0);
  const biggest = entries.sort((a, b) => b.lines - a.lines).slice(0, 3);
  console.log(area + ": " + entries.length + " files, " + size + " lines");
  for (const entry of biggest) console.log("  " + entry.lines + "  " + entry.file);
}
const possibleLeaks = [...runtimeEdges].filter(
  ([source, edges]) =>
    source.startsWith("src/domain/") &&
    edges.some((target) =>
      /^(?:src\/(?:workspace|application|features|infrastructure)\/|app\/)/.test(target),
    ),
);
console.log("Domain modules with higher-layer runtime dependencies: " + possibleLeaks.length);
for (const [source, edges] of possibleLeaks) console.log("  " + source + ": " + edges.join(", "));
