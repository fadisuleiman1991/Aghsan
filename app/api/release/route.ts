export async function GET() {
  return Response.json(
    { version: process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID || "development" },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
