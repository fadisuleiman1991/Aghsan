import { fileURLToPath } from "node:url";
import { checkStartup } from "./bindings.mjs";

checkStartup();

const cli = new URL("../../node_modules/vinext/dist/cli.js", import.meta.url);
process.argv[1] = fileURLToPath(cli);
process.argv.splice(2, 0, "start", "-H", "0.0.0.0", "-p", "3000");
await import(cli.href);
