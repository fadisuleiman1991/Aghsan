import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { installLanguage, isAppleMobile, mobileInstallAvailable } from "../src/features/install/install-policy.ts";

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
  assert.match(layout, /manifest: arabic \? "\/manifest-ar\.webmanifest" : "\/manifest\.webmanifest"/);
  assert.match(layout, /appleWebApp: \{ capable: true,[^}]+statusBarStyle: "default"/);
  assert.match(layout, /url: "\/icons\/aghsan-180\.png", sizes: "180x180"/);
  const png = read("public/icons/aghsan-180.png");
  assert.equal(png.readUInt32BE(16), 180);
  assert.equal(png.readUInt32BE(20), 180);
  assert.equal(png[25], 2); // RGB (no transparency).
});


test("language variants retain existing app identity", () => {
  const latin = JSON.parse(read("public/manifest.webmanifest").toString("utf8"));
  const arabic = JSON.parse(read("public/manifest-ar.webmanifest").toString("utf8"));
  for (const key of ["id", "scope", "start_url", "display", "icons"]) assert.deepEqual(latin[key], arabic[key]);
  assert.equal(installLanguage("ar-SY,ar;q=0.9,en;q=0.8"), "ar");
  assert.equal(installLanguage("de-DE,de;q=0.9"), "latin");
  assert.equal(latin.short_name, "Aghsan");
  assert.equal(arabic.short_name, "أغصان");
});

test("install controls are visible only in supported mobile browser contexts", () => {
  const ios = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)";
  const android = "Mozilla/5.0 (Linux; Android 15) Chrome/133.0.0.0 Mobile Safari/537.36";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15";
  assert.equal(isAppleMobile(ios), true);
  assert.equal(isAppleMobile(mac, "MacIntel", 5), true);
  assert.equal(isAppleMobile(mac, "MacIntel", 0), false);
  assert.equal(mobileInstallAvailable(ios, true, false, false), true);
  assert.equal(mobileInstallAvailable(android, false, false, false), true);
  assert.equal(mobileInstallAvailable(android, false, true, false), false);
  assert.equal(mobileInstallAvailable(ios, true, false, true), false);
  assert.equal(mobileInstallAvailable(mac, false, false, false), false);
});
