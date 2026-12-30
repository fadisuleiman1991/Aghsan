import { registerHooks } from "node:module";
import { copyFileSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import test from "node:test";

const generator = fileURLToPath(new URL("../scripts/generate-code-tree.mjs", import.meta.url));
const root = fileURLToPath(new URL("../", import.meta.url));
function generate(directory, script = generator) {
  execFileSync(process.execPath, [script], { cwd: directory });
}
const loadArchive = directory => import(pathToFileURL(join(directory, "src/infrastructure/cloudflare/generated-code-files.server.mjs")).href);
const loadPaths = directory => import(pathToFileURL(join(directory, "src/features/app-management/generated-code-tree.ts")).href);

test("only safe authored text enters the exact source path allowlist", async () => {
  const checkout = mkdtempSync(join(tmpdir(), "aghsan-source-viewer-"));
  function write(path, content) { const relative = join(checkout, path); writeFileSync(relative, content); }
  try {
    for (const dir of ["scripts", "app", "src/features/app-management", "src/infrastructure/cloudflare", "src/fixtures", "src/shared/i18n", "src/credentials", ".git", ".openai", "public/examples", "public/uploads", "docs/private"])
      mkdirSync(join(checkout, dir), { recursive: true });
    const copied = join(checkout, "scripts/generate-code-tree.mjs");
    copyFileSync(generator, copied);
    write("app/readable.ts", "export const title = 'Read-only in the viewer';\n");
    write("app/.env.local.ts", "must never be included");
    write(".git/notes.md", "must never be included");
    write(".openai/hosting.json", "must never be included");
    write("src/fixtures/schema.ts", "must never be included");
    write("src/credentials/example.ts", "must never be included");
    write("app/binary.ts", Buffer.from([255, 0, 0]));
    write("app/large.ts", "X".repeat(350001));
    const translationPath = "src/shared/i18n/translations.ts";
    const translation = "// " + "X".repeat(350_001);
    write(translationPath, translation);
    write("src/shared/i18n/another.ts", translation);
    write("app/unexpected.ts", "const value = 'sk-proj-" + "x".repeat(64) + "';");
    symlinkSync(join(checkout, "app/.env.local.ts"), join(checkout, "app/skip-link.ts"));
    write("public/favicon.svg", "<svg xmlns='http://www.w3.org/2000/svg'/>");
    write("public/examples/table.xlsx", Buffer.from([80,75,3,4,0]));
    write("public/uploads/private.pdf", "%PDF-1.0");
    write("docs/private/record.docx", Buffer.from([80,75,3,4,0]));
    symlinkSync(join(checkout,"public/uploads/private.pdf"),join(checkout,"public/examples/linked.pdf"));
    generate(checkout, copied);
    const { codeFiles } = await loadArchive(checkout), { codePaths } = await loadPaths(checkout);
    assert.deepEqual(codePaths, ["app/readable.ts", "public/examples/table.xlsx", "public/favicon.svg", "scripts/generate-code-tree.mjs", translationPath]);
    assert.deepEqual(Object.keys(codeFiles), codePaths);
    assert.equal(gunzipSync(Buffer.from(codeFiles[translationPath], "base64")).toString(), translation);
    assert.equal(gunzipSync(Buffer.from(codeFiles["app/readable.ts"], "base64")).toString(), readFileSync(join(checkout, "app/readable.ts"), "utf8"));
  } finally { rmSync(checkout, { recursive: true, force: true }); }
});

test("source endpoint denies anonymous, non-admin and restricted accounts, and returns exact allowlisted plaintext to admin", async () => {
  const archive = join(root, "src/infrastructure/cloudflare/generated-code-files.server.mjs");
  if (!existsSync(archive)) generate(root);
  let account = null;
  let databaseReads = 0;
  globalThis.__sourceViewerEnv = {
    AUTH_PEPPER: "local-test",
    DB: { prepare(sql) {
      assert.match(sql, /FROM sessions/);
      databaseReads++;
      return { bind: () => ({ first: async () => account }) };
    } },
  };
  registerHooks({ resolve(s, c, next) {
    if (s === "cloudflare:workers") return {
      url: "data:text/javascript,export const env=globalThis.__sourceViewerEnv", shortCircuit: true,
    };
    if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
      const file = new URL(s + ".ts", c.parentURL);
      if (existsSync(fileURLToPath(file))) return { url: file.href, shortCircuit: true };
    }
    return next(s, c);
  } });
  const { GET } = await import("../app/api/code-file/route.ts");
  const { GET: readTree } = await import("../src/application/http/tree-reading.ts");
  const directTree = () => readTree(new Request("https://example.test/api/trees?id=system-code", {headers: {Cookie:"tree_session="+"a".repeat(64)}}));
  assert.equal((await directTree()).status,404,"virtual code tree never resolved through database API");

  const sourcePath = "app/api/code-file/route.ts";
  const request = (path, session = true) => new Request("https://example.test/api/code-file?path=" + encodeURIComponent(path), {
    headers: session ? { Cookie: "tree_session=" + "a".repeat(64) } : {},
  });
  assert.equal((await GET(request(sourcePath, false))).status, 403);
  assert.equal(databaseReads, 0);
  account = { id: "ordinary", role: "user", must_change: 0 };
  assert.equal((await GET(request(sourcePath))).status, 403);
  account = { id: "admin", role: "admin", must_change: 1 };
  assert.equal((await GET(request(sourcePath))).status, 403);
  account = { ...account, must_change: 0 };
  for (const denied of ["../package.json", ".git/config", ".env", "constructor", "/app/api/code-file/route.ts", "app/api/code-file", "src/infrastructure/cloudflare/generated-code-files.server.mjs"])
    assert.equal((await GET(request(denied))).status, 404);
  const served = await GET(request(sourcePath));
  assert.equal(served.status, 200);
  assert.match(served.headers.get("content-type"), /^text\/plain; charset=utf-8/);
  assert.match(served.headers.get("cache-control"), /no-store/);
  assert.equal(served.headers.get("x-content-type-options"), "nosniff");
  assert.equal(await served.text(), readFileSync(join(root, sourcePath), "utf8"));
  const asset = "public/favicon.svg";
  const image = await GET(request(asset));
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"),"application/octet-stream");
  assert.equal(image.headers.get("content-disposition"),"attachment");
  assert.match(image.headers.get("content-security-policy"),/sandbox/);
  assert.deepEqual(Buffer.from(await image.arrayBuffer()),readFileSync(join(root,asset)));
  account = {...account, role:"user"};
  assert.equal((await GET(request(asset))).status,403);
});
