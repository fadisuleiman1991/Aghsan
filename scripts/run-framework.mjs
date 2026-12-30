import { copyFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readExecutionProfile } from "./execution-profile.mjs";

const [command, ...args] = process.argv.slice(2);
process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID ||= new Date().toISOString();
if (!["dev", "build"].includes(command)) throw new Error("Expected dev or build.");
const { verifyCatalog } = await import("./generate-test-tree.mjs");
verifyCatalog();
if (command === "build") {
  const { updateQualityMetrics } = await import("./update-quality-metrics.mjs");
  updateQualityMetrics();
  const overview = spawnSync("python", [fileURLToPath(new URL("./render-feature-overview.py", import.meta.url))], {
    stdio: "inherit",
  });
  if (overview.error) throw overview.error;
  if (overview.status !== 0) process.exit(overview.status ?? 1);
}
await import("./generate-code-tree.mjs");

if (command === "build") {
  const parity = spawnSync(process.execPath, ["--test", fileURLToPath(new URL("../tests/system-tree-parity.test.mjs", import.meta.url))], {
    stdio: "inherit",
  });
  if (parity.error) throw parity.error;
  if (parity.status !== 0) process.exit(parity.status ?? 1);
}

const guides = new URL("../public/guides/", import.meta.url);
mkdirSync(guides, { recursive: true });
for (const language of ["AR", "EN", "DE"]) {
  const name = `Aghsan-User-Guide-${language}.pdf`;
  copyFileSync(new URL(`../docs/user-guide/${name}`, import.meta.url), new URL(name, guides));
}

const managedLinux = readExecutionProfile() === "managed-linux";

if (managedLinux && command === "build") {
  const result = spawnSync(
    "bash",
    [fileURLToPath(new URL("./build-verified.sh", import.meta.url)), ...args],
    { stdio: "inherit" },
  );
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

// Import in this process so the preview owner retains its PID and signals.
const cli = new URL(
  managedLinux ? "../node_modules/vite/bin/vite.js" : "../node_modules/vinext/dist/cli.js",
  import.meta.url,
);
process.argv = [
  process.execPath,
  fileURLToPath(cli),
  command,
  ...(!managedLinux && command === "dev" ? ["--port", "5173"] : []),
  ...args,
];
await import(cli.href);
