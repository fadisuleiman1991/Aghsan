import { fileURLToPath } from "node:url";
import vinext from "vinext";
import { defineConfig } from "vite";

// Keep the Cloudflare Vite configuration and hosted Site untouched.
export default defineConfig({
  plugins: [vinext()],
  resolve: {
    alias: [
      { find: /^cloudflare:workers$/, replacement: fileURLToPath(new URL("./deploy/vps/bindings.mjs", import.meta.url)) },
    ],
  },
  define: {
    "process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID": JSON.stringify(process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID ?? "vps"),
  },
});
