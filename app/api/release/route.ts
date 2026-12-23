import { appBuildId, appVersion } from "../../../src/shared/app-release";

export async function GET() {
  // Keep the build ID in version so clients already open before this release can update.
  return Response.json(
    { version: appBuildId, release: appVersion },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
