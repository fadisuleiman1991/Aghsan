import { codeFilePreview } from "../../../src/shared/files/code-file-kind";
import { messages } from "../../../src/shared/i18n/translations";
import { fail, user } from "../../../src/infrastructure/cloudflare/server";
import { canAccessCodeTree } from "../../../src/shared/accounts/user";
import { codeFiles } from "../../../src/infrastructure/cloudflare/generated-code-files.server.mjs";

export async function GET(request: Request) {
  const account = await user(request);
  if (!canAccessCodeTree(account))
    return fail(messages.administratorsOnly, 403);
  const path = new URL(request.url).searchParams.get("path") || "";
  // Only an exact allowlisted archive key can be read. Never access a filesystem
  // or follow a path supplied by the request.
  if (!path || path.length > 512 || !Object.hasOwn(codeFiles, path))
    return fail(messages.notFound, 404);
  const compressed = Uint8Array.from(atob(codeFiles[path]), (c) => c.charCodeAt(0));
  const contents = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
  const preview = codeFilePreview(path);
  // Do not serve active document markup on the application's origin. The dialog
  // renders source as text and creates inert previews from fetched bytes.
  const binary = preview.kind !== "text";
  return new Response(contents, {
    headers: {
      "Content-Type": binary ? "application/octet-stream" : preview.mime,
      ...(binary ? { "Content-Disposition": "attachment" } : {}),
      "Cache-Control": "private, no-store, max-age=0",
      Vary: "Cookie",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox",
    },
  });
}
