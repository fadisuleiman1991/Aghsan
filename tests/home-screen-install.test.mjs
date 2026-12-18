import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url));

test("web app starts at the same origin and opens standalone", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest").toString("utf8"));
  assert.equal(manifest.id, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  assert.deepEqual(manifest.icons.map((icon) => icon.sizes), ["192x192", "512x512"]);
  for (const icon of manifest.icons) {
    const png = read("public" + icon.src);
    assert.equal(icon.type, "image/png");
    assert.equal(png.readUInt32BE(16), Number(icon.sizes.split("x")[0]));
    assert.equal(png.readUInt32BE(20), png.readUInt32BE(16));
  }
});

test("iOS has an opaque 180 px touch icon and a non-overlay status bar", () => {
  const layout = read("app/layout.tsx").toString("utf8");
  assert.match(layout, /manifest: "\/manifest\.webmanifest"/);
  assert.match(layout, /appleWebApp: \{ capable: true,[^}]+statusBarStyle: "default"/);
  assert.match(layout, /url: "\/icons\/aghsan-180\.png", sizes: "180x180"/);
  const png = read("public/icons/aghsan-180.png");
  assert.equal(png.readUInt32BE(16), 180);
  assert.equal(png.readUInt32BE(20), 180);
  assert.equal(png[25], 2); // RGB (no transparency).
});
