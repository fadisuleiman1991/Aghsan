import { checkStartup } from "./bindings.mjs";
checkStartup();
process.argv.splice(2, 0, "start", "-H", "0.0.0.0", "-p", "3000");
await import("../../node_modules/vinext/dist/cli.js");
