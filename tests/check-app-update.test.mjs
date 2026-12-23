import test from "node:test";
import assert from "node:assert/strict";
import { appReleaseStatus, snoozedUntilForRelease, updateAvailable } from "../src/features/tree-editor/update-policy.ts";

test("manual update detection distinguishes newer, current and unavailable hosted versions", () => {
  const local = "2026-12-18T13:00:00.000Z";
  assert.equal(appReleaseStatus(local, "2026-12-18T13:01:00.000Z"), "available");
  assert.equal(appReleaseStatus(local, local), "latest");
  assert.equal(appReleaseStatus(local, "2026-12-18T12:59:00.000Z"), "latest");
  for (const invalid of ["", null, undefined, {}, "development"]) {
    assert.equal(appReleaseStatus(local, invalid), "unavailable");
  }
});


test("dismissing one release does not hide a different release", () => {
  const local = "2026-12-19T07:00:00.000Z";
  const first = "2026-12-19T08:00:00.000Z";
  const next = "2026-12-19T09:00:00.000Z";
  const saved = JSON.stringify({ build: first, until: 2000 });
  assert.equal(updateAvailable(local, first, 1900, snoozedUntilForRelease(saved, first)), false);
  assert.equal(updateAvailable(local, next, 1900, snoozedUntilForRelease(saved, next)), true);
  assert.equal(updateAvailable(local, first, 2100, snoozedUntilForRelease(saved, first)), true);
  assert.equal(snoozedUntilForRelease("junk", first), 0);
});

test("release endpoint exposes semantic version and keeps the legacy build ID", async () => {
  const { appVersion, appBuildId, releaseLabel } = await import("../src/shared/app-release.ts");
  const { GET } = await import("../app/api/release/route.ts");
  assert.match(appVersion, /^\d+\.\d+\.\d+$/);
  assert.equal(releaseLabel(appVersion), appVersion);
  assert.equal(releaseLabel("354"), undefined);
  const response = await GET();
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  assert.deepEqual(await response.json(), { version: appBuildId, release: appVersion });
});
